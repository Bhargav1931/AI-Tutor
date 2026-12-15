#!/usr/bin/env python3
"""Offline unit smoke test for scripts/ingest-ncert.py (no network access)."""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("ingest_ncert", ROOT / "scripts" / "ingest-ncert.py")
mod = importlib.util.module_from_spec(spec)  # type: ignore
sys.modules["ingest_ncert"] = mod
spec.loader.exec_module(mod)  # type: ignore

catalog = json.loads((ROOT / "scripts" / "ncert-catalog.json").read_text(encoding="utf-8"))
classes = {b["standard"] for b in catalog}
assert classes == set(range(1, 13)), f"Expected classes 1-12, got {classes}"
codes = [b["code"] for b in catalog]
assert len(codes) == len(set(codes)), "Duplicate NCERT book codes in catalog"

assert mod.parse_classes("1-3,10") == [1, 2, 3, 10]
assert mod.parse_classes("1-12") == list(range(1, 13))

eng_10 = mod.filter_catalog(catalog, [10], None, "English", None)
assert any(b["code"] == "jesc1" for b in eng_10), "Missing Class 10 Science jesc1"
assert any(b["code"] == "jemh1" for b in eng_10), "Missing Class 10 Maths jemh1"

vec = mod.embed_hash384("Photosynthesis in green leaves uses sunlight and chlorophyll.")
assert len(vec) == 384
norm = sum(x * x for x in vec) ** 0.5
assert 0.99 <= norm <= 1.01, f"Expected unit vector, got norm={norm}"

wins = mod.split_windows("Photosynthesis is a vital process. " * 60, max_chars=400, overlap=80)
assert len(wins) >= 4
assert all(len(w) <= 450 for w in wins)

res = subprocess.run(
    [sys.executable, str(ROOT / "scripts" / "ingest-ncert.py"), "--classes", "1-12", "--dry-run"],
    capture_output=True,
    text=True,
    check=True,
)
assert "jesc1" in res.stdout and "aemr1" in res.stdout and "leph1" in res.stdout
print(f"OK: {len(catalog)} NCERT books across Classes 1–12, chunking, hash384, and --dry-run verified.")
