'use client';

const TOKEN_KEY = 'bookspark_fallback_token';
const LOCAL_KEYS_PREFIX = 'bookspark_local_key_';
const WIN_NAME_PREFIX = '__BOOKSPARK_SESSION__:';

let memoryToken: string | null = null;
const memoryProviderKeys: Record<string, string> = {};
let fetchPatched = false;

function safeReadWindowName(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    if (window.name && window.name.startsWith(WIN_NAME_PREFIX)) {
      const val = window.name.slice(WIN_NAME_PREFIX.length).trim();
      return val || null;
    }
  } catch {
    // ignore
  }
  return null;
}

function safeWriteWindowName(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.name = `${WIN_NAME_PREFIX}${token}`;
    } else if (window.name && window.name.startsWith(WIN_NAME_PREFIX)) {
      window.name = '';
    }
  } catch {
    // ignore
  }
}

/**
 * Extracts a short-lived fallback token passed in `#bs_auth=...` when a browser
 * blocks third-party cookies AND web storage inside an embedded preview iframe.
 * Hash fragments are never transmitted to the server or included in Referer headers,
 * and we strip the hash immediately via history.replaceState.
 */
export function extractTokenFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const hash = window.location.hash;
    if (!hash || !hash.includes('bs_auth=')) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const token = params.get('bs_auth')?.trim() || null;
    if (token) {
      setFallbackToken(token);
      params.delete('bs_auth');
      const remaining = params.toString();
      const cleanUrl =
        window.location.pathname + window.location.search + (remaining ? `#${remaining}` : '');
      window.history.replaceState(null, '', cleanUrl);
    }
    return token;
  } catch {
    return null;
  }
}

export function getFallbackToken(): string | null {
  if (typeof window === 'undefined') return null;
  const fromHash = extractTokenFromHash();
  if (fromHash) return fromHash;
  if (memoryToken) return memoryToken;
  try {
    const s = window.sessionStorage.getItem(TOKEN_KEY);
    if (s) {
      memoryToken = s;
      return s;
    }
  } catch {
    // sessionStorage blocked in strict 3P iframe
  }
  try {
    const l = window.localStorage.getItem(TOKEN_KEY);
    if (l) {
      memoryToken = l;
      return l;
    }
  } catch {
    // localStorage blocked in strict 3P iframe
  }
  const w = safeReadWindowName();
  if (w) {
    memoryToken = w;
    return w;
  }
  return null;
}

export function setFallbackToken(token: string): void {
  memoryToken = token;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore
  }
  safeWriteWindowName(token);
}

export function clearFallbackToken(): void {
  memoryToken = null;
  for (const k of Object.keys(memoryProviderKeys)) delete memoryProviderKeys[k];
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
  safeWriteWindowName(null);
}

export function getSessionHeaderKey(provider: string): string | null {
  if (memoryProviderKeys[provider]) return memoryProviderKeys[provider];
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(`${LOCAL_KEYS_PREFIX}${provider}`);
  } catch {
    return null;
  }
}

export function setSessionHeaderKey(provider: string, value: string | null): void {
  const cleaned = value?.trim() || null;
  if (cleaned) memoryProviderKeys[provider] = cleaned;
  else delete memoryProviderKeys[provider];
  if (typeof window === 'undefined') return;
  try {
    if (cleaned) {
      window.sessionStorage.setItem(`${LOCAL_KEYS_PREFIX}${provider}`, cleaned);
    } else {
      window.sessionStorage.removeItem(`${LOCAL_KEYS_PREFIX}${provider}`);
    }
  } catch {
    // ignore
  }
}

/**
 * Ensures same-origin `/api/` requests always send credentials, and ONLY when
 * an embedded preview iframe strips HttpOnly cookies, transparently includes
 * the verified Bearer token & optional session API-key headers.
 */
export function installAuthFetchPatch(): void {
  if (typeof window === 'undefined' || fetchPatched) return;
  fetchPatched = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const isSameOriginApi =
      urlStr.startsWith('/api/') || urlStr.startsWith(`${window.location.origin}/api/`);

    if (!isSameOriginApi) {
      return nativeFetch(input, init);
    }

    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    if (init?.headers) {
      new Headers(init.headers).forEach((v, k) => headers.set(k, v));
    }

    const token = getFallbackToken();
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`);
    }

    for (const p of ['groq', 'gemini', 'openai', 'anthropic', 'openrouter']) {
      const k = getSessionHeaderKey(p);
      if (k && !headers.has(`x-bs-key-${p}`)) {
        headers.set(`x-bs-key-${p}`, k);
      }
    }
    const ollamaUrl = getSessionHeaderKey('ollama-url');
    if (ollamaUrl && !headers.has('x-bs-ollama-url')) {
      headers.set('x-bs-ollama-url', ollamaUrl);
    }
    const ollamaModel = getSessionHeaderKey('ollama-model');
    if (ollamaModel && !headers.has('x-bs-ollama-model')) {
      headers.set('x-bs-ollama-model', ollamaModel);
    }

    return nativeFetch(input, {
      ...init,
      credentials: 'same-origin',
      headers,
    });
  };
}

/**
 * Completes login/signup cleanly in normal browsers (pure HttpOnly cookie)
 * AND strict embedded preview iframes (cookies + sessionStorage blocked).
 */
export async function completeClientLogin(
  token: string | undefined,
  spaNavigate?: (href: string) => void,
  destination = '/dashboard'
): Promise<void> {
  // 1. Check whether the browser accepted the HttpOnly cookie natively
  try {
    const checkRes = await fetch('/api/auth/me', {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (checkRes.ok) {
      clearFallbackToken();
      window.location.assign(destination);
      return;
    }
  } catch {
    // fall through to iframe-safe fallback
  }

  // 2. Embedded iframe dropped the cookie -> activate 4-layer fallback token
  if (token) {
    setFallbackToken(token);
    installAuthFetchPatch();
    const target = `${destination}#bs_auth=${encodeURIComponent(token)}`;
    if (spaNavigate) {
      // Keep memoryToken alive via client-side App Router transition
      spaNavigate(target);
      // Hard fallback in case RSC navigation stalls
      window.setTimeout(() => {
        if (!window.location.pathname.startsWith(destination)) {
          window.location.assign(target);
        }
      }, 1500);
      return;
    }
    window.location.assign(target);
    return;
  }

  window.location.assign(destination);
}
