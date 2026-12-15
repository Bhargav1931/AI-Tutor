'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Play, SearchCode, ShieldX } from 'lucide-react';
import type { RetrievalInspectionCandidate } from '@/lib/rag/retriever';
import { ALL_STANDARDS } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta } from '@/lib/subjects';
import { cn } from '@/lib/utils';

interface InspectResult {
  mode: 'hybrid' | 'vector' | 'lexical';
  confidence: 'high' | 'medium' | 'low';
  vectorBackend: string;
  embeddingModel: string;
  vectorLatencyMs: number;
  totalLatencyMs: number;
  baseTokens: string[];
  expandedTokens: string[];
  totalIndexedChunks: number;
  candidates: RetrievalInspectionCandidate[];
}

export function DevPlaygroundClient() {
  const [query, setQuery] = useState('How does Ohm law relate current and resistance?');
  const [standard, setStandard] = useState(10);
  const [subjectSlug, setSubjectSlug] = useState('all');
  const [mode, setMode] = useState<'hybrid' | 'vector' | 'lexical'>('hybrid');
  const [includeOtherStandards, setIncludeOtherStandards] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InspectResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runInspect(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dev/rag-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          standard,
          subjectSlug,
          mode,
          includeOtherStandards,
          topK: 10,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Inspection failed.');
      } else {
        setResult(json as InspectResult);
      }
    } catch {
      setError('Network error running inspection.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
          Retrieval Debugger
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          RAG &amp; Vector Search Inspector
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Compare hybrid (BM25 + vector cosine), pure vector, and lexical scoring, and verify the
          anti-hallucination grounding gate.
        </p>
      </header>

      <form
        onSubmit={runInspect}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
      >
        <div>
          <label htmlFor="rag-q" className="block text-xs font-semibold text-slate-300">
            Test query
          </label>
          <input
            id="rag-q"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. photosynthesis, quantum banana orbit, Newton second law…"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={standard}
            onChange={(e) => setStandard(Number(e.target.value))}
            aria-label="Class"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {ALL_STANDARDS.map((s) => (
              <option key={s} value={s}>
                Class {s}
              </option>
            ))}
          </select>

          <select
            value={subjectSlug}
            onChange={(e) => setSubjectSlug(e.target.value)}
            aria-label="Subject"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="all">All Subjects</option>
            {ALL_SUBJECT_SLUGS.map((slug) => (
              <option key={slug} value={slug}>
                {getSubjectMeta(slug).name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs">
            {(['hybrid', 'vector', 'lexical'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  'rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold capitalize transition',
                  mode === m ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeOtherStandards}
              onChange={(e) => setIncludeOtherStandards(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-emerald-500"
            />
            All classes
          </label>

          <button
            type="submit"
            disabled={loading}
            className="ml-auto inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run trace
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Confidence</p>
              <p
                className={cn(
                  'mt-1 font-mono text-sm font-bold uppercase',
                  result.confidence === 'high'
                    ? 'text-emerald-400'
                    : result.confidence === 'medium'
                      ? 'text-amber-400'
                      : 'text-red-400'
                )}
              >
                {result.confidence}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Backend</p>
              <p className="mt-1 font-mono text-xs font-semibold text-white">
                {result.vectorBackend}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Embedder</p>
              <p className="mt-1 truncate font-mono text-xs font-semibold text-emerald-300">
                {result.embeddingModel}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Vector Latency</p>
              <p className="mt-1 font-mono text-xs font-semibold text-white">
                {result.vectorLatencyMs} ms
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Total Latency</p>
              <p className="mt-1 font-mono text-xs font-semibold text-white">
                {result.totalLatencyMs} ms
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 font-mono text-[11px] text-slate-300">
            <span className="text-slate-500">base tokens:</span>{' '}
            {result.baseTokens.length ? result.baseTokens.join(', ') : '(none)'}
            {result.expandedTokens.length > 0 && (
              <>
                <span className="mx-2 text-slate-700">|</span>
                <span className="text-slate-500">expanded:</span>{' '}
                {result.expandedTokens.join(', ')}
              </>
            )}
          </div>

          {result.candidates.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
              <SearchCode className="mx-auto h-6 w-6 text-slate-500" />
              <p className="mt-2 text-sm text-slate-300">
                0 matching chunks in this scope — the tutor will safely decline instead of
                hallucinating.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {result.candidates.map((c, idx) => (
                <div
                  key={c.chunkId}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">#{idx + 1}</span>
                      <span className="text-sm font-semibold text-white">{c.chapterTitle}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        · Cl.{c.standard} · {c.subjectSlug} · p.{c.page}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                        c.passedGate
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                          : 'bg-red-500/15 text-red-300 ring-1 ring-red-500/30'
                      )}
                    >
                      {c.passedGate ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> GATE PASSED
                        </>
                      ) : (
                        <>
                          <ShieldX className="h-3 w-3" /> REJECTED
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{c.excerpt}</p>
                  <div className="mt-2.5 flex flex-wrap gap-3 font-mono text-[11px] text-slate-400">
                    <span>
                      score: <strong className="text-white">{c.rawScore}</strong> ({c.normalizedScore}%)
                    </span>
                    <span>
                      vec_cos:{' '}
                      <strong className="text-emerald-300">
                        {c.vectorScore !== null ? c.vectorScore.toFixed(4) : '—'}
                      </strong>
                    </span>
                    {result.mode !== 'vector' && (
                      <>
                        <span>
                          base: {c.baseMatches}/{c.baseTotal}
                        </span>
                        <span>
                          groups: {c.coveredGroups}/{c.baseTotal}
                        </span>
                        <span>title/kw: {c.titleOrKwMatches}</span>
                      </>
                    )}
                    <span>source: {c.source}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
