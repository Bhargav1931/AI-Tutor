'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  Rocket,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { DatabaseStatus } from '@/lib/db';
import type { IngestionJobRow, VectorDbStats } from '@/lib/rag/vector-store';
import type { OllamaStatus } from '@/lib/rag/llm';
import type { EngineStatus } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';

interface OverviewPayload {
  runtime: 'vercel' | 'node';
  nodeVersion: string;
  database: DatabaseStatus;
  ollama?: OllamaStatus;
  setupMessage?: string;
  counts: {
    students: number;
    developers: number;
    curatedChapters: number;
    ncertBooks: number;
    ncertChapters: number;
    studentChapters: number;
    conversations: number;
    notes: number;
    textbookChunks: number;
  };
  vectorStats: VectorDbStats;
  recentJobs: IngestionJobRow[];
  engine: EngineStatus;
  embeddingConfig: {
    activeProvider: string;
    ollamaEmbedModel: string;
    ollamaConfigured: boolean;
  };
  timestamp: string;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DevOverviewClient() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningSetup, setRunningSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const load = useCallback(async (opts?: { probe?: boolean; setup?: boolean }) => {
    if (opts?.setup) setRunningSetup(true);
    else setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (opts?.probe) qs.set('probe', '1');
      if (opts?.setup) qs.set('setup', '1');
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(`/api/dev/overview${suffix}`, {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as OverviewPayload;
      setData(json);
      if (json.setupMessage) setBannerMsg(json.setupMessage);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load telemetry.');
    } finally {
      setLoading(false);
      setRunningSetup(false);
    }
  }, []);

  useEffect(() => {
    void load({ probe: false });
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
        Could not load overview: {error}
      </div>
    );
  }

  if (!data) return null;

  const { database, counts, vectorStats, engine, ollama, runtime } = data;
  const cloudCount = engine.providers.filter(
    (p) => p.id !== 'local-rag' && p.id !== 'ollama' && p.configured
  ).length;

  const isPgLive = database.configured && database.status === 'live';
  const isPgOffline = database.configured && database.status === 'offline';
  const isVercelDemo = !database.configured && runtime === 'vercel';
  const isLocalReady = !database.configured && runtime !== 'vercel';

  const dbBadge = isPgLive
    ? 'LIVE'
    : isPgOffline
      ? 'OFFLINE'
      : isVercelDemo
        ? 'DEMO STORE'
        : 'READY';

  const dbBadgeColor =
    isPgLive || isLocalReady
      ? 'text-emerald-400'
      : isVercelDemo
        ? 'text-sky-400'
        : 'text-amber-400';

  const dbSubtitle = isPgLive
    ? `${database.provider} · ${database.latencyMs ?? 0}ms · auto-migrated ✓`
    : isLocalReady
      ? 'Built-in .data/aitutor.json · zero config'
      : isVercelDemo
        ? 'Temporary storage · add Neon Postgres for permanent save'
        : `${database.provider} · using local fallback`;

  const aiBadge =
    cloudCount > 0
      ? engine.aiLabel.split(' ')[0]
      : ollama?.live
        ? 'Ollama'
        : 'Built-in';

  const aiSub =
    cloudCount > 0
      ? `${engine.aiLabel} · active`
      : ollama?.live
        ? `${ollama.chatModel} · ${ollama.latencyMs ?? 0}ms`
        : 'Textbook Engine · zero-key ready';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
            System Telemetry · Auto-Setup Enabled
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Overview &amp; Health
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Database status, built-in NCERT Class 1–12 hybrid search, and AI provider configuration.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load({ setup: true })}
            disabled={runningSetup || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {runningSetup ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wrench className="h-3.5 w-3.5" />
            )}
            Run Auto-Setup &amp; Sync
          </button>
          <button
            type="button"
            onClick={() => void load({ probe: true })}
            disabled={loading || runningSetup}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </button>
        </div>
      </header>

