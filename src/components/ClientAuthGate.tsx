'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { EngineStatus, SafeUser } from '@/types';
import {
  clearFallbackToken,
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
  const [user, setUser] = useState<SafeUser | null>(null);
  const [engine, setEngine] = useState<EngineStatus>(initialEngine);
  const [status, setStatus] = useState<'checking' | 'authed' | 'redirecting'>('checking');

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const token = getFallbackToken();
      if (!token) {
        setStatus('redirecting');
        window.location.replace('/login');
        return;
      }

      installAuthFetchPatch();
      try {
        const res = await fetch('/api/auth/me', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          clearFallbackToken();
          if (!cancelled) {
            setStatus('redirecting');
            window.location.replace('/login');
          }
          return;
        }
        const data = (await res.json()) as { user?: SafeUser; engine?: EngineStatus };
        if (!data.user) {
          clearFallbackToken();
          if (!cancelled) {
            setStatus('redirecting');
            window.location.replace('/login');
          }
          return;
        }
        if (!cancelled) {
          setUser(data.user);
          if (data.engine) setEngine(data.engine);
          setStatus('authed');
        }
      } catch {
        if (!cancelled) {
          setStatus('redirecting');
          window.location.replace('/login');
        }
      }
    }
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === 'authed' && user) {
    return (
      <UserProvider initialUser={user} initialEngine={engine} cookieFallbackActive>
        <AppShell>{children}</AppShell>
      </UserProvider>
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
