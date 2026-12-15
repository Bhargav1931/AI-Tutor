'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, ShieldAlert, Terminal } from 'lucide-react';
import type { EngineStatus, SafeUser } from '@/types';
import {
  clearFallbackToken,
  extractTokenFromHash,
  getFallbackToken,
  installAuthFetchPatch,
} from '@/lib/auth-client';
import { UserProvider } from '@/components/UserContext';
import { DevShell } from './DevShell';

export function DevAuthGate({
  initialEngine,
  initialStudent,
  children,
}: {
  initialEngine: EngineStatus;
  initialStudent?: SafeUser | null;
  children: React.ReactNode;
}) {
  if (typeof window !== 'undefined') {
    extractTokenFromHash();
    installAuthFetchPatch();
  }

  const [user, setUser] = useState<SafeUser | null>(initialStudent ?? null);
  const [engine, setEngine] = useState<EngineStatus>(initialEngine);
  const [state, setState] = useState<'checking' | 'authed' | 'forbidden'>(
    initialStudent ? 'forbidden' : 'checking'
  );

  const verify = useCallback(async () => {
    const token = getFallbackToken();
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers,
      });
      if (!res.ok) {
        clearFallbackToken();
        window.location.replace('/dev/login');
        return;
      }
      const data = (await res.json()) as { user?: SafeUser; engine?: EngineStatus };
      if (!data.user) {
        window.location.replace('/dev/login');
        return;
      }
      if (data.engine) setEngine(data.engine);
      if (data.user.role !== 'developer') {
        setUser(data.user);
        setState('forbidden');
        return;
      }
      setUser(data.user);
      setState('authed');
    } catch {
      window.location.replace('/dev/login');
    }
  }, []);

  useEffect(() => {
    if (initialStudent) return;
    void verify();
  }, [initialStudent, verify]);

  if (state === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          <span>Verifying developer session…</span>
        </div>
      </div>
    );
  }

  if (state === 'forbidden' || !user || user.role !== 'developer') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center shadow-2xl">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-lg font-semibold text-white">Developer Access Required</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            You are signed in as a <strong className="text-slate-200">student</strong> (
            <span className="font-mono">{user?.email ?? 'student'}</span>). The Developer Console
            is separated from the student learning workspace and requires a{' '}
            <span className="font-mono text-emerald-400">developer</span> role.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/dashboard"
              className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition hover:bg-slate-200"
            >
              Open Student Portal
            </Link>
            <Link
              href="/dev/login"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-slate-700"
            >
              <Terminal className="h-3.5 w-3.5" /> Switch to Developer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <UserProvider initialUser={user} initialEngine={engine} cookieFallbackActive={Boolean(getFallbackToken())}>
      <DevShell user={user}>{children}</DevShell>
    </UserProvider>
  );
}
