'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AIProviderId,
  EngineStatus,
  ModelSelectionId,
  ProviderConfigStatus,
} from '@/types';
import type { OllamaStatus } from '@/lib/rag/llm';
import { MODEL_CATALOG } from '@/lib/models';
import { setSessionHeaderKey } from '@/lib/auth-client';
import { useUser } from '@/components/UserContext';
import { cn } from '@/lib/utils';

type CloudProvider = Exclude<AIProviderId, 'local-rag' | 'ollama'>;

const PROVIDER_META: Record<
  CloudProvider,
  { name: string; placeholder: string; hint: string; docsUrl: string; envVar: string; badge?: string }
> = {
  groq: {
    name: 'Groq (Free Open-Source Llama)',
    placeholder: 'gsk_…',
    hint: 'Easiest way to run Llama 3.3 70B on Vercel — ultra-fast free tier, no Docker or Ollama needed.',
    docsUrl: 'https://console.groq.com/keys',
    envVar: 'GROQ_API_KEY',
    badge: 'Recommended · Free',
  },
  gemini: {
    name: 'Google Gemini',
    placeholder: 'AIzaSy…',
    hint: 'Free tier with native photo, video, and voice support.',
    docsUrl: 'https://aistudio.google.com/apikey',
    envVar: 'GEMINI_API_KEY',
    badge: 'Free · Multimodal',
  },
  openai: {
    name: 'OpenAI',
    placeholder: 'sk-proj-…',
    hint: 'Works with GPT-4o mini, GPT-4o, and Whisper audio.',
    docsUrl: 'https://platform.openai.com/api-keys',
    envVar: 'OPENAI_API_KEY',
  },
  anthropic: {
    name: 'Anthropic Claude',
    placeholder: 'sk-ant-…',
    hint: 'Works with Claude Sonnet 4.5 and image vision.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    envVar: 'ANTHROPIC_API_KEY',
  },
  openrouter: {
    name: 'OpenRouter',
    placeholder: 'sk-or-v1-…',
    hint: 'Single key for Gemini, Llama, DeepSeek, Qwen, and Claude.',
    docsUrl: 'https://openrouter.ai/keys',
    envVar: 'OPENROUTER_API_KEY',
  },
};