      {bannerMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {bannerMsg}
          </span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-emerald-300/70 hover:text-emerald-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top KPI Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Database</span>
            {isPgLive || isLocalReady ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : isVercelDemo ? (
              <Sparkles className="h-4 w-4 text-sky-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            )}
          </div>
          <p className={cn('mt-2 font-mono text-2xl font-semibold', dbBadgeColor)}>{dbBadge}</p>
          <p className="mt-1 truncate font-mono text-[11px] text-slate-400" title={dbSubtitle}>
            {dbSubtitle}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Hybrid Search Index</span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">
            {vectorStats.embeddedChunks} / {vectorStats.totalChunks}
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            {vectorStats.primaryModel} · {formatBytes(vectorStats.tableBytes)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>NCERT Catalog (1–12)</span>
            <HardDrive className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">
            {vectorStats.indexedBooks} / {vectorStats.catalogBooks} books
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            +{vectorStats.curatedChapters} built-in study chapters
          </p>
        </div>

        <Link
          href="/dev/models"
          className="group rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active AI Engine</span>
            <Cpu className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">{aiBadge}</p>
          <p className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span className="truncate">{aiSub}</span>
            <ArrowRight className="h-3 w-3 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-400" />
          </p>
        </Link>
      </section>

      {/* Contextual guidance banner — ONLY shown when helpful, never scary when working */}
      {isVercelDemo && (
        <section className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs text-sky-100">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="font-semibold text-white">
                Running in Zero-Config Demo Mode — want permanent storage in 1 click?
              </p>
              <p className="text-sky-200/85">
                Every table and seed record is created <strong>automatically</strong> on first
                request (no SQL Editor or multiple API keys needed). In Vercel, go to{' '}
                <strong className="text-white">
                  Storage → Create Database → Neon (Postgres) → Connect
                </strong>{' '}
                (this sets <code className="rounded bg-slate-950/70 px-1 py-0.5 font-mono">DATABASE_URL</code>),
                then click <strong className="text-white">Redeploy</strong>.
              </p>
            </div>
            <Link
              href="/dev/models"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/40 bg-slate-950/60 px-3 py-1.5 font-medium text-sky-200 hover:text-white"
            >
              Add Free AI Key <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>
      )}

      {isPgOffline && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">
          <p className="font-semibold text-amber-200">
            {database.provider} unreachable ({database.envVar})
          </p>
          {database.lastError && (
            <p className="mt-1 inline-block rounded bg-amber-950/70 px-2 py-0.5 font-mono text-[11px] text-amber-200">
              {database.lastError}
              {database.retryInSec > 0 ? ` · retrying in ${database.retryInSec}s` : ''}
            </p>
          )}
          {database.hint && <p className="mt-1.5 text-amber-200/90">{database.hint}</p>}
          <p className="mt-1 text-amber-200/75">
            The student app remains online using built-in local storage automatically.
          </p>
        </section>
      )}

      {/* AI + Database Details */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-emerald-400" /> Table Row Counts
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Accounts', value: counts.students },
              { label: 'Developers', value: counts.developers },
              { label: 'Curated Ch.', value: counts.curatedChapters },
              { label: 'NCERT Books', value: counts.ncertBooks },
              { label: 'NCERT Ch.', value: counts.ncertChapters },
              { label: 'Uploads', value: counts.studentChapters },
              { label: 'Chats', value: counts.conversations },
              { label: 'Saved Notes', value: counts.notes },
              { label: 'Chunks', value: counts.textbookChunks },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5"
              >
                <p className="font-mono text-lg font-semibold text-white">{item.value}</p>
                <p className="text-[11px] text-slate-400">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 font-mono text-[11px] text-slate-400">
            <span>
              Runtime: <span className="text-slate-200">{runtime}</span> ({data.nodeVersion})
            </span>
            {database.host && (
              <span className="truncate">
                Host: <span className="text-slate-200">{database.host}</span>
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Rocket className="h-4 w-4 text-sky-400" /> Easy Build &amp; Deploy Stack
          </h2>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <p className="font-semibold text-emerald-300">1. Local (Zero Config)</p>
              <code className="mt-1 block font-mono text-[11px] text-slate-300">
                npm install &amp;&amp; npm run dev
              </code>
              <p className="mt-1 text-slate-400">
                No database, no Docker, no API keys needed. Saves in <code className="font-mono">.data/</code>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <p className="font-semibold text-sky-300">2. Docker (App + Auto-Migrating Postgres)</p>
              <code className="mt-1 block font-mono text-[11px] text-slate-300">
                docker compose up --build
              </code>
              <p className="mt-1 text-slate-400">
                Add <code className="font-mono">--profile ollama</code> only if you want local Ollama LLM.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <p className="font-semibold text-violet-300">3. Cloud (Vercel / Render)</p>
              <p className="mt-1 text-slate-400">
                Set a single <code className="font-mono text-slate-200">DATABASE_URL</code> (Neon / Render /
                Railway / Supabase Postgres) + optional free{' '}
                <code className="font-mono text-slate-200">GROQ_API_KEY</code> or{' '}
                <code className="font-mono text-slate-200">GEMINI_API_KEY</code>. Tables auto-create on boot.
              </p>
            </div>
          </div>
          {cloudCount === 0 && (
            <Link
              href="/dev/models"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Upgrade AI with a free Groq (Llama 3.3) or Gemini key <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>

      {/* Class 1–12 Coverage */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookOpen className="h-4 w-4 text-emerald-400" /> Class 1–12 Textbook Coverage
          </h2>
          <Link
            href="/dev/vectors"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Manage Catalog <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {vectorStats.byClass.map((row) => (
            <div
              key={row.standard}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Class {row.standard}</span>
                <span className="font-mono text-[11px] text-emerald-400">
                  {row.totalChunks} chunks
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {row.curatedChapters} curated · {row.indexedBooks}/{row.catalogBooks} NCERT books
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{
                    width: `${Math.min(100, Math.max(row.curatedChapters > 0 ? 18 : 4, Math.round((row.indexedBooks / Math.max(1, row.catalogBooks)) * 100)))}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Ingestion Jobs (if any) */}
      {data.recentJobs.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="text-sm font-semibold text-white">Recent Ingestion Jobs</h2>
          <div className="mt-3 divide-y divide-slate-800 text-xs">
            {data.recentJobs.map((job) => (
              <div key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono text-slate-200">{job.id}</span>
                  <span className="ml-2 text-slate-400">
                    {job.embeddingModel} · {job.chunksUpserted} chunks
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-mono text-[10px] uppercase',
                      job.status === 'completed'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : job.status === 'failed'
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-sky-500/15 text-sky-300'
                    )}
                  >
                    {job.status}
                  </span>
                  <span className="text-slate-500">{formatRelativeTime(job.startedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
