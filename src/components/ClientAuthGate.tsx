'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import type { EngineStatus, SafeUser } from '@/types';
import {
  clearFallbackToken,
  extractTokenFromHash,
  getFallbackToken,
  installAuthFetchPatch,
} from '@/lib/auth-client';
import { UserProvider } from './UserContext';
import { AppShell } from './AppShell';

export function ClientAuthGate({
  initialEngine,
  children,
}: {
  initialEngine: EngineStatus;
  children: React.ReactNode;
}) {
  if (typeof window !== 'undefined') {
    extractTokenFromHash();
    installAuthFetchPatch();
  }

  const [user, setUser] = useState<SafeUser | null>(null);
  const [engine, setEngine] = useState<EngineStatus>(initialEngine);
  const [status, setStatus] = useState<'checking' | 'authed' | 'redirecting' | 'error'>('checking');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const verifySession = useCallback(async () => {
    setStatus('checking');
    setErrorDetail(null);
    const token = getFallbackToken();

    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers,
      });

      if (res.status === 401 || !res.ok) {
        clearFallbackToken();
        setStatus('redirecting');
        const reason = token ? '?reason=session' : '';
        window.location.replace(`/login${reason}`);
        return;
      }

      const data = (await res.json()) as { user?: SafeUser; engine?: EngineStatus };
      if (!data.user) {
        clearFallbackToken();
        setStatus('redirecting');
        window.location.replace('/login?reason=session');
        return;
      }

      setUser(data.user);
      if (data.engine) setEngine(data.engine);
      setStatus('authed');
    } catch {
      setErrorDetail(
        'Could not reach the Bookspark backend to verify your student session. Check your connection or open the app in a new tab.'
      );
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  if (status === 'authed' && user) {
    return (
      <UserProvider initialUser={user} initialEngine={engine} cookieFallbackActive>
        <AppShell>{children}</AppShell>
      </UserProvider>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 text-ink">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-paper-border bg-white p-6 text-center shadow-card">
          <h2 className="font-serif text-xl font-semibold text-ink">Connection interrupted</h2>
          <p className="text-xs leading-relaxed text-ink-secondary">{errorDetail}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={verifySession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
            <a
              href="/login"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-paper px-4 py-2 text-xs font-semibold text-ink hover:bg-paper-linen"
            >
              Open in new tab <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper px-4 text-center text-ink">
      <Loader2 className="h-6 w-6 animate-spin text-forest" />
      <p className="text-sm font-medium text-ink-secondary">
        {status === 'redirecting' ? 'Taking you to sign in…' : 'Opening your Bookspark workspace…'}
      </p>
    </div>
  );
}
