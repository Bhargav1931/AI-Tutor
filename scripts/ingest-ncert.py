#!/usr/bin/env python3
"""
Bookspark — Free Open-Source NCERT Class 1–12 Textbook Vector DB Ingestor
=========================================================================

Downloads official NCERT CBSE textbook ZIPs/PDFs directly from `ncert.nic.in`
(or reads your already-downloaded local PDF folder via `--from-dir`), extracts
chapter-level text, splits into overlapping retrieval chunks, computes free
open-source 384-dim embeddings, and upserts them into:

  - Supabase PostgreSQL + pgvector (`--vector-db supabase`, default)
  - Self-hosted Qdrant (`--vector-db qdrant`, see `docker-compose.vector.yml`)
  - Local `.data/vector-store.json` (`--vector-db local`, zero external services)

Free open-source embedding backends (`--embedder`):
  - `gte-small` (default): `fastembed` (`Supabase/gte-small`, 384-dim ONNX, CPU-only,
    exact same vector space as Bookspark's deployed Supabase Edge Function `embed`).
  - `ollama`: calls local Ollama (`OLLAMA_BASE_URL`, default `all-minilm`, 384-dim).
  - `hash384`: zero-dependency signed FNV-1a 384-dim feature hashing matching
    `src/lib/rag/embeddings.ts` (for offline smoke testing; lower semantic recall
    than `gte-small`).

Copyright notice:
  NCERT textbooks are copyrighted by the National Council of Educational Research
  and Training (https://ncert.nic.in/textbook.php) and made available free of
  charge for personal educational/reference use. Do NOT commit downloaded PDFs
  to Git or publicly redistribute them without NCERT's written permission.
  `.data/` is gitignored by default.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import sys
import time
import uuid
import zipfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

REPO_ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = REPO_ROOT / "scripts" / "ncert-catalog.json"
DEFAULT_PDF_DIR = REPO_ROOT / ".data" / "ncert-pdfs"
LOCAL_VECTOR_PATH = REPO_ROOT / ".data" / "vector-store.json"
EMBEDDING_DIM = 384

STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "because", "been", "between", "both", "but", "by",
    "can", "could", "did", "do", "does", "during", "each", "for", "from", "get", "had", "has",
    "have", "he", "her", "here", "him", "his", "how", "i", "if", "in", "into", "is", "it", "its",
    "just", "like", "make", "many", "may", "me", "more", "most", "much", "must", "my", "no", "not",
    "of", "on", "one", "only", "or", "other", "our", "out", "over", "said", "she", "should", "so",
    "some", "such", "than", "that", "the", "their", "them", "then", "there", "these", "they",
    "this", "those", "through", "to", "too", "two", "up", "us", "use", "used", "using", "very",
    "was", "way", "we", "were", "what", "when", "where", "which", "while", "who", "why", "will",
    "with", "without", "would", "you", "your",
}

SKIP_SUFFIXES = ("ps.pdf", "cc.pdf", "an.pdf", "gl.pdf", "in.pdf", "sm.pdf", "lp.pdf", "a1.pdf", "a2.pdf", "ap.pdf")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_env() -> None:
    env_file = REPO_ROOT / ".env.local"
    if not env_file.exists():
        return
    try:
        from dotenv import load_dotenv  # type: ignore

        load_dotenv(env_file, override=False)
        return
    except ImportError:
        pass
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        os.environ.setdefault(k, v)


def parse_classes(spec: str) -> list[int]:
    out: set[int] = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            lo, hi = part.split("-", 1)
            for n in range(int(lo), int(hi) + 1):
                if 1 <= n <= 12:
                    out.add(n)
        else:
            n = int(part)
            if 1 <= n <= 12:
                out.add(n)
    return sorted(out)


def fnv1a32(text: str, seed: int = 0x811C9DC5) -> int:
    h = seed & 0xFFFFFFFF
    for ch in text:
        h ^= ord(ch) & 0xFFFF
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def tokenize_simple(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    out: list[str] = []
    for w in words:
        if len(w) <= 1 or w in STOP_WORDS:
            continue
        if len(w) > 5 and w.endswith("ing"):
            w = w[:-3]
        elif len(w) > 4 and w.endswith("ed"):
            w = w[:-2]
        elif len(w) > 4 and w.endswith("ies"):
            w = w[:-3] + "y"
        elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]
        out.append(w)
    return out


def embed_hash384(text: str) -> list[float]:
    vec = [0.0] * EMBEDDING_DIM
    tokens = tokenize_simple(text)[:600]
    if not tokens:
        return vec
    tf: dict[str, int] = {}
    for t in tokens:
        tf[t] = tf.get(t, 0) + 1
    for tok, count in tf.items():
        w = 1.0 + math.log(count)
        feat = f"w:{tok}"
        idx = fnv1a32(feat, 0x811C9DC5) % EMBEDDING_DIM
        sign = 1.0 if (fnv1a32(feat, 0x9E3779B1) & 1) == 0 else -1.0
        vec[idx] += sign * w * 1.4
        if len(tok) >= 4:
            padded = f"^{tok}$"
            for i in range(min(len(padded) - 3, 12)):
                cf = f"c:{padded[i : i + 4]}"
                ci = fnv1a32(cf, 0x811C9DC5) % EMBEDDING_DIM
                cs = 1.0 if (fnv1a32(cf, 0x9E3779B1) & 1) == 0 else -1.0
                vec[ci] += cs * w * 0.32
    for i in range(len(tokens) - 1):
        bf = f"b:{tokens[i]}_{tokens[i + 1]}"
        bi = fnv1a32(bf, 0x811C9DC5) % EMBEDDING_DIM
        bs = 1.0 if (fnv1a32(bf, 0x9E3779B1) & 1) == 0 else -1.0
        vec[bi] += bs * 0.9
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [round(v / norm, 6) for v in vec]
    return vec


class Embedder:
    def __init__(self, kind: str) -> None:
        self.kind = kind
        self._fast = None
        if kind == "gte-small":
            try:
                from fastembed import TextEmbedding  # type: ignore
            except ImportError as exc:
                raise SystemExit(
                    "fastembed is not installed. Run:\n"
                    "  pip install -r scripts/requirements-ingest.txt\n"
                    "or pass `--embedder ollama` or `--embedder hash384`."
                ) from exc
            self.model_name = "supabase/gte-small"
            print(f"[embed] Loading free open-source ONNX model: {self.model_name} (384-dim)...")
            self._fast = TextEmbedding(model_name="thenlper/gte-small")
        elif kind == "ollama":
            self.model_name = "ollama/all-minilm"
            self._ollama_url = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
            self._ollama_model = os.environ.get("OLLAMA_EMBED_MODEL", "all-minilm")
        elif kind == "hash384":
            self.model_name = "local/hash-384"
        else:
            raise SystemExit(f"Unsupported embedder: {kind}")

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        if self.kind == "gte-small":
            assert self._fast is not None
            return [[round(float(x), 6) for x in v.tolist()] for v in self._fast.embed(texts)]
        if self.kind == "ollama":
            import httpx  # type: ignore

            res = httpx.post(
                f"{self._ollama_url}/api/embed",
                json={"model": self._ollama_model, "input": texts},
                timeout=60.0,
            )
            res.raise_for_status()
            data = res.json()
            vecs = data["embeddings"]
            if vecs and len(vecs[0]) != EMBEDDING_DIM:
                raise SystemExit(
                    f"Ollama model {self._ollama_model} returned dim={len(vecs[0])}, expected {EMBEDDING_DIM}."
                )
            return vecs
        return [embed_hash384(t) for t in texts]


@dataclass
class ExtractedChunk:
    id: str
    chapter_id: str
    section_id: str
    book_code: str
    standard: int
    subject_slug: str
    page: int
    chunk_index: int
    content: str
    chapter_title: str
    book_title: str
    section_heading: str
    keywords: list[str]


def clean_pdf_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", "")
    # Remove common NCERT reprint/watermark lines
    lines = []
    for ln in text.splitlines():
        s = re.sub(r"\s+", " ", ln).strip()
        if not s:
            lines.append("")
            continue
        if re.match(r"^(reprint\s+\d{4}(-\d{2,4})?|rationalised\s+\d{4}(-\d{2,4})?|\d{1,3})$", s, re.I):
            continue
        if "not to be republished" in s.lower() or "ncert" == s.lower():
            continue
        lines.append(s)
    joined = "\n".join(lines)
    joined = re.sub(r"\n{3,}", "\n\n", joined)
    return joined.strip()


def split_windows(text: str, max_chars: int = 820, overlap: int = 140) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) < 40:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]
    sentences = re.split(r"(?<=[.!?।])\s+", cleaned)
    windows: list[str] = []
    cur = ""
    for sent in sentences:
        if len(sent) > max_chars:
            # Hard wrap very long single sentence / table row
            for i in range(0, len(sent), max_chars - overlap):
                piece = sent[i : i + max_chars].strip()
                if len(piece) >= 40:
                    windows.append(piece)
            cur = ""
            continue
        candidate = f"{cur} {sent}".strip() if cur else sent
        if len(candidate) <= max_chars:
            cur = candidate
        else:
            if cur:
                windows.append(cur)
            tail = cur[-overlap:].strip() if overlap > 0 else ""
            cur = f"{tail} {sent}".strip() if tail else sent
    if cur:
        windows.append(cur)
    return windows


def extract_pdf_pages(pdf_path: Path) -> list[tuple[int, str]]:
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError as exc:
        raise SystemExit(
            "pypdf is not installed. Run: pip install -r scripts/requirements-ingest.txt"
        ) from exc
    reader = PdfReader(str(pdf_path))
    pages: list[tuple[int, str]] = []
    for idx, page in enumerate(reader.pages, start=1):
        try:
            raw = page.extract_text() or ""
        except Exception:
            raw = ""
        cleaned = clean_pdf_text(raw)
        if len(cleaned) >= 40:
            pages.append((idx, cleaned))
    return pages


def build_chapter_and_chunks(
    book: dict,
    chapter_num: int,
    pdf_path: Path,
    pages: list[tuple[int, str]],
) -> tuple[dict, list[ExtractedChunk]]:
    code = book["code"]
    chapter_id = f"ncert-{code}-ch{chapter_num:02d}"
    first_lines = [ln.strip() for ln in pages[0][1].splitlines() if len(ln.strip()) >= 4]
    inferred_title = next(
        (ln for ln in first_lines[:5] if not re.match(r"^(chapter|unit)\s*\d+$", ln, re.I) and len(ln) <= 95),
        f"Chapter {chapter_num}",
    )
    chapter_title = f"Ch. {chapter_num}: {inferred_title}" if not inferred_title.lower().startswith(("chapter", "ch.")) else inferred_title
    chapter_title = chapter_title[:140]

    # Group every ~2 pages into one compact section for the Chapter Reader
    sections: list[dict] = []
    chunks: list[ExtractedChunk] = []
    global_idx = 0

    for sec_i in range(0, len(pages), 2):
        group = pages[sec_i : sec_i + 2]
        start_p = group[0][0]
        end_p = group[-1][0]
        sec_id = f"s{sec_i // 2 + 1}"
        heading = inferred_title if sec_i == 0 else f"Pages {start_p}–{end_p}"
        body = "\n\n".join(text for _, text in group)
        sections.append(
            {
                "id": sec_id,
                "heading": heading[:120],
                "page": start_p,
                "content": body[:6000],
                "keyPoints": [],
                "keyTerms": [],
            }
        )
        for pno, ptext in group:
            for win in split_windows(ptext):
                kws = list(dict.fromkeys(tokenize_simple(f"{chapter_title} {win}")))[:20]
                chunks.append(
                    ExtractedChunk(
                        id=f"{chapter_id}__{sec_id}__{global_idx}",
                        chapter_id=chapter_id,
                        section_id=sec_id,
                        book_code=code,
                        standard=int(book["standard"]),
                        subject_slug=book["subjectSlug"],
                        page=pno,
                        chunk_index=global_idx,
                        content=win,
                        chapter_title=chapter_title,
                        book_title=f"NCERT {book['title']} (Class {book['standard']})",
                        section_heading=heading[:120],
                        keywords=kws,
                    )
                )
                global_idx += 1

    last_page = pages[-1][0]
    summary = re.sub(r"\s+", " ", pages[0][1])[:260].strip()
    chapter_row = {
        "id": chapter_id,
        "book_code": code,
        "standard": int(book["standard"]),
        "subject_slug": book["subjectSlug"],
        "chapter_number": chapter_num,
        "title": chapter_title,
        "book_title": f"NCERT {book['title']} (Class {book['standard']})",
        "summary": summary,
        "estimated_minutes": max(6, min(40, len(pages) * 2)),
        "page_range": f"pp. 1–{last_page}" if last_page > 1 else "p. 1",
        "difficulty": "Foundational" if int(book["standard"]) <= 5 else ("Core" if int(book["standard"]) <= 10 else "Deep Dive"),
        "tags": list(dict.fromkeys(tokenize_simple(f"{book['title']} {book['ncertSubject']} {chapter_title}")))[:10],
        "sections": sections,
        "source_url": book["textbookUrl"],
        "file_name": pdf_path.name,
        "updated_at": utc_now(),
    }
    return chapter_row, chunks


def download_book_pdfs(book: dict, pdf_root: Path, delay: float) -> list[Path]:
    import httpx  # type: ignore

    code = book["code"]
    book_dir = pdf_root / f"class-{book['standard']:02d}" / code
    book_dir.mkdir(parents=True, exist_ok=True)
    existing = sorted(
        p for p in book_dir.glob("*.pdf") if not p.name.lower().endswith(SKIP_SUFFIXES)
    )
    if existing:
        return existing

    zip_path = book_dir / f"{code}dd.zip"
    headers = {"User-Agent": "Bookspark-NCERT-Personal-Study-Ingestor/1.0 (+https://ncert.nic.in/textbook.php)"}
    print(f"  [download] {code} ({book['title']}) -> {book['zipUrl']}")
    with httpx.Client(timeout=90.0, follow_redirects=True, headers=headers) as client:
        resp = client.get(book["zipUrl"])
        resp.raise_for_status()
        zip_path.write_bytes(resp.content)
        with zipfile.ZipFile(zip_path, "r") as zf:
            for member in zf.namelist():
                if not member.lower().endswith(".pdf"):
                    continue
                fname = Path(member).name
                if not fname or fname.lower().endswith(SKIP_SUFFIXES):
                    continue
                target = book_dir / fname
                target.write_bytes(zf.read(member))
        zip_path.unlink(missing_ok=True)
    if delay > 0:
        time.sleep(delay)
    return sorted(p for p in book_dir.glob("*.pdf") if not p.name.lower().endswith(SKIP_SUFFIXES))


def to_pgvector(vec: list[float]) -> str:
    return "[" + ",".join(f"{x:.6f}" for x in vec) + "]"


class SupabaseWriter:
    def __init__(self) -> None:
        import httpx  # type: ignore

        url = (
            os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
            or os.environ.get("SUPABASE_URL")
            or ""
        ).strip().rstrip("/")
        key = (
            os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
            or os.environ.get("SUPABASE_SECRET_KEY")
            or ""
        ).strip()
        if not url or not key:
            raise SystemExit(
                "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local / environment."
            )
        self.base = f"{url}/rest/v1"
        self.client = httpx.Client(
            timeout=60.0,
            headers={
                "apikey": key,
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
            },
        )

    def post(self, path: str, payload: object, prefer: str = "resolution=merge-duplicates,return=minimal") -> None:
        r = self.client.post(f"{self.base}/{path}", json=payload, headers={"Prefer": prefer})
        if r.status_code >= 400:
            raise RuntimeError(f"Supabase POST {path} failed ({r.status_code}): {r.text[:300]}")

    def get_indexed_codes(self) -> set[str]:
        r = self.client.get(f"{self.base}/ncert_books?select=code&status=eq.indexed")
        if r.status_code >= 400:
            return set()
        return {row["code"] for row in r.json()}

    def ensure_catalog(self, catalog: list[dict]) -> None:
        rows = [
            {
                "code": b["code"],
                "standard": b["standard"],
                "subject_slug": b["subjectSlug"],
                "ncert_subject": b["ncertSubject"],
                "title": b["title"],
                "medium": b["medium"],
                "edition": b["edition"],
                "stream": b.get("stream"),
                "part": b.get("part"),
                "chapter_count": b.get("chapterCount", 0),
                "textbook_url": b["textbookUrl"],
                "zip_url": b["zipUrl"],
            }
            for b in catalog
        ]
        self.post("ncert_books?on_conflict=code", rows, prefer="resolution=ignore-duplicates,return=minimal")

    def upsert_chapters(self, rows: list[dict]) -> None:
        for i in range(0, len(rows), 10):
            self.post("ncert_chapters?on_conflict=id", rows[i : i + 10])

    def upsert_chunks(self, chunks: list[ExtractedChunk], vectors: list[list[float]], model: str) -> None:
        for i in range(0, len(chunks), 40):
            batch = []
            for c, v in zip(chunks[i : i + 40], vectors[i : i + 40]):
                batch.append(
                    {
                        "id": c.id,
                        "chapter_id": c.chapter_id,
                        "section_id": c.section_id,
                        "book_code": c.book_code,
                        "uploaded_by": None,
                        "standard": c.standard,
                        "subject_slug": c.subject_slug,
                        "page": c.page,
                        "chunk_index": c.chunk_index,
                        "content": c.content,
                        "embedding": to_pgvector(v),
                        "embedding_model": model,
                        "source": "ncert",
                        "token_count": len(c.content.split()),
                        "metadata": {
                            "chapterTitle": c.chapter_title,
                            "bookTitle": c.book_title,
                            "sectionHeading": c.section_heading,
                            "keywords": c.keywords,
                        },
                    }
                )
            self.post("textbook_chunks?on_conflict=id", batch)

    def update_book_status(self, code: str, patch: dict) -> None:
        patch["updated_at"] = utc_now()
        r = self.client.patch(f"{self.base}/ncert_books?code=eq.{code}", json=patch)
        if r.status_code >= 400:
            print(f"  [warn] Could not update status for {code}: {r.text[:160]}")

    def upsert_job(self, job: dict) -> None:
        try:
            self.post("vector_ingestion_jobs?on_conflict=id", [job])
        except Exception:
            pass

    def reembed_curated(self, embedder: Embedder) -> int:
        r = self.client.get(f"{self.base}/textbook_chunks?select=id,content,metadata&source=eq.curated&limit=500")
        r.raise_for_status()
        rows = r.json()
        if not rows:
            print("[reembed] No curated chunks found in Supabase.")
            return 0
        texts = []
        for row in rows:
            meta = row.get("metadata") or {}
            texts.append(
                f"{meta.get('chapterTitle', '')} — {meta.get('sectionHeading', '')}. {row['content']}"
            )
        vecs = embedder.embed_batch(texts)
        for row, v in zip(rows, vecs):
            patch = {"embedding": to_pgvector(v), "embedding_model": embedder.model_name}
            pr = self.client.patch(f"{self.base}/textbook_chunks?id=eq.{row['id']}", json=patch)
            pr.raise_for_status()
        print(f"[reembed] Updated {len(rows)} curated chunks to {embedder.model_name}.")
        return len(rows)


class QdrantWriter:
    def __init__(self) -> None:
        import httpx  # type: ignore

        self.base = os.environ.get("QDRANT_URL", "http://127.0.0.1:6333").rstrip("/")
        self.collection = os.environ.get("QDRANT_COLLECTION", "bookspark_ncert")
        headers = {"Content-Type": "application/json"}
        api_key = os.environ.get("QDRANT_API_KEY", "").strip()
        if api_key:
            headers["api-key"] = api_key
        self.client = httpx.Client(timeout=60.0, headers=headers)
        r = self.client.get(f"{self.base}/collections/{self.collection}")
        if r.status_code == 404:
            cr = self.client.put(
                f"{self.base}/collections/{self.collection}",
                json={"vectors": {"size": EMBEDDING_DIM, "distance": "Cosine"}},
            )
            cr.raise_for_status()

    def upsert_chunks(self, chunks: list[ExtractedChunk], vectors: list[list[float]], model: str) -> None:
        points = []
        for c, v in zip(chunks, vectors):
            pid = int(hashlib.blake2b(c.id.encode(), digest_size=8).hexdigest(), 16)
            points.append(
                {
                    "id": pid,
                    "vector": v,
                    "payload": {
                        "chunk_id": c.id,
                        "chapter_id": c.chapter_id,
                        "book_code": c.book_code,
                        "standard": c.standard,
                        "subject_slug": c.subject_slug,
                        "page": c.page,
                        "chapter_title": c.chapter_title,
                        "section_heading": c.section_heading,
                        "source": "ncert",
                        "embedding_model": model,
                    },
                }
            )
        for i in range(0, len(points), 100):
            r = self.client.put(
                f"{self.base}/collections/{self.collection}/points?wait=true",
                json={"points": points[i : i + 100]},
            )
            r.raise_for_status()


def write_local_vectors(chunks: list[ExtractedChunk], vectors: list[list[float]], model: str) -> None:
    LOCAL_VECTOR_PATH.parent.mkdir(parents=True, exist_ok=True)
    existing: dict[str, dict] = {}
    if LOCAL_VECTOR_PATH.exists():
        try:
            data = json.loads(LOCAL_VECTOR_PATH.read_text(encoding="utf-8"))
            for e in data.get("entries", []):
                existing[e["id"]] = e
        except Exception:
            pass
    for c, v in zip(chunks, vectors):
        existing[c.id] = {
            "id": c.id,
            "chapterId": c.chapter_id,
            "standard": c.standard,
            "subjectSlug": c.subject_slug,
            "source": "ncert",
            "model": model,
            "vector": v,
        }
    payload = {
        "version": 1,
        "dimensions": EMBEDDING_DIM,
        "model": model,
        "updatedAt": utc_now(),
        "entries": list(existing.values()),
    }
    tmp = LOCAL_VECTOR_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload), encoding="utf-8")
    tmp.replace(LOCAL_VECTOR_PATH)


def chapter_number_from_filename(path: Path, fallback: int) -> int:
    m = re.search(r"(\d{1,3})\.pdf$", path.name, re.I)
    if m:
        return int(m.group(1))
    return fallback


def filter_catalog(
    catalog: list[dict],
    classes: list[int],
    subjects: Iterable[str] | None,
    medium: str,
    book_codes: Iterable[str] | None,
) -> list[dict]:
    subj_set = {s.strip().lower() for s in subjects} if subjects else None
    code_set = {c.strip().lower() for c in book_codes} if book_codes else None
    selected = []
    for b in catalog:
        if code_set and b["code"].lower() not in code_set:
            continue
        if not code_set and int(b["standard"]) not in classes:
            continue
        if medium.lower() != "all" and b["medium"].lower() != medium.lower():
            continue
        if subj_set and b["subjectSlug"].lower() not in subj_set and b["ncertSubject"].lower() not in subj_set:
            continue
        selected.append(b)
    return selected


def main() -> int:
    parser = argparse.ArgumentParser(description="Bookspark NCERT Class 1–12 Vector DB Ingestor")
    parser.add_argument("--classes", default="1-12", help="Classes to ingest (e.g. '1-12', '10', '9,10,12')")
    parser.add_argument("--subjects", nargs="*", help="Filter by subject slug or NCERT subject name")
    parser.add_argument("--medium", default="English", help="English, Hindi, Sanskrit, or all (default: English)")
    parser.add_argument("--book", nargs="*", help="Specific NCERT book code(s), e.g. jesc1 fecu1 leph1")
    parser.add_argument("--vector-db", choices=["supabase", "qdrant", "local"], default="supabase")
    parser.add_argument("--embedder", choices=["gte-small", "ollama", "hash384"], default="gte-small")
    parser.add_argument("--from-dir", type=Path, help="Use local pre-downloaded PDFs organized as <dir>/class-XX/<code>/*.pdf or <dir>/<code>/*.pdf")
    parser.add_argument("--pdf-cache", type=Path, default=DEFAULT_PDF_DIR, help="Directory for cached downloaded PDFs (gitignored)")
    parser.add_argument("--delay", type=float, default=1.0, help="Polite delay in seconds between NCERT downloads")
    parser.add_argument("--resume", action="store_true", help="Skip books already marked `indexed` in Supabase")
    parser.add_argument("--reembed-curated", action="store_true", help="Also upgrade the 102 built-in curated chunks to the chosen embedder")
    parser.add_argument("--dry-run", action="store_true", help="List matching books without downloading or writing")
    args = parser.parse_args()

    load_env()
    if not CATALOG_PATH.exists():
        raise SystemExit(
            f"Catalog file missing at {CATALOG_PATH}. Run: npm run export:catalog"
        )

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    classes = parse_classes(args.classes)
    selected = filter_catalog(catalog, classes, args.subjects, args.medium, args.book)

    print("Bookspark NCERT Vector DB Ingestor (personal/educational use; PDFs remain copyrighted by NCERT)")
    print(f"Selected {len(selected)} book(s) | classes={classes} | medium={args.medium} | embedder={args.embedder} | target={args.vector_db}")
    if args.dry_run:
        for b in selected:
            print(f"  Class {b['standard']:2d} | {b['code']:6s} | {b['edition']:12s} | {b['ncertSubject']:24s} | {b['title']} ({b.get('chapterCount', 0)} ch)")
        return 0

    sb = SupabaseWriter() if args.vector_db == "supabase" else None
    qd = QdrantWriter() if args.vector_db == "qdrant" else None
    embedder = Embedder(args.embedder)

    if sb:
        sb.ensure_catalog(catalog)
        if args.reembed_curated:
            sb.reembed_curated(embedder)

    indexed_codes = sb.get_indexed_codes() if (sb and args.resume) else set()
    job_id = f"job_{uuid.uuid4().hex[:12]}"
    job = {
        "id": job_id,
        "status": "running",
        "classes": classes,
        "embedding_model": embedder.model_name,
        "vector_backend": "pgvector" if args.vector_db == "supabase" else args.vector_db,
        "books_total": len(selected),
        "books_done": 0,
        "chapters_upserted": 0,
        "chunks_upserted": 0,
        "notes": f"medium={args.medium}",
        "started_at": utc_now(),
    }
    if sb:
        sb.upsert_job(job)

    errors: list[str] = []
    for book in selected:
        code = book["code"]
        if code in indexed_codes:
            print(f"[skip] {code} ({book['title']}) already indexed")
            job["books_done"] += 1
            continue
        print(f"[book] Class {book['standard']} · {code} · {book['title']}")
        if sb:
            sb.update_book_status(code, {"status": "ingesting", "last_error": None})
        try:
            if args.from_dir:
                cand1 = args.from_dir / f"class-{book['standard']:02d}" / code
                cand2 = args.from_dir / code
                src_dir = cand1 if cand1.exists() else cand2
                pdfs = sorted(
                    p for p in src_dir.glob("*.pdf") if not p.name.lower().endswith(SKIP_SUFFIXES)
                ) if src_dir.exists() else []
            else:
                pdfs = download_book_pdfs(book, args.pdf_cache, args.delay)

            if not pdfs:
                msg = f"No chapter PDFs found for {code}"
                print(f"  [skip] {msg}")
                if sb:
                    sb.update_book_status(code, {"status": "catalog_only", "last_error": msg})
                continue

            book_chapters: list[dict] = []
            book_chunks: list[ExtractedChunk] = []
            for idx, pdf in enumerate(pdfs, start=1):
                pages = extract_pdf_pages(pdf)
                if not pages:
                    print(f"  [warn] {pdf.name}: no extractable text (possibly scanned PDF)")
                    continue
                ch_num = chapter_number_from_filename(pdf, idx)
                ch_row, ch_chunks = build_chapter_and_chunks(book, ch_num, pdf, pages)
                book_chapters.append(ch_row)
                book_chunks.extend(ch_chunks)

            if not book_chunks:
                raise RuntimeError("0 text chunks extracted from PDFs")

            embed_inputs = [f"{c.chapter_title} — {c.section_heading}. {c.content}" for c in book_chunks]
            vectors: list[list[float]] = []
            for i in range(0, len(embed_inputs), 32):
                vectors.extend(embedder.embed_batch(embed_inputs[i : i + 32]))

            if sb:
                sb.upsert_chapters(book_chapters)
                sb.upsert_chunks(book_chunks, vectors, embedder.model_name)
                sb.update_book_status(
                    code,
                    {
                        "status": "indexed",
                        "indexed_chapters": len(book_chapters),
                        "indexed_chunks": len(book_chunks),
                        "embedding_model": embedder.model_name,
                        "ingested_at": utc_now(),
                        "last_error": None,
                    },
                )
            elif qd:
                qd.upsert_chunks(book_chunks, vectors, embedder.model_name)
            else:
                write_local_vectors(book_chunks, vectors, embedder.model_name)

            job["books_done"] += 1
            job["chapters_upserted"] += len(book_chapters)
            job["chunks_upserted"] += len(book_chunks)
            print(f"  [ok] {len(book_chapters)} chapters, {len(book_chunks)} chunks ({embedder.model_name})")
        except Exception as exc:
            msg = str(exc)[:300]
            print(f"  [error] {code}: {msg}")
            errors.append(f"{code}: {msg}")
            if sb:
                sb.update_book_status(code, {"status": "error", "last_error": msg})

        if sb:
            sb.upsert_job(job)

    job["status"] = "completed" if not errors or job["books_done"] > 0 else "failed"
    job["error"] = "; ".join(errors[:5]) if errors else None
    job["finished_at"] = utc_now()
    if sb:
        sb.upsert_job(job)

    print(
        f"Done! books={job['books_done']}/{job['books_total']} | "
        f"chapters={job['chapters_upserted']} | chunks={job['chunks_upserted']} | errors={len(errors)}"
    )
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
