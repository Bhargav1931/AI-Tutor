'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  SearchCode,
  Server,
  Users,
  XCircle,
} from 'lucide-react';
import type { EngineStatus } from '@/types';
import type { VectorDbStats } from '@/lib/rag/vector-store';
import type { OllamaStatus } from '@/lib/rag/llm';

interface OverviewResponse {
  database: {
    configured: boolean;
    live: boolean;
    projectRef?: string;
    error?: string;
    errorKind?:
      | 'network-blocked'
      | 'timeout'
      | 'auth'
      | 'schema'
      | 'maintenance'
      | 'http'
      | 'unknown';
    hint?: string;
    lastCheckedAt?: string;
    nextRetryAt?: string;
    latencyMs: number;
  };
  supabasePublic?: { url: string; anonKey: string } | null;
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
  ollama?: OllamaStatus;
  engine: EngineStatus;
  runtime: {
    node: string;
    platform: string;
    environment: string;
    uptimeSec: number;
  };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DevOverviewClient() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [browserSb, setBrowserSb] = useState<
    | { state: 'idle' | 'checking' }
    | { state: 'live'; status: number; latencyMs: number }
    | { state: 'error'; detail: string }
  >({ state: 'idle' });
  const [isSandboxHost, setIsSandboxHost] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsSandboxHost(window.location.hostname.endsWith('.e2b.app'));
    }
  }, []);

  const probeBrowserSupabase = useCallback(async (pub?: { url: string; anonKey: string } | null) => {
    if (!pub?.url || !pub?.anonKey) {
      setBrowserSb({ state: 'idle' });
      return;
    }
    setBrowserSb({ state: 'checking' });
    const started = performance.now();
    try {
      let res = await fetch(`${pub.url}/rest/v1/`, {
        method: 'GET',
        headers: { apikey: pub.anonKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      });
      if (res.status === 404) {
        res = await fetch(`${pub.url}/auth/v1/health`, {
          method: 'GET',
          headers: { apikey: pub.anonKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
          cache: 'no-store',
        });
      }
      const latencyMs = Math.round(performance.now() - started);
      if (res.ok) {
        setBrowserSb({ state: 'live', status: res.status, latencyMs });
      } else {
        setBrowserSb({ state: 'error', detail: `HTTP ${res.status}` });
      }
    } catch {
      setBrowserSb({ state: 'error', detail: 'unreachable from browser' });
    }
  }, []);

  const load = useCallback(
    async (forceProbe = false) => {
      if (forceProbe) setProbing(true);
      else setLoading(true);
      try {
        const res = await fetch(`/api/dev/overview${forceProbe ? '?probe=1' : ''}`, {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (res.ok) {
          const json = (await res.json()) as OverviewResponse;
          setData(json);
          if (json.supabasePublic) {
            void probeBrowserSupabase(json.supabasePublic);
          }
        }
      } finally {
        setLoading(false);
        setProbing(false);
      }
    },
    [probeBrowserSupabase]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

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
        Could not load developer telemetry.
      </div>
    );
  }

  const { database, counts, vectorStats, ollama, engine, runtime } = data;
  const maxChunks = Math.max(1, ...vectorStats.byClass.map((c) => c.totalChunks));
  const cloudKeyCount = engine.providers.filter(
    (p) => p.id !== 'local-rag' && p.id !== 'ollama' && p.configured
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
            System Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Overview &amp; Health
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live database connectivity, NCERT Class 1–12 vector store coverage, and runtime state.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={probing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
        >
          <RefreshCw className={probing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          Probe Supabase &amp; Refresh
        </button>
      </header>

      {/* Top KPI strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Supabase Postgres</span>
            {database.live ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 text-amber-400" />
            )}
          </div>
          <p className="mt-2 font-mono text-lg font-semibold text-white">
            {database.live
              ? 'LIVE'
              : !database.configured
                ? 'NOT CONFIGURED'
                : database.errorKind === 'network-blocked' && isSandboxHost
                  ? 'SANDBOX BLOCKED'
                  : database.errorKind === 'maintenance'
                    ? 'MAINTENANCE (503)'
                    : database.errorKind === 'auth'
                      ? 'AUTH ERROR'
                      : database.errorKind === 'schema'
                        ? 'SCHEMA MISSING'
                        : 'OFFLINE FALLBACK'}
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
            {database.projectRef ? `ref: ${database.projectRef}` : 'No project ref'} ·{' '}
            {database.latencyMs}ms
          </p>
          {browserSb.state === 'live' && (
            <p className="mt-0.5 font-mono text-[10px] text-emerald-400">
              Browser → Supabase: LIVE ({browserSb.latencyMs}ms)
            </p>
          )}
          {browserSb.state === 'error' && !database.live && (
            <p className="mt-0.5 font-mono text-[10px] text-amber-400">
              Browser → Supabase: {browserSb.detail}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Vector Index ({vectorStats.backend})</span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-semibold text-white">
            {vectorStats.embeddedChunks.toLocaleString()} /{' '}
            {vectorStats.totalChunks.toLocaleString()}
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            {vectorStats.dimensions}-dim · {formatBytes(vectorStats.tableBytes)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>NCERT Catalog (1–12)</span>
            <HardDrive className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-semibold text-white">
            {vectorStats.indexedBooks} / {vectorStats.catalogBooks || 129} books
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            +{vectorStats.curatedChapters} curated study chapters
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active AI Engine</span>
            <Cpu className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 truncate text-base font-semibold text-white">{engine.aiLabel}</p>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            {cloudKeyCount} cloud key(s) ·{' '}
            {ollama?.live
              ? `Ollama LIVE (${ollama.installedModels.length} models)`
              : ollama?.configured
                ? 'Ollama offline'
                : 'Ollama off'}
          </p>
        </div>
      </div>

      {!database.configured && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-xs leading-relaxed text-amber-200 space-y-1.5">
          <strong className="font-semibold text-amber-100">Supabase environment variables not set</strong>
          <p>
            Add <code className="font-mono text-emerald-300">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code className="font-mono text-emerald-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
            <code className="font-mono text-emerald-300">SUPABASE_SERVICE_ROLE_KEY</code> in{' '}
            <code className="font-mono">.env.local</code> or Vercel Project Settings → Environment
            Variables, then redeploy.
          </p>
        </div>
      )}

      {!database.live && database.configured && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-xs leading-relaxed text-amber-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="font-semibold text-amber-100">
              {database.errorKind === 'auth'
                ? 'Supabase Authentication Error'
                : database.errorKind === 'schema'
                  ? 'Supabase Schema Missing'
                  : database.errorKind === 'maintenance'
                    ? 'Supabase Temporary Maintenance (HTTP 503)'
                    : database.errorKind === 'network-blocked'
                      ? 'Supabase Egress Blocked by Preview Sandbox Firewall'
                      : 'Supabase Unreachable — Local Mirror Active'}
            </strong>
            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-100">
              {database.error || 'offline'}
              {database.nextRetryAt ? ' · auto-retry backoff active' : ''}
            </span>
          </div>
          <p>
            {database.hint ||
              `Project ${database.projectRef} is configured, but could not be reached (${database.error || 'network error'}). Serving from .data/aitutor.json and .data/vector-store.json until connectivity returns.`}
          </p>
          {browserSb.state === 'live' && (
            <p className="text-emerald-300">
              Verified directly from your browser: Supabase project{' '}
              <code className="font-mono">{database.projectRef}</code> is online and responding (HTTP{' '}
              {browserSb.status}, {browserSb.latencyMs}ms). Only this preview container&apos;s server-side
              firewall blocks outbound HTTPS to <code className="font-mono">*.supabase.co</code>.
            </p>
          )}
          {database.errorKind === 'network-blocked' && (
            <p className="font-mono text-[11px] text-amber-100/90">
              Run outside the sandbox with open-source Ollama LLM:{' '}
              <code className="rounded bg-slate-950/70 px-1.5 py-0.5 text-emerald-300">
                docker compose up --build
              </code>{' '}
              (or see <code className="rounded bg-slate-950/70 px-1.5 py-0.5 text-emerald-300">docker-compose.local-db.yml</code> for offline pgvector Postgres)
            </p>
          )}
        </div>
      )}

      {/* Class 1–12 Vector Coverage */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Class 1–12 Vector Chunks Distribution
            </h2>
            <p className="text-xs text-slate-400">
              Embedded chunks currently loaded in <code className="font-mono">{vectorStats.backend}</code>{' '}
              per NCERT standard
            </p>
          </div>
          <Link
            href="/dev/vectors"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:underline"
          >
            Manage catalog &amp; ingestion <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {vectorStats.byClass.map((c) => {
            const pct = Math.max(8, Math.round((c.totalChunks / maxChunks) * 100));
            return (
              <div
                key={c.standard}
                className="flex flex-col justify-end rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center"
              >
                <div className="flex h-16 items-end justify-center">
                  <div
                    className="w-6 rounded-t-md bg-emerald-500/75 transition-all"
                    style={{ height: `${c.totalChunks > 0 ? pct : 4}%` }}
                  />
                </div>
                <p className="mt-2 font-mono text-xs font-semibold text-white">Cl.{c.standard}</p>
                <p className="font-mono text-[10px] text-emerald-400">{c.totalChunks} chks</p>
                <p className="font-mono text-[10px] text-slate-500">
                  {c.indexedBooks}/{c.catalogBooks} bks
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Table Counts */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-emerald-400" /> Database Records (
            {database.live ? 'Supabase' : 'Local Mirror'})
          </h2>
          <dl className="mt-3 divide-y divide-slate-800 text-xs">
            {[
              ['students (total)', counts.students],
              ['students (role = developer)', counts.developers],
              ['ncert_books (catalog)', vectorStats.catalogBooks || counts.ncertBooks],
              ['ncert_chapters (ingested PDFs)', vectorStats.ncertChapters || counts.ncertChapters],
              ['curated_chapters', counts.curatedChapters],
              ['textbook_chunks (vectors)', vectorStats.totalChunks || counts.textbookChunks],
              ['student_chapters (uploads)', counts.studentChapters],
              ['student_conversations', counts.conversations],
              ['student_notes', counts.notes],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex items-center justify-between py-2">
                <dt className="font-mono text-slate-400">{label}</dt>
                <dd className="font-mono font-semibold text-white">{val}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Runtime & Quick Links */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <Server className="h-4 w-4 text-sky-400" /> Runtime &amp; Embedding Stack
            </h2>
            <dl className="mt-3 divide-y divide-slate-800 text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Node.js</dt>
                <dd className="font-mono text-white">
                  {runtime.node} ({runtime.platform})
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Environment</dt>
                <dd className="font-mono text-white">{runtime.environment}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Process uptime</dt>
                <dd className="font-mono text-white">{runtime.uptimeSec}s</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Configured embedder</dt>
                <dd className="font-mono text-emerald-400">{vectorStats.configuredModel}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Supabase Edge embed (gte-small)</dt>
                <dd className="font-mono text-slate-200">
                  {vectorStats.edgeEmbedAvailable ? 'Deployed (JWT-gated)' : 'Not configured'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-slate-400">Ollama (open-source LLM)</dt>
                <dd className="text-right font-mono text-slate-200">
                  {ollama?.live
                    ? `LIVE · ${ollama.chatModel} (${ollama.latencyMs}ms)`
                    : ollama?.configured
                      ? `OFFLINE · ${ollama.baseUrl}`
                      : 'Not configured'}{' '}
                  <Link href="/dev/models" className="text-emerald-400 hover:underline">
                    Configure
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Qdrant vector DB</dt>
                <dd className="font-mono text-slate-200">
                  {vectorStats.qdrantConfigured ? 'Configured' : 'Off (using pgvector / local)'}
                </dd>
              </div>
            </dl>
          </section>

          <div className="grid grid-cols-3 gap-3">
            <Link
              href="/dev/vectors"
              className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center transition hover:border-emerald-500/40"
            >
              <Database className="mx-auto h-4 w-4 text-emerald-400" />
              <p className="mt-2 text-xs font-semibold text-white">Vector DB</p>
            </Link>
            <Link
              href="/dev/playground"
              className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center transition hover:border-emerald-500/40"
            >
              <SearchCode className="mx-auto h-4 w-4 text-sky-400" />
              <p className="mt-2 text-xs font-semibold text-white">RAG Debug</p>
            </Link>
            <Link
              href="/dev/users"
              className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center transition hover:border-emerald-500/40"
            >
              <Users className="mx-auto h-4 w-4 text-violet-400" />
              <p className="mt-2 text-xs font-semibold text-white">Users &amp; Roles</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
