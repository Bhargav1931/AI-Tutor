export type SupabaseConnectivity = 'unknown' | 'live' | 'offline';
export type SupabaseErrorKind =
  | 'network-blocked'
  | 'timeout'
  | 'auth'
  | 'schema'
  | 'maintenance'
  | 'http'
  | 'unknown';

let state: SupabaseConnectivity = 'unknown';
let lastFailureAt = 0;
let lastCheckedAt = 0;
let consecutiveFailures = 0;
let lastErrorMessage: string | undefined;
let lastErrorKind: SupabaseErrorKind | undefined;

const BASE_COOLDOWN_MS = 15_000;
const MAX_COOLDOWN_MS = 120_000;

function currentCooldownMs(): number {
  if (consecutiveFailures <= 0) return 0;
  return Math.min(MAX_COOLDOWN_MS, BASE_COOLDOWN_MS * Math.pow(2, consecutiveFailures - 1));
}

export function classifySupabaseError(message?: string, httpStatus?: number): SupabaseErrorKind {
  if (httpStatus === 401 || httpStatus === 403) return 'auth';
  if (httpStatus === 404) return 'schema';
  if (httpStatus === 503 || httpStatus === 502 || httpStatus === 504) return 'maintenance';
  if (httpStatus && httpStatus >= 400) return 'http';
  const m = (message || '').toLowerCase();
  if (m.includes('timeout') || m.includes('timed out') || m.includes('aborted')) return 'timeout';
  if (
    m.includes('econnreset') ||
    m.includes('econnrefused') ||
    m.includes('enotfound') ||
    m.includes('ehostunreach') ||
    m.includes('enetunreach') ||
    m.includes('ssl_error_syscall') ||
    m.includes('socket') ||
    m.includes('und_err_connect') ||
    m.includes('fetch failed') ||
    m.includes('network')
  ) {
    return 'network-blocked';
  }
  return 'unknown';
}

export function getSupabaseProjectRef(): string | undefined {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    if (match) return match[1];
    // Support self-hosted / local Docker PostgREST gateway URLs
    return parsed.hostname;
  } catch {
    return undefined;
  }
}

export function getSupabaseConnectivity(): {
  status: SupabaseConnectivity;
  lastError?: string;
  errorKind?: SupabaseErrorKind;
  projectRef?: string;
  lastCheckedAt?: string;
  nextRetryAt?: string;
} {
  const nextRetry =
    state === 'offline' && lastFailureAt > 0
      ? new Date(lastFailureAt + currentCooldownMs()).toISOString()
      : undefined;
  return {
    status: state,
    lastError: lastErrorMessage,
    errorKind: lastErrorKind,
    projectRef: getSupabaseProjectRef(),
    lastCheckedAt: lastCheckedAt ? new Date(lastCheckedAt).toISOString() : undefined,
    nextRetryAt: nextRetry,
  };
}

export function shouldAttemptSupabase(): boolean {
  if (state !== 'offline') return true;
  return Date.now() - lastFailureAt > currentCooldownMs();
}

export function markSupabaseLive(): void {
  state = 'live';
  consecutiveFailures = 0;
  lastFailureAt = 0;
  lastCheckedAt = Date.now();
  lastErrorMessage = undefined;
  lastErrorKind = undefined;
}

export function markSupabaseOffline(reason?: string, kind?: SupabaseErrorKind): void {
  state = 'offline';
  consecutiveFailures = Math.min(consecutiveFailures + 1, 6);
  const now = Date.now();
  lastFailureAt = now;
  lastCheckedAt = now;
  lastErrorMessage = reason;
  lastErrorKind = kind ?? classifySupabaseError(reason);
}

export function resetSupabaseCircuit(): void {
  state = 'unknown';
  consecutiveFailures = 0;
  lastFailureAt = 0;
  lastErrorMessage = undefined;
  lastErrorKind = undefined;
}