export function DevModelsClient() {
  const { user, setUser, setEngine, engine } = useUser();
  const [providers, setProviders] = useState<ProviderConfigStatus[]>(engine.providers);
  const [inputs, setInputs] = useState<Record<CloudProvider, string>>({
    groq: '',
    gemini: '',
    openai: '',
    anthropic: '',
    openrouter: '',
  });
  const [preferredModel, setPreferredModel] = useState<ModelSelectionId>(
    user.preferredModel || 'auto'
  );
  const [busyProvider, setBusyProvider] = useState<CloudProvider | null>(null);
  const [statusMap, setStatusMap] = useState<
    Partial<Record<CloudProvider, { ok: boolean; msg: string }>>
  >({});
  const [savingModel, setSavingModel] = useState(false);
  const [modelMsg, setModelMsg] = useState<string | null>(null);
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [ollamaUrlInput, setOllamaUrlInput] = useState('http://127.0.0.1:11434');
  const [ollamaModelInput, setOllamaModelInput] = useState('llama3.2:3b');
  const [savingOllama, setSavingOllama] = useState(false);
  const [testingOllama, setTestingOllama] = useState(false);
  const [ollamaMsg, setOllamaMsg] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadModels = useCallback(async () => {
    const res = await fetch('/api/models', { cache: 'no-store', credentials: 'same-origin' });
    if (res.ok) {
      const json = (await res.json()) as {
        engine: EngineStatus;
        preferredModel?: ModelSelectionId;
        ollama?: OllamaStatus;
      };
      setEngine(json.engine);
      setProviders(json.engine.providers);
      if (json.preferredModel) setPreferredModel(json.preferredModel);
      if (json.ollama) {
        setOllama(json.ollama);
        if (json.ollama.baseUrl) setOllamaUrlInput(json.ollama.baseUrl);
        if (json.ollama.chatModel) setOllamaModelInput(json.ollama.chatModel);
      }
    }
  }, [setEngine]);

  async function saveOllamaConfig(clear = false) {
    setSavingOllama(true);
    setOllamaMsg(null);
    const baseUrl = clear ? '' : ollamaUrlInput.trim();
    const chatModel = clear ? '' : ollamaModelInput.trim();
    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'ollama', baseUrl, chatModel }),
      });
      const json = (await res.json()) as {
        error?: string;
        engine?: EngineStatus;
        ollama?: OllamaStatus;
      };
      if (!res.ok) {
        setOllamaMsg({ ok: false, msg: json.error || 'Could not save Ollama URL.' });
        return;
      }
      setSessionHeaderKey('ollama-url', baseUrl || null);
      setSessionHeaderKey('ollama-model', chatModel || null);
      if (json.engine) {
        setEngine(json.engine);
        setProviders(json.engine.providers);
      }
      if (json.ollama) {
        setOllama(json.ollama);
        setOllamaUrlInput(json.ollama.baseUrl || 'http://127.0.0.1:11434');
        setOllamaModelInput(json.ollama.chatModel || 'llama3.2:3b');
      }
      setOllamaMsg({
        ok: true,
        msg: clear
          ? 'Reset to server environment defaults.'
          : json.ollama?.live
            ? `Saved & connected to Ollama at ${json.ollama.baseUrl} (${json.ollama.latencyMs}ms).`
            : `Saved Ollama Base URL (${json.ollama?.baseUrl || baseUrl}). Start Ollama locally or via "docker compose up --build" to connect.`,
      });
    } finally {
      setSavingOllama(false);
    }
  }

  async function testOllama() {
    setTestingOllama(true);
    setOllamaMsg(null);
    try {
      const res = await fetch('/api/models/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'ollama',
          baseUrl: ollamaUrlInput.trim() || undefined,
          chatModel: ollamaModelInput.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; ollama?: OllamaStatus };
      if (json.ollama) setOllama(json.ollama);
      setOllamaMsg({
        ok: Boolean(json.ok),
        msg: json.message || (json.ok ? 'Ollama connected.' : 'Ollama unreachable.'),
      });
    } finally {
      setTestingOllama(false);
    }
  }

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  async function saveKey(provider: CloudProvider) {
    const apiKey = inputs[provider].trim();
    if (!apiKey) return;
    setBusyProvider(provider);
    setStatusMap((prev) => ({ ...prev, [provider]: undefined }));
    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey }),
      });
      const json = (await res.json()) as {
        error?: string;
        engine?: EngineStatus;
      };
      if (res.ok && json.engine) {
        setSessionHeaderKey(provider, apiKey);
        setEngine(json.engine);
        setProviders(json.engine.providers);
        setInputs((prev) => ({ ...prev, [provider]: '' }));
        setStatusMap((prev) => ({
          ...prev,
          [provider]: { ok: true, msg: 'Encrypted & saved to your developer session.' },
        }));
      } else {
        setStatusMap((prev) => ({
          ...prev,
          [provider]: { ok: false, msg: json.error || 'Failed to save key.' },
        }));
      }
    } finally {
      setBusyProvider(null);
    }
  }

  async function removeKey(provider: CloudProvider) {
    setBusyProvider(provider);
    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: '' }),
      });
      const json = (await res.json()) as { engine?: EngineStatus };
      setSessionHeaderKey(provider, null);
      if (json.engine) {
        setEngine(json.engine);
        setProviders(json.engine.providers);
      }
      setStatusMap((prev) => ({
        ...prev,
        [provider]: { ok: true, msg: 'Session key cleared.' },
      }));
    } finally {
      setBusyProvider(null);
    }
  }

  async function testKey(provider: CloudProvider) {
    setBusyProvider(provider);
    try {
      const res = await fetch('/api/models/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: inputs[provider].trim() || undefined }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setStatusMap((prev) => ({
        ...prev,
        [provider]: {
          ok: Boolean(json.ok),
          msg: json.message || json.error || (json.ok ? 'Connected!' : 'Connection failed.'),
        },
      }));
    } finally {
      setBusyProvider(null);
    }
  }

  async function savePreferredModel(modelId: ModelSelectionId) {
    setPreferredModel(modelId);
    setSavingModel(true);
    setModelMsg(null);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredModel: modelId }),
      });
      const json = await res.json();
      if (res.ok && json.user) {
        setUser(json.user);
        setModelMsg(`Default model updated to ${modelId}.`);
      }
    } finally {
      setSavingModel(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
          AI Provider &amp; Embedding Configuration
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Models &amp; API Keys
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Moved out of the student interface. Configure optional cloud LLM keys or inspect the free
          open-source 384-dim embedding pipeline.
        </p>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        <p>
          Keys entered here are encrypted with <strong>AES-256-GCM</strong> in an{' '}
          <code className="font-mono">HttpOnly</code> cookie (<code className="font-mono">bookspark_ai_keys</code>)
          and are never written to PostgreSQL or exposed to student accounts. For shared production
          deployments, set <code className="font-mono">GEMINI_API_KEY</code> /{' '}
          <code className="font-mono">OPENAI_API_KEY</code> in server environment variables.
        </p>
      </div>

      {/* Default Model Picker */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="h-4 w-4 text-emerald-400" /> Default Synthesis Model
          </h2>
          {savingModel && <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />}
        </div>
        <select
          value={preferredModel}
          onChange={(e) => void savePreferredModel(e.target.value as ModelSelectionId)}
          className="mt-3 w-full max-w-md rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
        >
          {MODEL_CATALOG.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} — {m.providerLabel}
            </option>
          ))}
        </select>
        {modelMsg && <p className="mt-2 text-xs text-emerald-400">{modelMsg}</p>}
      </section>

      {/* Open-Source Self-Hosted LLM (Ollama) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Optional: Ollama (Local Laptop / Docker Only)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              <strong>Not needed on Vercel or Render</strong> — use free <strong>Groq</strong> or{' '}
              <strong>Gemini</strong> below for cloud deploys. Only set this if you run Ollama on
              your own computer or Docker (<code className="font-mono">--profile ollama</code>).
            </p>
          </div>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold',
              ollama?.live
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'bg-slate-800 text-slate-400'
            )}
          >
            {ollama?.live ? 'ONLINE' : 'OPTIONAL'}
          </span>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="ollama-base-url" className="block font-mono text-[10px] uppercase text-slate-400">
              OLLAMA_BASE_URL
            </label>
            <input
              id="ollama-base-url"
              type="url"
              value={ollamaUrlInput}
              onChange={(e) => setOllamaUrlInput(e.target.value)}
              placeholder="http://127.0.0.1:11434 or http://ollama:11434"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ollama-chat-model" className="block font-mono text-[10px] uppercase text-slate-400">
              OLLAMA_CHAT_MODEL
            </label>
            <input
              id="ollama-chat-model"
              type="text"
              value={ollamaModelInput}
              onChange={(e) => setOllamaModelInput(e.target.value)}
              placeholder="llama3.2:3b"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <p className="font-mono text-[11px] text-slate-500">
          Embed model: <span className="text-sky-300">{ollama?.embedModel || 'all-minilm'}</span> ·
          Active endpoint:{' '}
          <span className="text-slate-300">{ollama?.baseUrl || 'not configured'}</span>
        </p>

        {ollama && ollama.installedModels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-mono text-slate-500">Installed:</span>
            {ollama.installedModels.map((m) => (
              <span
                key={m}
                className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-slate-200"
              >
                {m}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingOllama}
              onClick={() => void saveOllamaConfig(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingOllama ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Ollama URL
            </button>
            <button
              type="button"
              disabled={testingOllama}
              onClick={() => void testOllama()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
            >
              {testingOllama ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cpu className="h-3.5 w-3.5" />}
              Test Ollama
            </button>
            {providers.find((p) => p.id === 'ollama')?.source === 'session' && (
              <button
                type="button"
                disabled={savingOllama}
                onClick={() => void saveOllamaConfig(true)}
                className="rounded-xl border border-slate-800 px-2.5 py-2 text-[11px] text-slate-400 hover:text-slate-200"
              >
                Reset
              </button>
            )}
          </div>
          <code className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
            docker compose --profile ollama up --build
          </code>
        </div>

        {ollamaMsg && (
          <p
            className={cn(
              'flex items-center gap-1.5 text-[11px]',
              ollamaMsg.ok ? 'text-emerald-300' : 'text-amber-300'
            )}
          >
            {ollamaMsg.ok ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            {ollamaMsg.msg}
          </p>
        )}
      </section>

      {/* Provider Keys */}
      <section className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PROVIDER_META) as CloudProvider[]).map((id) => {
          const meta = PROVIDER_META[id];
          const info = providers.find((p) => p.id === id);
          const status = statusMap[id];
          const busy = busyProvider === id;
          return (
            <div
              key={id}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{meta.name}</h3>
                    {meta.badge && (
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                        {meta.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">{meta.hint}</p>
                  <div className="mt-1 flex items-center gap-3 text-[11px]">
                    <code className="font-mono text-slate-500">{meta.envVar}</code>
                    <a
                      href={meta.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-emerald-400 hover:text-emerald-300"
                    >
                      Get key <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                    info?.configured
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                      : 'bg-slate-800 text-slate-400'
                  )}
                >
                  {info?.configured ? `ON (${info.source})` : 'OFF'}
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="password"
                  value={inputs[id]}
                  onChange={(e) => setInputs((prev) => ({ ...prev, [id]: e.target.value }))}
                  placeholder={info?.configured ? 'Paste new key to replace…' : meta.placeholder}
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy || !inputs[id].trim()}
                  onClick={() => void saveKey(id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" /> Save
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || (!info?.configured && !inputs[id].trim())}
                  onClick={() => void testKey(id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
                >
                  {busy ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <KeyRound className="h-3 w-3" />
                  )}
                  Test connection
                </button>
                {info?.source === 'session' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeKey(id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" /> Clear
                  </button>
                )}
              </div>

              {status && (
                <p
                  className={cn(
                    'flex items-center gap-1.5 text-[11px]',
                    status.ok ? 'text-emerald-300' : 'text-red-300'
                  )}
                >
                  {status.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {status.msg}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* Free Open-Source Embeddings */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="text-sm font-semibold text-white">
          Zero-Config Hybrid Search &amp; Embeddings (384 dimensions)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl border border-emerald-500/25 bg-slate-950 p-3.5">
            <p className="font-mono font-semibold text-emerald-400">local/hash-384 (Default)</p>
            <p className="mt-1 text-slate-400">
              Built-in deterministic 384-dim dense vectors paired with BM25 keyword search (Reciprocal
              Rank Fusion). Runs everywhere — Vercel, Docker, Windows, Mac, Linux — with zero API keys,
              no Edge Functions, and no extra extensions.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            <p className="font-mono font-semibold text-sky-400">Ollama all-minilm (Optional)</p>
            <p className="mt-1 text-slate-400">
              Optional local neural embeddings when running Ollama. Set{' '}
              <code className="font-mono">EMBEDDING_PROVIDER=ollama</code> and{' '}
              <code className="font-mono">OLLAMA_BASE_URL=http://127.0.0.1:11434</code>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
