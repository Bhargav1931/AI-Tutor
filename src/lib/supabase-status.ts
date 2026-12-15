export type SupabaseConnectivity = 'unknown' | 'live' | 'offline';

let state: SupabaseConnectivity = 'unknown';
let lastFailureAt = 0;
let lastErrorMessage: string | undefined;

const RETRY_COOLDOWN_MS = 5 * 60_000;

export function getSupabaseProjectRef(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return undefined;
  try {
    const host = new URL(raw).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : undefined;
  } catch {
    return undefined;
  }
}

export function getSupabaseConnectivity(): {
  status: SupabaseConnectivity;
  lastError?: string;
  projectRef?: string;
} {
  return { status: state, lastError: lastErrorMessage, projectRef: getSupabaseProjectRef() };
}

export function shouldAttemptSupabase(): boolean {
  if (state !== 'offline') return true;
  return Date.now() - lastFailureAt > RETRY_COOLDOWN_MS;
}

export function markSupabaseLive(): void {
  state = 'live';
  lastErrorMessage = undefined;
}

export function markSupabaseOffline(reason?: string): void {
  state = 'offline';
  lastFailureAt = Date.now();
  lastErrorMessage = reason;
}

export function resetSupabaseCircuit(): void {
  state = 'unknown';
  lastFailureAt = 0;
  lastErrorMessage = undefined;
}
