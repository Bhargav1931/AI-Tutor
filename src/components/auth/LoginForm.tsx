'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, Loader2, Sparkles } from 'lucide-react';
import {
  clearFallbackToken,
  getFallbackToken,
  installAuthFetchPatch,
  setFallbackToken,
} from '@/lib/auth-client';

const DEMO_ACCOUNTS = [
  { name: 'Kabir Sharma', email: 'kabir@bookspark.edu', label: 'Class 4', hint: 'Primary · Story mode' },
  { name: 'Aarav Verma', email: 'aarav@bookspark.edu', label: 'Class 8', hint: 'Middle · Balanced' },
  { name: 'Ananya Reddy', email: 'ananya@bookspark.edu', label: 'Class 10', hint: 'High · Board prep' },
];

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If already signed in via embedded-iframe session fallback, go straight to dashboard
  useEffect(() => {
    const token = getFallbackToken();
    if (!token) return;
    fetch('/api/auth/me', {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.ok) window.location.replace('/dashboard');
        else clearFallbackToken();
      })
      .catch(() => undefined);
  }, []);

  async function finalizeSessionAndRedirect(token?: string) {
    // 1. Check whether the browser kept the HttpOnly session cookie natively
    try {
      const checkRes = await fetch('/api/auth/me', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (checkRes.ok) {
        clearFallbackToken();
        window.location.assign('/dashboard');
        return;
      }
    } catch {
      // fall through
    }

    // 2. If running in a strict cross-site preview iframe that blocks 3P cookies,
    // use the verified sessionStorage Bearer fallback for this tab only.
    if (token) {
      setFallbackToken(token);
      installAuthFetchPatch();
      try {
        const verifyRes = await fetch('/api/auth/me', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (verifyRes.ok) {
          window.location.assign('/dashboard');
          return;
        }
      } catch {
        // fall through
      }
    }

    window.location.assign('/dashboard');
  }

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = (await res.json()) as { error?: string; token?: string };
      if (!res.ok) {
        setError(data.error || 'Could not sign in.');
        setLoading(false);
        return;
      }
      await finalizeSessionAndRedirect(data.token);
    } catch {
      setError('Network error while signing in. Please try again.');
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCredentials(email, password);
  }

  return (
    <div className="w-full max-w-md space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Welcome back</h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Sign in to open your subject-wise textbooks and AI tutor.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-paper-border bg-white p-6 shadow-card">
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-ink">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@school.edu"
            className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-semibold text-ink">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-paper-strong bg-paper py-2.5 pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Log in <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {/* Instant Demo Student Switcher */}
      <div className="rounded-2xl border border-paper-border bg-paper-linen/70 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-forest">
          <Sparkles className="h-3.5 w-3.5 text-ochre" />
          Quick demo login (compare standards instantly)
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={loading}
              onClick={() => {
                setEmail(acc.email);
                setPassword('study123');
                submitCredentials(acc.email, 'study123');
              }}
              className="rounded-xl border border-paper-border bg-white p-2.5 text-left transition hover:border-forest-border hover:bg-forest-tint/40 disabled:opacity-50"
            >
              <span className="inline-block rounded bg-forest-tint px-1.5 py-0.5 text-[10px] font-bold text-forest">
                {acc.label}
              </span>
              <p className="mt-1 truncate text-xs font-semibold text-ink">{acc.name.split(' ')[0]}</p>
              <p className="truncate text-[10px] text-ink-muted">{acc.hint}</p>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-ink-muted">
          Demo password: <code className="font-mono text-ink-secondary">study123</code>
        </p>
      </div>

      <p className="text-center text-sm text-ink-secondary">
        New to Bookspark?{' '}
        <Link href="/signup" className="font-semibold text-forest hover:underline">
          Create a student account
        </Link>
      </p>
    </div>
  );
}
