'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { AnswerMode, BoardType, EngineStatus, ModelSelectionId } from '@/types';
import { useUser } from './UserContext';
import {
  ALL_STANDARDS,
  ANSWER_MODES,
  BOARD_OPTIONS,
  formatStandard,
  getTierForStandard,
} from '@/lib/standards';
import { CLOUD_PROVIDERS, MODEL_CATALOG } from '@/lib/models';
import { setFallbackToken, setSessionHeaderKey } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function ProfileClient() {
  const router = useRouter();
  const { user, setUser, engine, setEngine, cookieFallbackActive } = useUser();
  const [name, setName] = useState(user.name);
  const [standard, setStandard] = useState(user.standard);
  const [board, setBoard] = useState<BoardType>(user.board);
  const [preferredMode, setPreferredMode] = useState<AnswerMode>(user.preferredMode);
  const [preferredModel, setPreferredModel] = useState<ModelSelectionId>(
    user.preferredModel || 'auto'
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Per-provider API key inputs & status
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [providerFeedback, setProviderFeedback] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});

  const tier = getTierForStandard(standard);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, standard, board, preferredMode, preferredModel }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        if (cookieFallbackActive && data.token) {
          setFallbackToken(data.token);
        }
        setSavedMsg(
          `Saved! Your default workspace is now set to ${formatStandard(data.user.standard)}.`
        );
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveProviderKey(providerId: string, apiKey: string | null) {
    setBusyProvider(providerId);
    setProviderFeedback((prev) => {
      const next = { ...prev };
      delete next[providerId];
      return next;
    });
    try {
      const cleaned = apiKey?.trim() || null;
      if (cookieFallbackActive) {
        setSessionHeaderKey(providerId, cleaned);
      }
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId, apiKey: cleaned }),
      });
      const data = (await res.json()) as { engine?: EngineStatus; error?: string };
      if (!res.ok) {
        setProviderFeedback((prev) => ({
          ...prev,
          [providerId]: { ok: false, text: data.error || 'Could not update key.' },
        }));
        return;
      }
      if (data.engine) setEngine(data.engine);
      setKeyInputs((prev) => ({ ...prev, [providerId]: '' }));
      setProviderFeedback((prev) => ({
        ...prev,
        [providerId]: {
          ok: true,
          text: cleaned
            ? 'Saved securely for this browser session (AES-256-GCM encrypted cookie).'
            : 'Session API key removed.',
        },
      }));
    } catch {
      setProviderFeedback((prev) => ({
        ...prev,
        [providerId]: { ok: false, text: 'Network error while saving key.' },
      }));
    } finally {
      setBusyProvider(null);
    }
  }

  async function testProviderKey(providerId: string) {
    setBusyProvider(`test-${providerId}`);
    try {
      const candidate = keyInputs[providerId]?.trim() || undefined;
      const res = await fetch('/api/models/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId, apiKey: candidate }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      setProviderFeedback((prev) => ({
        ...prev,
        [providerId]: {
          ok: Boolean(data.ok),
          text: data.message || (data.ok ? 'Connected!' : 'Test failed.'),
        },
      }));
    } catch {
      setProviderFeedback((prev) => ({
        ...prev,
        [providerId]: { ok: false, text: 'Network error while testing connection.' },
      }));
    } finally {
      setBusyProvider(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-forest">Student Settings</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">Profile & AI Models</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Adjust your standard, default explanation format, and connected multimodal AI models.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-3xl border border-paper-border bg-white p-6 shadow-card sm:p-8"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Email</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1.5 w-full rounded-xl border border-paper-border bg-paper-linen px-3.5 py-2.5 text-sm text-ink-muted"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-ink">Student Standard / Class</label>
            <span className="rounded-full bg-forest-tint px-2.5 py-0.5 text-xs font-semibold text-forest">
              {tier.stage} · {tier.name}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-12">
            {ALL_STANDARDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStandard(s)}
                className={cn(
                  'rounded-xl border py-2 text-xs font-semibold transition',
                  standard === s
                    ? 'border-forest bg-forest text-white shadow-soft'
                    : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border'
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-muted">{tier.sentenceStyle}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-ink">Board / Curriculum</label>
            <select
              value={board}
              onChange={(e) => setBoard(e.target.value as BoardType)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {BOARD_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Default answer style</label>
            <select
              value={preferredMode}
              onChange={(e) => setPreferredMode(e.target.value as AnswerMode)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {ANSWER_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Default AI model</label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value as ModelSelectionId)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {savedMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save preferences
          </button>
        </div>
      </form>

      {/* Multimodal AI Models & API Keys */}
      <section
        id="models"
        className="scroll-mt-6 space-y-4 rounded-3xl border border-paper-border bg-white p-6 shadow-card sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-border pb-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-tint text-forest">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Multimodal AI Models & API Keys
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                Connect any provider below (or set environment variables in{' '}
                <code className="rounded bg-paper-linen px-1 font-mono">.env.local</code> / Vercel)
                for direct vision, video, and Whisper/audio understanding grounded in your
                textbooks. Without a key, Bookspark uses its built-in{' '}
                <strong>Local Textbook RAG</strong>.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" /> Encrypted session cookie
          </span>
        </div>

        <div className="grid gap-3.5">
          {CLOUD_PROVIDERS.map((prov) => {
            const status = engine.providers.find((p) => p.id === prov.id);
            const configured = Boolean(status?.configured);
            const feedback = providerFeedback[prov.id];
            const isSaving = busyProvider === prov.id;
            const isTesting = busyProvider === `test-${prov.id}`;

            return (
              <div
                key={prov.id}
                className="rounded-2xl border border-paper-border bg-paper/70 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">{prov.name}</h3>
                      {configured ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Connected ({status?.source === 'env' ? 'Server env' : 'Session'})
                          {status?.maskedKey ? ` · ${status.maskedKey}` : ''}
                        </span>
                      ) : (
                        <span className="rounded-full bg-paper-linen px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                          Not configured
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">{prov.capabilities}</p>
                  </div>
                  <a
                    href={prov.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
                  >
                    Get key <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={keyInputs[prov.id] ?? ''}
                    onChange={(e) =>
                      setKeyInputs((prev) => ({ ...prev, [prov.id]: e.target.value }))
                    }
                    placeholder={
                      configured
                        ? `Replace ${prov.envVar} (${prov.placeholder})`
                        : `Paste ${prov.envVar} (${prov.placeholder})`
                    }
                    className="min-w-[200px] flex-1 rounded-xl border border-paper-strong bg-white px-3 py-2 font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-muted focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isSaving || !(keyInputs[prov.id]?.trim())}
                    onClick={() => saveProviderKey(prov.id, keyInputs[prov.id] ?? '')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={isTesting || (!configured && !(keyInputs[prov.id]?.trim()))}
                    onClick={() => testProviderKey(prov.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:bg-paper-linen disabled:opacity-50"
                  >
                    {isTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Test'}
                  </button>
                  {status?.source === 'session' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => saveProviderKey(prov.id, null)}
                      title="Remove session key"
                      className="rounded-xl border border-red-200 bg-white p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {feedback && (
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-[11px] font-medium',
                      feedback.ok ? 'text-emerald-800' : 'text-red-700'
                    )}
                  >
                    {feedback.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                    <span>{feedback.text}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Engine & Backend Status */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Cpu className="h-4 w-4 text-forest" />
            Active AI Engine: {engine.aiLabel}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{engine.aiDescription}</p>
        </div>

        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Database className="h-4 w-4 text-forest" />
            Storage: {engine.storageLabel}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            {engine.storageProvider === 'supabase'
              ? `Connected live to Supabase PostgreSQL${engine.supabaseProjectRef ? ` (${engine.supabaseProjectRef})` : ''}. Your profile, chapters, chats, and notes are persisted in PostgreSQL.`
              : engine.storageProvider === 'supabase-offline'
                ? `Supabase PostgreSQL${engine.supabaseProjectRef ? ` (${engine.supabaseProjectRef})` : ''} is provisioned and configured, but this preview sandbox blocks direct outbound calls to *.supabase.co — serving seamlessly from the local mirror here and syncing automatically on Vercel/local deploys.`
                : engine.storageProvider === 'vercel-tmp'
                  ? 'Running on Vercel temporary serverless storage (signed sessions survive cold starts). Add NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in Vercel for permanent Supabase PostgreSQL persistence.'
                  : 'Supabase migration is ready at supabase/migrations/001_init.sql. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local or Vercel for durable PostgreSQL storage.'}
          </p>
          <Link
            href="/records"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
          >
            View my student database records →
          </Link>
        </div>
      </section>
    </div>
  );
}
