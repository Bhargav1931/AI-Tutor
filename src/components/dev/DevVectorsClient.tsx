'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import type {
  IngestionJobRow,
  NcertBookStatusRow,
  VectorDbStats,
} from '@/lib/rag/vector-store';
import { cn } from '@/lib/utils';

interface VectorsPayload {
  stats: VectorDbStats;
  catalog: NcertBookStatusRow[];
  jobs: IngestionJobRow[];
}

const CLI_SNIPPETS = [
  {
    id: 'rebuild',
    label: '1. Rebuild local 384-dim curated index (zero Python or API keys needed)',
    cmd: 'npm run seed:vectors',
  },
  {
    id: 'install',
    label: '2. (Optional) Install Python tools for bulk official NCERT PDF ingestion',
    cmd: 'pip install -r scripts/requirements-ingest.txt',
  },
  {
    id: 'local',
    label: '3. (Optional) Ingest NCERT PDFs into local .data/vector-store.json (hash-384)',
    cmd: 'python3 scripts/ingest-ncert.py --classes 10 --book jesc1 --embedder hash384 --vector-db local',
  },
  {
    id: 'local-dir',
    label: 'Ingest from your own already-downloaded PDFs folder',
    cmd: 'python3 scripts/ingest-ncert.py --classes 1-12 --from-dir ./my-ncert-pdfs --embedder hash384 --vector-db local',
  },
];

export function DevVectorsClient() {
  const [data, setData] = useState<VectorsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [classFilter, setClassFilter] = useState<string>('all');
  const [mediumFilter, setMediumFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dev/vectors', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (res.ok) setData((await res.json()) as VectorsPayload);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch('/api/dev/vectors/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rebuild: true }),
      });
      const json = (await res.json()) as {
        chunks?: number;
        model?: string;
        postgresSynced?: boolean;
        postgresError?: string;
        latencyMs?: number;
        stats?: VectorDbStats;
      };
      if (res.ok) {
        if (json.stats && data) {
          setData({ ...data, stats: json.stats });
        }
        setSyncMsg(
          `Rebuilt ${json.chunks} curated vectors (${json.model}) in ${json.latencyMs}ms · ` +
            (json.postgresSynced
              ? 'Synced to PostgreSQL.'
              : 'Saved to local .data/vector-store.json.')
        );
      }
    } finally {
      setSyncing(false);
    }
  }

  async function copyCmd(id: string, cmd: string) {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.catalog.filter((b) => {
      if (classFilter !== 'all' && String(b.standard) !== classFilter) return false;
      if (mediumFilter !== 'all' && b.medium !== mediumFilter) return false;
      if (statusFilter === 'curated_sample' && !(b.status !== 'indexed' && b.curatedChapters > 0)) {
        return false;
      }
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'curated_sample' &&
        b.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${b.code} ${b.title} ${b.ncertSubject} ${b.subjectSlug} ${b.edition} class ${b.standard}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, classFilter, mediumFilter, statusFilter, query]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
        Could not load vector database catalog.
      </div>
    );
  }

  const { stats, jobs } = data;
  const englishBooks = data.catalog.filter((b) => b.medium === 'English').length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
            Built-in Hybrid Search · BM25 + 384-dim Cosine RRF
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            NCERT Class 1–12 Vector Database
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {data.catalog.length} official NCERT CBSE textbooks catalogued ({englishBooks}{' '}
            English-medium + Hindi/Sanskrit), plus {stats.curatedChapters} built-in curated study
            chapters ({stats.curatedChunks} embedded chunks).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSync()}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {syncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )}
            Rebuild Curated Vectors
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
            aria-label="Reload"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {syncMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{syncMsg}</span>
        </div>
      )}

      {/* Honest status + copyright banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/10 px-4 py-3.5 text-xs leading-relaxed text-sky-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <div>
          <p className="font-semibold text-white">
            Catalog seeded · Full NCERT PDFs are ingested locally (not committed to Git)
          </p>
          <p className="mt-1 text-sky-200/80">
            Per NCERT&apos;s copyright notice on <code className="font-mono">ncert.nic.in</code>,
            official textbooks are free for personal educational/reference use and may not be
            redistributed in a public repository. This repo stores only the official Class 1–12
            book &amp; chapter metadata catalog, 52 original curated study chapters (102 embedded
            chunks live in{' '}
            <code className="font-mono">textbook_chunks</code>), and the free open-source CLI below
            to fetch, parse, and embed Class 1–12 official PDFs directly into your local index.
          </p>
        </div>
      </div>

      {/* CLI Snippets */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
          <Terminal className="h-4 w-4 text-emerald-400" /> Free Open-Source Ingestion Commands
        </h2>
        <div className="mt-3 space-y-2.5">
          {CLI_SNIPPETS.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-400">{s.label}</p>
                <button
                  type="button"
                  onClick={() => void copyCmd(s.id, s.cmd)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  {copiedId === s.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] text-emerald-300">
                {s.cmd}
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Catalog Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
            Official NCERT Textbook Catalog ({filtered.length} shown)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, code, subject…"
                className="w-52 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter by class"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Classes</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={String(n)}>
                  Class {n}
                </option>
              ))}
            </select>
            <select
              value={mediumFilter}
              onChange={(e) => setMediumFilter(e.target.value)}
              aria-label="Filter by medium"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Mediums</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Sanskrit">Sanskrit</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="indexed">Full PDF Indexed</option>
              <option value="curated_sample">Has Curated Sample</option>
              <option value="catalog_only">Catalog Only</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-3">Class</th>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Edition</th>
                <th className="py-2 pr-3">Ch.</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((b) => (
                <tr key={b.code} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-3 font-mono text-slate-300">{b.standard}</td>
                  <td className="py-2 pr-3 font-mono font-semibold text-emerald-400">{b.code}</td>
                  <td className="py-2 pr-3 font-medium text-white">
                    {b.title}
                    {b.medium !== 'English' && (
                      <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        {b.medium}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{b.ncertSubject}</td>
                  <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">{b.edition}</td>
                  <td className="py-2 pr-3 font-mono text-slate-300">
                    {b.status === 'indexed' ? `${b.indexedChapters}/${b.chapterCount}` : b.chapterCount}
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={cn(
                        'inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                        b.status === 'indexed'
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                          : b.status === 'error'
                            ? 'bg-red-500/15 text-red-300 ring-1 ring-red-500/30'
                            : b.curatedChapters > 0
                              ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                              : 'bg-slate-800 text-slate-400'
                      )}
                    >
                      {b.status === 'indexed'
                        ? `indexed · ${b.indexedChunks} chks`
                        : b.status === 'error'
                          ? 'error'
                          : b.curatedChapters > 0
                            ? `curated (${b.curatedChapters} ch)`
                            : 'catalog_only'}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <a
                      href={b.textbookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 hover:text-emerald-300"
                    >
                      NCERT <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ingestion Jobs */}
      {jobs.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="text-sm font-semibold text-white">Recent Ingestion Jobs</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-slate-800 text-[11px] text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Job ID</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3">Books</th>
                  <th className="py-2 pr-3">Chunks</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2 pr-3 text-slate-300">{j.id}</td>
                    <td className="py-2 pr-3 text-emerald-400">{j.status}</td>
                    <td className="py-2 pr-3 text-slate-300">{j.embeddingModel}</td>
                    <td className="py-2 pr-3 text-slate-300">
                      {j.booksDone}/{j.booksTotal}
                    </td>
                    <td className="py-2 pr-3 text-white">{j.chunksUpserted}</td>
                    <td className="py-2 text-slate-400">{j.notes || j.error || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
