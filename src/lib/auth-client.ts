'use client';

const TOKEN_KEY = 'bookspark_fallback_token';
const LOCAL_KEYS_PREFIX = 'bookspark_local_key_';

let fetchPatched = false;

export function getFallbackToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setFallbackToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearFallbackToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getSessionHeaderKey(provider: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(`${LOCAL_KEYS_PREFIX}${provider}`);
  } catch {
    return null;
  }
}

export function setSessionHeaderKey(provider: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value && value.trim()) {
      window.sessionStorage.setItem(`${LOCAL_KEYS_PREFIX}${provider}`, value.trim());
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
 * the verified sessionStorage Bearer token & optional session API-key headers.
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

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    const token = getFallbackToken();
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`);
    }

    for (const p of ['gemini', 'openai', 'anthropic', 'openrouter']) {
      const k = getSessionHeaderKey(p);
      if (k && !headers.has(`x-bs-key-${p}`)) {
        headers.set(`x-bs-key-${p}`, k);
      }
    }

    return nativeFetch(input, {
      ...init,
      credentials: 'same-origin',
      headers,
    });
  };
}
