'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Terminal } from 'lucide-react';
import { completeClientLogin } from '@/lib/auth-client';

export function DevLoginClient() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(targetEmail: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/dev/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; token?: string };
      if (!res.ok) {
        setError(data.error || 'Could not sign in.');
        setLoading(false);
        return;
      }
      await completeClientLogin(data.token, (href) => router.replace(href), '/dev');
    } catch {
      setError('Network error while signing in.');
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submit(email, password);
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-950 px-4 py-8 text-slate-100">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Bookspark
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
        >
          Student Sign In →
        </Link>
      </div>

      <div className="mx-auto my-10 w-full max-w-md space-y-6">
        <div className="text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Terminal className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
            Developer Console
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Manage the NCERT Class 1–12 vector database, RAG retrieval, AI models, and accounts.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="dev-email" className="block text-xs font-semibold text-slate-200">
              Developer email
            </label>
            <input
              id="dev-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dev@bookspark.edu"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="dev-password" className="block text-xs font-semibold text-slate-200">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="dev-password"
                type={showPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Lock className="h-4 w-4" /> Sign in to Console <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-200">Local developer account</p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                dev@bookspark.edu · dev12345
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setEmail('dev@bookspark.edu');
                setPassword('dev12345');
                void submit('dev@bookspark.edu', 'dev12345');
              }}
              className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              Use demo dev
            </button>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
            Student accounts are blocked from <code className="font-mono">/dev</code> and{' '}
            <code className="font-mono">/api/dev/*</code>. In production, set{' '}
            <code className="font-mono">DEVELOPER_EMAILS</code> and override{' '}
            <code className="font-mono">DEVELOPER_DEFAULT_PASSWORD</code>.
          </p>
        </div>
      </div>

      <p className="text-center font-mono text-[11px] text-slate-600">
        Bookspark Engineering Portal · Isolated from end-user student UI
      </p>
    </div>
  );
}
