import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { getOllamaBaseUrl, getOllamaChatModel, getSessionSecret, normalizeOllamaBaseUrl } from './env';

export const KEYS_COOKIE_NAME = 'bookspark_ai_keys';

export interface ResolvedApiKeys {
  groq?: string;
  gemini?: string;
  openai?: string;
  anthropic?: string;
  openrouter?: string;
  openrouterModel?: string;
  ollamaBaseUrl?: string;
  ollamaChatModel?: string;
}

export type CloudProviderKey = 'groq' | 'gemini' | 'openai' | 'anthropic' | 'openrouter';

function deriveAesKey(): Buffer {
  return crypto.createHash('sha256').update(Buffer.from(getSessionSecret())).digest();
}

export function encryptKeys(keys: ResolvedApiKeys): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveAesKey(), iv);
  const payload = Buffer.from(JSON.stringify(keys), 'utf8');
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function decryptKeys(raw: string): ResolvedApiKeys {
  try {
    const buf = Buffer.from(raw, 'base64url');
    if (buf.length < 29) return {};
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveAesKey(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain) as ResolvedApiKeys;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function maskApiKey(key?: string): string | undefined {
  if (!key) return undefined;
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••';
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

export async function getSessionApiKeys(req?: Request): Promise<ResolvedApiKeys> {
  let fromCookie: ResolvedApiKeys = {};
  try {
    const store = await cookies();
    const raw = store.get(KEYS_COOKIE_NAME)?.value;
    if (raw) fromCookie = decryptKeys(raw);
  } catch {
    // ignore outside request scope
  }

  if (!req) return fromCookie;

  // Header fallback for embedded iframe browsers where cookies are blocked
  const hGroq = req.headers.get('x-bs-key-groq')?.trim();
  const hGemini = req.headers.get('x-bs-key-gemini')?.trim();
  const hOpenai = req.headers.get('x-bs-key-openai')?.trim();
  const hAnthropic = req.headers.get('x-bs-key-anthropic')?.trim();
  const hOpenrouter = req.headers.get('x-bs-key-openrouter')?.trim();
  const hOllamaUrl = normalizeOllamaBaseUrl(req.headers.get('x-bs-ollama-url'));
  const hOllamaModel = req.headers.get('x-bs-ollama-model')?.trim();

  return {
    groq: hGroq || fromCookie.groq,
    gemini: hGemini || fromCookie.gemini,
    openai: hOpenai || fromCookie.openai,
    anthropic: hAnthropic || fromCookie.anthropic,
    openrouter: hOpenrouter || fromCookie.openrouter,
    openrouterModel: fromCookie.openrouterModel,
    ollamaBaseUrl: hOllamaUrl || normalizeOllamaBaseUrl(fromCookie.ollamaBaseUrl),
    ollamaChatModel: hOllamaModel || fromCookie.ollamaChatModel?.trim() || undefined,
  };
}

export async function resolveApiKeys(req?: Request): Promise<{
  keys: ResolvedApiKeys;
  sources: Record<CloudProviderKey, 'env' | 'session' | 'none'>;
}> {
  const session = await getSessionApiKeys(req);
  const envGroq = process.env.GROQ_API_KEY?.trim();
  const envGemini = process.env.GEMINI_API_KEY?.trim();
  const envOpenai = process.env.OPENAI_API_KEY?.trim();
  const envAnthropic = process.env.ANTHROPIC_API_KEY?.trim();
  const envOpenrouter = process.env.OPENROUTER_API_KEY?.trim();
  const envOllamaUrl = getOllamaBaseUrl();
  const envOllamaModel = getOllamaChatModel();

  const keys: ResolvedApiKeys = {
    groq: session.groq || envGroq || undefined,
    gemini: session.gemini || envGemini || undefined,
    openai: session.openai || envOpenai || undefined,
    anthropic: session.anthropic || envAnthropic || undefined,
    openrouter: session.openrouter || envOpenrouter || undefined,
    openrouterModel:
      session.openrouterModel ||
      process.env.OPENROUTER_MODEL?.trim() ||
      'google/gemini-2.0-flash-001',
    ollamaBaseUrl: normalizeOllamaBaseUrl(session.ollamaBaseUrl) || envOllamaUrl,
    ollamaChatModel: session.ollamaChatModel || envOllamaModel,
  };

  const sources: Record<CloudProviderKey, 'env' | 'session' | 'none'> = {
    groq: session.groq ? 'session' : envGroq ? 'env' : 'none',
    gemini: session.gemini ? 'session' : envGemini ? 'env' : 'none',
    openai: session.openai ? 'session' : envOpenai ? 'env' : 'none',
    anthropic: session.anthropic ? 'session' : envAnthropic ? 'env' : 'none',
    openrouter: session.openrouter ? 'session' : envOpenrouter ? 'env' : 'none',
  };

  return { keys, sources };
}

export function setSessionApiKeysCookie(
  res: NextResponse,
  keys: ResolvedApiKeys,
  isHttps: boolean
): void {
  const hasAny = Boolean(
    keys.groq ||
      keys.gemini ||
      keys.openai ||
      keys.anthropic ||
      keys.openrouter ||
      keys.ollamaBaseUrl ||
      keys.ollamaChatModel
  );
  res.cookies.set({
    name: KEYS_COOKIE_NAME,
    value: hasAny ? encryptKeys(keys) : '',
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    path: '/',
    maxAge: hasAny ? 60 * 60 * 24 * 30 : 0,
  });
}
