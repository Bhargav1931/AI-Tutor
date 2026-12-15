import type { EngineStatus, ProviderConfigStatus } from '@/types';
import { maskApiKey, type CloudProviderKey, type ResolvedApiKeys } from './api-keys';
import { getSupabaseConnectivity } from './supabase-status';

export function getSupabaseUrl(): string | undefined {
  const raw = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/\/+$/, '');
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  return raw;
}

export function getSupabaseAnonKey(): string | undefined {
  const raw = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  )
    .trim()
    .replace(/^['"]|['"]$/g, '');
  return raw || undefined;
}

export function getSupabaseServiceRoleKey(): string | undefined {
  const raw = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  )
    .trim()
    .replace(/^['"]|['"]$/g, '');
  return raw || undefined;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

export function isSupabaseServiceConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

export function isVercelRuntime(): boolean {
  return Boolean(process.env.VERCEL);
}

/**
 * Validates and normalizes an Ollama server base URL (http/https only, blocks
 * cloud instance metadata endpoints to prevent SSRF when set via dev UI).
 */
export function normalizeOllamaBaseUrl(raw?: string | null): string | undefined {
  const trimmed = (raw ?? '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (!trimmed) return undefined;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined;
    if (u.username || u.password) return undefined;
    const host = u.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === '100.100.100.200' ||
      host === 'metadata.google.internal' ||
      host === 'metadata.azure.internal' ||
      host.startsWith('169.254.') ||
      host.startsWith('[fe80:') ||
      host.startsWith('fe80:') ||
      host === '0.0.0.0'
    ) {
      return undefined;
    }
    return `${u.protocol}//${u.host}${u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return undefined;
  }
}

export function getOllamaBaseUrl(): string | undefined {
  return normalizeOllamaBaseUrl(process.env.OLLAMA_BASE_URL);
}

export function getOllamaChatModel(): string {
  return process.env.OLLAMA_CHAT_MODEL?.trim() || 'llama3.2:3b';
}

export function getOllamaEmbedModel(): string {
  return process.env.OLLAMA_EMBED_MODEL?.trim() || 'all-minilm';
}

export function getSupabaseTimeoutMs(): number {
  const parsed = Number(process.env.SUPABASE_TIMEOUT_MS);
  if (Number.isFinite(parsed) && parsed >= 1000 && parsed <= 30_000) return Math.round(parsed);
  return 6000;
}

export function getSessionSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    'bookspark-ai-tutor-local-dev-session-secret-change-in-production-2026';
  return new TextEncoder().encode(secret);
}

export function buildEngineStatus(
  resolvedKeys?: ResolvedApiKeys,
  sources?: Record<CloudProviderKey, 'env' | 'session' | 'none'>
): EngineStatus {
  const keys: ResolvedApiKeys = resolvedKeys ?? {
    gemini: process.env.GEMINI_API_KEY?.trim() || undefined,
    openai: process.env.OPENAI_API_KEY?.trim() || undefined,
    anthropic: process.env.ANTHROPIC_API_KEY?.trim() || undefined,
    openrouter: process.env.OPENROUTER_API_KEY?.trim() || undefined,
  };
  const src: Record<CloudProviderKey, 'env' | 'session' | 'none'> = sources ?? {
    gemini: keys.gemini ? 'env' : 'none',
    openai: keys.openai ? 'env' : 'none',
    anthropic: keys.anthropic ? 'env' : 'none',
    openrouter: keys.openrouter ? 'env' : 'none',
  };

  const effectiveOllamaUrl = normalizeOllamaBaseUrl(keys.ollamaBaseUrl) || getOllamaBaseUrl();
  const effectiveOllamaModel = keys.ollamaChatModel?.trim() || getOllamaChatModel();
  const ollamaSource: 'session' | 'env' | 'none' = normalizeOllamaBaseUrl(keys.ollamaBaseUrl)
    ? keys.ollamaBaseUrl !== getOllamaBaseUrl()
      ? 'session'
      : getOllamaBaseUrl()
        ? 'env'
        : 'session'
    : getOllamaBaseUrl()
      ? 'env'
      : 'none';

  const providers: ProviderConfigStatus[] = [
    {
      id: 'gemini',
      name: 'Google Gemini',
      configured: Boolean(keys.gemini),
      source: src.gemini,
      maskedKey: maskApiKey(keys.gemini),
      supports: { text: true, image: true, video: 'native', audio: 'native' },
    },
    {
      id: 'openai',
      name: 'OpenAI',
      configured: Boolean(keys.openai),
      source: src.openai,
      maskedKey: maskApiKey(keys.openai),
      supports: { text: true, image: true, video: 'keyframes', audio: 'whisper' },
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      configured: Boolean(keys.anthropic),
      source: src.anthropic,
      maskedKey: maskApiKey(keys.anthropic),
      supports: { text: true, image: true, video: 'keyframes', audio: 'transcript' },
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      configured: Boolean(keys.openrouter),
      source: src.openrouter,
      maskedKey: maskApiKey(keys.openrouter),
      supports: { text: true, image: true, video: 'keyframes', audio: 'transcript' },
    },
    {
      id: 'ollama',
      name: 'Ollama (Open-Source LLM)',
      configured: Boolean(effectiveOllamaUrl),
      source: ollamaSource,
      maskedKey: effectiveOllamaUrl,
      supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
    },
    {
      id: 'local-rag',
      name: 'Built-in Textbook Search',
      configured: true,
      source: 'built-in',
      supports: { text: true, image: false, video: 'caption', audio: 'transcript' },
    },
  ];

  const supabase = isSupabaseServiceConfigured();
  const sbConn = getSupabaseConnectivity();
  const vercel = isVercelRuntime();

  let storageProvider: EngineStatus['storageProvider'];
  let storageLabel: string;
  if (supabase && sbConn.status === 'live') {
    storageProvider = 'supabase';
    storageLabel = 'Supabase PostgreSQL (Live)';
  } else if (supabase && sbConn.status === 'offline') {
    storageProvider = 'supabase-offline';
    storageLabel = 'Supabase Ready · Local Sync';
  } else if (supabase) {
    storageProvider = 'supabase';
    storageLabel = 'Supabase PostgreSQL';
  } else if (vercel) {
    storageProvider = 'vercel-tmp';
    storageLabel = 'Serverless Temp Store';
  } else {
    storageProvider = 'local';
    storageLabel = 'Local Store (.data)';
  }

  const cloudCount = providers.filter(
    (p) => p.id !== 'local-rag' && p.id !== 'ollama' && p.configured
  ).length;
  const supabaseProjectRef = sbConn.projectRef;
  const baseStorage = { storageProvider, storageLabel, supabaseProjectRef };

  if (keys.gemini) {
    return {
      aiProvider: 'gemini',
      aiLabel: cloudCount > 1 ? `Gemini 2.5 + ${cloudCount - 1} more` : 'Gemini 2.5 Flash',
      aiDescription:
        'Cloud multimodal AI grounded in your textbooks. Reads text, images, video, and voice.',
      ...baseStorage,
      multimodalCloud: true,
      providers,
    };
  }
  if (keys.openai) {
    return {
      aiProvider: 'openai',
      aiLabel: cloudCount > 1 ? `OpenAI GPT-4o + ${cloudCount - 1} more` : 'OpenAI GPT-4o mini',
      aiDescription:
        'Cloud multimodal AI grounded in your textbooks with vision and audio transcription.',
      ...baseStorage,
      multimodalCloud: true,
      providers,
    };
  }
  if (keys.anthropic) {
    return {
      aiProvider: 'anthropic',
      aiLabel: cloudCount > 1 ? `Claude Sonnet + ${cloudCount - 1} more` : 'Claude Sonnet 4.5',
      aiDescription:
        'Cloud multimodal AI grounded in your textbooks with vision support.',
      ...baseStorage,
      multimodalCloud: true,
      providers,
    };
  }
  if (keys.openrouter) {
    return {
      aiProvider: 'openrouter',
      aiLabel: 'OpenRouter Multimodal',
      aiDescription:
        'Cloud multimodal gateway grounded in your textbooks.',
      ...baseStorage,
      multimodalCloud: true,
      providers,
    };
  }
  if (effectiveOllamaUrl) {
    return {
      aiProvider: 'ollama',
      aiLabel: `Ollama (${effectiveOllamaModel})`,
      aiDescription: `Free self-hosted open-source LLM (${effectiveOllamaModel}) grounded strictly in your textbooks.`,
      ...baseStorage,
      multimodalCloud: false,
      providers,
    };
  }

  return {
    aiProvider: 'local-rag',
    aiLabel: 'Textbook',
    aiDescription:
      'Answers directly from your loaded textbooks. Connect Ollama (open-source) or a cloud key in Developer Console (/dev/models) for LLM synthesis.',
    ...baseStorage,
    multimodalCloud: false,
    providers,
  };
}

export function getEngineStatus(): EngineStatus {
  return buildEngineStatus();
}
