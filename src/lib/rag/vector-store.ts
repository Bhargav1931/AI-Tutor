/**
 * Zero-pain hybrid vector store for Bookspark AI Tutor.
 *
 * Uses built-in 384-dim `Float32Array` dense cosine search (paired with BM25 in
 * `retriever.ts` via Reciprocal Rank Fusion). Requires NO Edge Functions, NO
 * pgvector extension, and NO Qdrant sidecar.
 *
 * - When `DATABASE_URL` / `POSTGRES_URL` is configured, vectors & NCERT catalog
 *   metadata are persisted in standard PostgreSQL (`textbook_chunks`, `ncert_books`,
 *   `vector_ingestion_jobs`) and loaded into a fast in-memory Float32Array cache.
 * - When running locally without Postgres, vectors are persisted to `.data/vector-store.json`.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import { NCERT_CATALOG, type NcertBookEntry } from '@/data/ncert-catalog';
import { NCERT_TOTAL_CHAPTERS } from '@/data/ncert-chapters';
import { chunkChapter } from './chunker';
import {
  cosineSimilarity,
  EMBEDDING_DIM,
  embedHash384,
  embedQuery,
  embedTexts,
  type EmbeddingProviderId,
} from './embeddings';
import { isDatabaseConfigured, withPg } from '@/lib/db';
import { isVercelRuntime } from '@/lib/env';
import type { SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';

export type VectorBackendId = 'postgres-hybrid' | 'local-float32';

interface StoredVectorEntry {
  id: string;
  chapterId: string;
  standard: number;
  subjectSlug: SubjectSlug;
  source: 'curated' | 'ncert' | 'uploaded';
  bookCode?: string;
  uploadedBy?: string;
  model: EmbeddingProviderId;
  vector: number[];
}

interface LocalVectorFile {
  version: 1;
  dimensions: number;
  updatedAt: string;
  entries: StoredVectorEntry[];
}

interface MemVectorEntry {
  id: string;
  chapterId: string;
  standard: number;
  subjectSlug: SubjectSlug;
  source: 'curated' | 'ncert' | 'uploaded';
  bookCode?: string;
  uploadedBy?: string;
  model: EmbeddingProviderId;
  vec: Float32Array;
}

export interface VectorSearchHit {
  chunkId: string;
  chapterId: string;
  vectorScore: number;
  ftsScore: number;
  rrfScore: number;
  model: string;
  source: string;
}

export interface VectorSearchResponse {
  backend: VectorBackendId;
  embeddingModel: string;
  latencyMs: number;
  hits: VectorSearchHit[];
}

export interface VectorClassStats {
  standard: number;
  catalogBooks: number;
  indexedBooks: number;
  curatedChapters: number;
  ncertChapters: number;
  totalChunks: number;
  embeddedChunks: number;
}

export interface VectorDbStats {
  backend: VectorBackendId;
  postgresConnected: boolean;
  dimensions: number;
  primaryModel: string;
  models: Array<{ model: string; chunks: number }>;
  totalChunks: number;
  embeddedChunks: number;
  curatedChunks: number;
  ncertChunks: number;
  uploadedChunks: number;
  catalogBooks: number;
  indexedBooks: number;
  ncertChapters: number;
  curatedChapters: number;
  tableBytes: number;
  byClass: VectorClassStats[];
}

export interface NcertBookStatusRow extends NcertBookEntry {
  status: 'catalog_only' | 'queued' | 'ingesting' | 'indexed' | 'error';
  indexedChapters: number;
  indexedChunks: number;
  curatedChapters: number;
  curatedChunks: number;
  embeddingModel: string | null;
  lastError: string | null;
  ingestedAt: string | null;
}

export interface IngestionJobRow {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  classes: number[];
  embeddingModel: string;
  vectorBackend: string;
  booksTotal: number;
  booksDone: number;
  chaptersUpserted: number;
  chunksUpserted: number;
  notes: string | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

const DATA_DIR = isVercelRuntime()
  ? '/tmp/bookspark-data'
  : path.join(process.cwd(), '.data');
const LOCAL_VECTOR_PATH = path.join(DATA_DIR, 'vector-store.json');

let memIndex: Map<string, MemVectorEntry> | null = null;
let memLoading: Promise<Map<string, MemVectorEntry>> | null = null;
let pgHydratedAt = 0;

function chunkEmbedText(chunk: TextbookChunk): string {
  return `${chunk.chapterTitle} — ${chunk.sectionHeading}. ${chunk.text} ${chunk.keywords.slice(0, 12).join(' ')}`;
}

function buildCuratedEntries(): StoredVectorEntry[] {
  const entries: StoredVectorEntry[] = [];
  for (const ch of CURATED_CHAPTERS) {
    for (const c of chunkChapter(ch)) {
      entries.push({
        id: c.id,
        chapterId: c.chapterId,
        standard: c.standard,
        subjectSlug: c.subjectSlug,
        source: 'curated',
        model: 'local/hash-384',
        vector: embedHash384(chunkEmbedText(c)),
      });
    }
  }
  return entries;
}

function toMemEntry(e: StoredVectorEntry): MemVectorEntry {
  return {
    id: e.id,
    chapterId: e.chapterId,
    standard: e.standard,
    subjectSlug: e.subjectSlug,
    source: e.source,
    bookCode: e.bookCode,
    uploadedBy: e.uploadedBy,
    model: e.model === 'ollama/all-minilm' ? 'ollama/all-minilm' : 'local/hash-384',
    vec: Float32Array.from(e.vector),
  };
}

async function persistLocalIndex(map: Map<string, MemVectorEntry>): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const entries: StoredVectorEntry[] = [];
    for (const e of map.values()) {
      entries.push({
        id: e.id,
        chapterId: e.chapterId,
        standard: e.standard,
        subjectSlug: e.subjectSlug,
        source: e.source,
        bookCode: e.bookCode,
        uploadedBy: e.uploadedBy,
        model: e.model,
        vector: Array.from(e.vec),
      });
    }
    const payload: LocalVectorFile = {
      version: 1,
      dimensions: EMBEDDING_DIM,
      updatedAt: new Date().toISOString(),
      entries,
    };
    const tmp = `${LOCAL_VECTOR_PATH}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(payload), 'utf8');
    await fs.rename(tmp, LOCAL_VECTOR_PATH);
  } catch {
    // Non-fatal on ephemeral/read-only filesystems
  }
}

async function hydrateFromPostgresIfNeeded(map: Map<string, MemVectorEntry>): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const now = Date.now();
  if (pgHydratedAt > 0 && now - pgHydratedAt < 60_000) return;

  const res = await withPg(async (pool) => {
    const { rows } = await pool.query<{
      id: string;
      chapter_id: string;
      standard: number;
      subject_slug: string;
      source: string;
      book_code: string | null;
      uploaded_by: string | null;
      embedding_model: string | null;
      embedding_vec: number[] | null;
    }>(
      `SELECT id, chapter_id, standard, subject_slug, source, book_code, uploaded_by,
              embedding_model, embedding_vec
       FROM public.textbook_chunks
       WHERE embedding_vec IS NOT NULL
       LIMIT 10000`
    );
    return rows;
  });

  if (!res.ok) return;
  pgHydratedAt = now;

  if (res.data.length === 0) {
    // Auto-seed curated vectors into a brand-new empty Postgres database once
    const countRes = await withPg(async (pool) => {
      const { rows } = await pool.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM public.textbook_chunks'
      );
      return Number(rows[0]?.count || 0);
    });
    if (countRes.ok && countRes.data === 0) {
      void syncCuratedVectors({ rebuild: false }).catch(() => {});
    }
    return;
  }

  for (const r of res.data) {
    if (!Array.isArray(r.embedding_vec) || r.embedding_vec.length !== EMBEDDING_DIM) continue;
    map.set(r.id, {
      id: r.id,
      chapterId: r.chapter_id,
      standard: Number(r.standard),
      subjectSlug: r.subject_slug as SubjectSlug,
      source: r.source === 'ncert' ? 'ncert' : r.source === 'uploaded' ? 'uploaded' : 'curated',
      bookCode: r.book_code || undefined,
      uploadedBy: r.uploaded_by || undefined,
      model: r.embedding_model === 'ollama/all-minilm' ? 'ollama/all-minilm' : 'local/hash-384',
      vec: Float32Array.from(r.embedding_vec),
    });
  }
}

async function ensureLocalIndex(): Promise<Map<string, MemVectorEntry>> {
  if (memIndex) return memIndex;
  if (memLoading) return memLoading;

  memLoading = (async () => {
    const map = new Map<string, MemVectorEntry>();
    let loaded = false;
    try {
      const raw = await fs.readFile(LOCAL_VECTOR_PATH, 'utf8');
      const parsed = JSON.parse(raw) as LocalVectorFile;
      if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        for (const e of parsed.entries) {
          if (Array.isArray(e.vector) && e.vector.length === EMBEDDING_DIM) {
            map.set(e.id, toMemEntry(e));
          }
        }
        loaded = map.size > 0;
      }
    } catch {
      // Build deterministically from curated chapters
    }

    if (!loaded) {
      for (const e of buildCuratedEntries()) {
        map.set(e.id, toMemEntry(e));
      }
      void persistLocalIndex(map);
    }

    memIndex = map;
    return map;
  })().finally(() => {
    memLoading = null;
  });

  return memLoading;
}

async function upsertChunksToPostgres(
  chunks: TextbookChunk[],
  vectors: number[][],
  model: EmbeddingProviderId,
  source: 'curated' | 'ncert' | 'uploaded',
  bookCode?: string
): Promise<{ synced: boolean; error?: string }> {
  const res = await withPg(async (pool) => {
    const payload = JSON.stringify(
      chunks.map((c, i) => ({
        id: c.id,
        chapter_id: c.chapterId,
        section_id: c.sectionId,
        standard: c.standard,
        subject_slug: c.subjectSlug,
        book_code: bookCode ?? null,
        page: c.page,
        chunk_index: c.chunkIndex,
        content: c.text,
        metadata: {
          chapterTitle: c.chapterTitle,
          bookTitle: c.bookTitle,
          sectionHeading: c.sectionHeading,
          keywords: c.keywords.slice(0, 20),
        },
        embedding_vec: vectors[i],
        embedding_model: model,
        source,
        token_count: Math.max(1, Math.round(c.text.length / 4)),
        uploaded_by: source === 'uploaded' ? c.uploadedBy ?? null : null,
      }))
    );

    await pool.query(
      `INSERT INTO public.textbook_chunks (
        id, chapter_id, section_id, standard, subject_slug, book_code,
        page, chunk_index, content, metadata, embedding_vec,
        embedding_model, source, token_count, uploaded_by
      )
      SELECT
        (x->>'id'),
        (x->>'chapter_id'),
        (x->>'section_id'),
        (x->>'standard')::smallint,
        (x->>'subject_slug'),
        NULLIF(x->>'book_code', ''),
        (x->>'page')::integer,
        (x->>'chunk_index')::integer,
        (x->>'content'),
        COALESCE(x->'metadata', '{}'::jsonb),
        ARRAY(SELECT (v)::double precision FROM jsonb_array_elements_text(x->'embedding_vec') AS v),
        (x->>'embedding_model'),
        (x->>'source'),
        (x->>'token_count')::integer,
        NULLIF(x->>'uploaded_by', '')
      FROM jsonb_array_elements($1::jsonb) AS x
      ON CONFLICT (id) DO UPDATE SET
        content = EXCLUDED.content,
        metadata = EXCLUDED.metadata,
        embedding_vec = EXCLUDED.embedding_vec,
        embedding_model = EXCLUDED.embedding_model,
        token_count = EXCLUDED.token_count`,
      [payload]
    );
    return true;
  });

  return res.ok ? { synced: true } : { synced: false, error: res.error };
}

export async function upsertChapterVectors(
  chapter: TextbookChapter,
  chunks: TextbookChunk[] = chunkChapter(chapter)
): Promise<{ upserted: number; model: EmbeddingProviderId; syncedPostgres: boolean }> {
  if (chunks.length === 0) {
    return { upserted: 0, model: 'local/hash-384', syncedPostgres: false };
  }

  const map = await ensureLocalIndex();
  for (const [id, entry] of map) {
    if (entry.chapterId === chapter.id) map.delete(id);
  }

  const { vectors, model } = await embedTexts(chunks.map(chunkEmbedText));
  const source: 'curated' | 'ncert' | 'uploaded' =
    chapter.source === 'ncert' ? 'ncert' : chapter.source === 'uploaded' ? 'uploaded' : 'curated';

  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    map.set(c.id, {
      id: c.id,
      chapterId: c.chapterId,
      standard: c.standard,
      subjectSlug: c.subjectSlug,
      source,
      bookCode: chapter.bookCode,
      uploadedBy: c.uploadedBy,
      model,
      vec: Float32Array.from(vectors[i]),
    });
  }
  void persistLocalIndex(map);

  const pg = await upsertChunksToPostgres(chunks, vectors, model, source, chapter.bookCode);
  return { upserted: chunks.length, model, syncedPostgres: pg.synced };
}

export async function deleteChapterVectors(chapterId: string): Promise<void> {
  const map = await ensureLocalIndex();
  let removed = false;
  for (const [id, entry] of map) {
    if (entry.chapterId === chapterId) {
      map.delete(id);
      removed = true;
    }
  }
  if (removed) void persistLocalIndex(map);

  await withPg(async (pool) => {
    await pool.query('DELETE FROM public.textbook_chunks WHERE chapter_id = $1', [chapterId]);
  });
}

export async function searchVectors(params: {
  query: string;
  standard?: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  userId?: string;
  topK?: number;
  extraChunks?: TextbookChunk[];
}): Promise<VectorSearchResponse> {
  const started = performance.now();
  const topK = Math.max(1, Math.min(params.topK ?? 12, 40));
  const map = await ensureLocalIndex();
  await hydrateFromPostgresIfNeeded(map);

  // Include any freshly uploaded/caller-supplied chunks not yet indexed in memory
  if (Array.isArray(params.extraChunks) && params.extraChunks.length > 0) {
    for (const c of params.extraChunks) {
      if (map.has(c.id)) continue;
      map.set(c.id, {
        id: c.id,
        chapterId: c.chapterId,
        standard: c.standard,
        subjectSlug: c.subjectSlug,
        source: c.source,
        uploadedBy: c.uploadedBy,
        model: 'local/hash-384',
        vec: Float32Array.from(embedHash384(chunkEmbedText(c))),
      });
    }
  }

  // Pick dominant embedding model so cosine scores are always comparable
  const modelCounts = new Map<EmbeddingProviderId, number>();
  for (const e of map.values()) {
    modelCounts.set(e.model, (modelCounts.get(e.model) ?? 0) + 1);
  }
  let targetModel: EmbeddingProviderId = 'local/hash-384';
  let bestCount = -1;
  for (const [m, count] of modelCounts) {
    if (count > bestCount) {
      bestCount = count;
      targetModel = m;
    }
  }

  const { vector, model } = await embedQuery(params.query, targetModel);
  const qVec = Float32Array.from(vector);
  const scored: Array<{ entry: MemVectorEntry; sim: number }> = [];

  for (const entry of map.values()) {
    if (entry.model !== model) continue;
    if (params.chapterId && entry.chapterId !== params.chapterId) continue;
    if (typeof params.standard === 'number' && entry.standard !== params.standard) continue;
    if (params.subjectSlug && params.subjectSlug !== 'all' && entry.subjectSlug !== params.subjectSlug) {
      continue;
    }
    if (entry.source === 'uploaded' && params.userId && entry.uploadedBy !== params.userId) {
      continue;
    }
    const sim = cosineSimilarity(qVec, entry.vec);
    if (sim > 0.01) scored.push({ entry, sim });
  }

  scored.sort((a, b) => b.sim - a.sim);
  const hits: VectorSearchHit[] = scored.slice(0, topK).map((s, idx) => ({
    chunkId: s.entry.id,
    chapterId: s.entry.chapterId,
    vectorScore: Math.round(s.sim * 10_000) / 10_000,
    ftsScore: 0,
    rrfScore: Math.round((1 / (60 + idx + 1)) * 10_000) / 10_000,
    model: s.entry.model,
    source: s.entry.source,
  }));

  return {
    backend: pgHydratedAt > 0 && isDatabaseConfigured() ? 'postgres-hybrid' : 'local-float32',
    embeddingModel: model,
    latencyMs: Math.round((performance.now() - started) * 10) / 10,
    hits,
  };
}

export async function syncCuratedVectors(options?: {
  rebuild?: boolean;
  preferredModel?: EmbeddingProviderId;
}): Promise<{
  chunks: number;
  model: EmbeddingProviderId;
  postgresSynced: boolean;
  postgresError?: string;
}> {
  const allChunks: TextbookChunk[] = [];
  for (const ch of CURATED_CHAPTERS) {
    allChunks.push(...chunkChapter(ch));
  }

  const { vectors, model } = await embedTexts(
    allChunks.map(chunkEmbedText),
    options?.preferredModel
  );

  const map = options?.rebuild ? new Map<string, MemVectorEntry>() : await ensureLocalIndex();
  if (options?.rebuild) {
    memIndex = map;
  }

  for (let i = 0; i < allChunks.length; i++) {
    const c = allChunks[i];
    map.set(c.id, {
      id: c.id,
      chapterId: c.chapterId,
      standard: c.standard,
      subjectSlug: c.subjectSlug,
      source: 'curated',
      model,
      vec: Float32Array.from(vectors[i]),
    });
  }
  await persistLocalIndex(map);

  const pg = await upsertChunksToPostgres(allChunks, vectors, model, 'curated');
  if (pg.synced) {
    pgHydratedAt = Date.now();
  }

  return {
    chunks: allChunks.length,
    model,
    postgresSynced: pg.synced,
    postgresError: pg.error,
  };
}

export async function getVectorDbStats(): Promise<VectorDbStats> {
  const map = await ensureLocalIndex();
  await hydrateFromPostgresIfNeeded(map);

  const pgStats = await withPg(async (pool) => {
    const [{ rows: chunkRows }, { rows: bookRows }, { rows: ncertChRows }, { rows: sizeRows }] =
      await Promise.all([
        pool.query<{
          standard: number;
          source: string;
          embedding_model: string | null;
          has_vec: boolean;
          cnt: string;
        }>(`
          SELECT standard, source, embedding_model,
                 (embedding_vec IS NOT NULL) AS has_vec,
                 count(*)::text AS cnt
          FROM public.textbook_chunks
          GROUP BY standard, source, embedding_model, (embedding_vec IS NOT NULL)
        `),
        pool.query<{ standard: number; total: string; indexed: string }>(`
          SELECT standard,
                 count(*)::text AS total,
                 count(*) FILTER (WHERE status = 'indexed')::text AS indexed
          FROM public.ncert_books
          GROUP BY standard
        `),
        pool.query<{ standard: number; cnt: string }>(`
          SELECT standard, count(*)::text AS cnt
          FROM public.ncert_chapters
          GROUP BY standard
        `),
        pool.query<{ bytes: string }>(`
          SELECT COALESCE(pg_total_relation_size('public.textbook_chunks'), 0)::text AS bytes
        `),
      ]);
    return { chunkRows, bookRows, ncertChRows, tableBytes: Number(sizeRows[0]?.bytes || 0) };
  });

  if (pgStats.ok && pgStats.data.chunkRows.length > 0) {
    const modelMap = new Map<string, number>();
    let totalChunks = 0;
    let embeddedChunks = 0;
    let curatedChunks = 0;
    let ncertChunks = 0;
    let uploadedChunks = 0;

    const byStd = new Map<number, VectorClassStats>();
    for (let s = 1; s <= 12; s++) {
      byStd.set(s, {
        standard: s,
        catalogBooks: NCERT_CATALOG.filter((b) => b.standard === s).length,
        indexedBooks: 0,
        curatedChapters: CURATED_CHAPTERS.filter((c) => c.standard === s).length,
        ncertChapters: 0,
        totalChunks: 0,
        embeddedChunks: 0,
      });
    }

    for (const r of pgStats.data.chunkRows) {
      const cnt = Number(r.cnt || 0);
      const std = byStd.get(Number(r.standard));
      totalChunks += cnt;
      if (r.has_vec) embeddedChunks += cnt;
      if (r.source === 'curated') curatedChunks += cnt;
      else if (r.source === 'ncert') ncertChunks += cnt;
      else uploadedChunks += cnt;
      const m = r.embedding_model || 'local/hash-384';
      modelMap.set(m, (modelMap.get(m) ?? 0) + cnt);
      if (std) {
        std.totalChunks += cnt;
        if (r.has_vec) std.embeddedChunks += cnt;
      }
    }

    let catalogBooks = 0;
    let indexedBooks = 0;
    for (const r of pgStats.data.bookRows) {
      const tot = Number(r.total || 0);
      const idx = Number(r.indexed || 0);
      catalogBooks += tot;
      indexedBooks += idx;
      const std = byStd.get(Number(r.standard));
      if (std) {
        std.catalogBooks = tot;
        std.indexedBooks = idx;
      }
    }
    if (catalogBooks === 0) catalogBooks = NCERT_CATALOG.length;

    let ncertChapters = 0;
    for (const r of pgStats.data.ncertChRows) {
      const cnt = Number(r.cnt || 0);
      ncertChapters += cnt;
      const std = byStd.get(Number(r.standard));
      if (std) std.ncertChapters = cnt;
    }

    const models = [...modelMap.entries()]
      .map(([model, chunks]) => ({ model, chunks }))
      .sort((a, b) => b.chunks - a.chunks);

    return {
      backend: 'postgres-hybrid',
      postgresConnected: true,
      dimensions: EMBEDDING_DIM,
      primaryModel: models[0]?.model || 'local/hash-384',
      models,
      totalChunks,
      embeddedChunks,
      curatedChunks,
      ncertChunks,
      uploadedChunks,
      catalogBooks,
      indexedBooks,
      ncertChapters,
      curatedChapters: CURATED_CHAPTERS.length,
      tableBytes: pgStats.data.tableBytes,
      byClass: [...byStd.values()],
    };
  }

  // Local in-memory / JSON vector stats
  const modelMap = new Map<string, number>();
  let curatedChunks = 0;
  let ncertChunks = 0;
  let uploadedChunks = 0;

  const byClass: VectorClassStats[] = Array.from({ length: 12 }, (_, idx) => {
    const standard = idx + 1;
    let total = 0;
    for (const e of map.values()) {
      if (e.standard === standard) total++;
    }
    const stdBooks = NCERT_CATALOG.filter((b) => b.standard === standard);
    return {
      standard,
      catalogBooks: stdBooks.length,
      indexedBooks: 0,
      curatedChapters: CURATED_CHAPTERS.filter((c) => c.standard === standard).length,
      ncertChapters: stdBooks.reduce((sum, b) => sum + b.chapterCount, 0),
      totalChunks: total,
      embeddedChunks: total,
    };
  });

  for (const e of map.values()) {
    modelMap.set(e.model, (modelMap.get(e.model) ?? 0) + 1);
    if (e.source === 'curated') curatedChunks++;
    else if (e.source === 'ncert') ncertChunks++;
    else uploadedChunks++;
  }

  const models = [...modelMap.entries()]
    .map(([model, chunks]) => ({ model, chunks }))
    .sort((a, b) => b.chunks - a.chunks);

  let fileBytes = map.size * EMBEDDING_DIM * 4;
  try {
    fileBytes = (await fs.stat(LOCAL_VECTOR_PATH)).size;
  } catch {
    // estimate
  }

  return {
    backend: pgStats.ok ? 'postgres-hybrid' : 'local-float32',
    postgresConnected: pgStats.ok,
    dimensions: EMBEDDING_DIM,
    primaryModel: models[0]?.model || 'local/hash-384',
    models,
    totalChunks: map.size,
    embeddedChunks: map.size,
    curatedChunks,
    ncertChunks,
    uploadedChunks,
    catalogBooks: NCERT_CATALOG.length,
    indexedBooks: 0,
    ncertChapters: NCERT_TOTAL_CHAPTERS,
    curatedChapters: CURATED_CHAPTERS.length,
    tableBytes: fileBytes,
    byClass,
  };
}

export async function listNcertCatalogWithStatus(): Promise<NcertBookStatusRow[]> {
  const remoteMap = new Map<
    string,
    {
      status: NcertBookStatusRow['status'];
      indexed_chapters: number;
      indexed_chunks: number;
      embedding_model: string | null;
      last_error: string | null;
      ingested_at: Date | string | null;
    }
  >();

  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<{
      code: string;
      status: NcertBookStatusRow['status'];
      indexed_chapters: number;
      indexed_chunks: number;
      embedding_model: string | null;
      last_error: string | null;
      ingested_at: Date | string | null;
    }>(
      'SELECT code, status, indexed_chapters, indexed_chunks, embedding_model, last_error, ingested_at FROM public.ncert_books'
    );
    return rows;
  });

  if (pgRes.ok) {
    for (const r of pgRes.data) remoteMap.set(r.code, r);
  }

  const curatedChunkCounts = new Map<string, number>();
  for (const ch of CURATED_CHAPTERS) {
    const key = `${ch.standard}:${ch.subjectSlug}`;
    curatedChunkCounts.set(key, (curatedChunkCounts.get(key) ?? 0) + chunkChapter(ch).length);
  }

  return NCERT_CATALOG.map((book) => {
    const remote = remoteMap.get(book.code);
    const curatedForScope = CURATED_CHAPTERS.filter(
      (c) => c.standard === book.standard && c.subjectSlug === book.subjectSlug && book.medium === 'English'
    ).length;
    const key = `${book.standard}:${book.subjectSlug}`;
    const ingestedAt = remote?.ingested_at
      ? remote.ingested_at instanceof Date
        ? remote.ingested_at.toISOString()
        : remote.ingested_at
      : null;

    return {
      ...book,
      status: remote?.status ?? 'catalog_only',
      indexedChapters: Number(remote?.indexed_chapters ?? 0),
      indexedChunks: Number(remote?.indexed_chunks ?? 0),
      curatedChapters: curatedForScope,
      curatedChunks: book.medium === 'English' ? curatedChunkCounts.get(key) ?? 0 : 0,
      embeddingModel: remote?.embedding_model ?? null,
      lastError: remote?.last_error ?? null,
      ingestedAt,
    };
  });
}

export async function listIngestionJobs(limit = 15): Promise<IngestionJobRow[]> {
  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<{
      id: string;
      status: IngestionJobRow['status'];
      classes: number[] | null;
      embedding_model: string;
      vector_backend: string;
      books_total: number;
      books_done: number;
      chapters_upserted: number;
      chunks_upserted: number;
      notes: string | null;
      error: string | null;
      started_at: Date | string;
      finished_at: Date | string | null;
    }>(
      'SELECT * FROM public.vector_ingestion_jobs ORDER BY started_at DESC LIMIT $1',
      [Math.max(1, Math.min(limit, 50))]
    );
    return rows;
  });

  if (!pgRes.ok) return [];
  return pgRes.data.map((r) => ({
    id: r.id,
    status: r.status,
    classes: Array.isArray(r.classes) ? r.classes : [],
    embeddingModel: r.embedding_model,
    vectorBackend: r.vector_backend,
    booksTotal: Number(r.books_total || 0),
    booksDone: Number(r.books_done || 0),
    chaptersUpserted: Number(r.chapters_upserted || 0),
    chunksUpserted: Number(r.chunks_upserted || 0),
    notes: r.notes,
    error: r.error,
    startedAt: r.started_at instanceof Date ? r.started_at.toISOString() : String(r.started_at),
    finishedAt: r.finished_at
      ? r.finished_at instanceof Date
        ? r.finished_at.toISOString()
        : String(r.finished_at)
      : null,
  }));
}
