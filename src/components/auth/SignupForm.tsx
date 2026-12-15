'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ExternalLink, Eye, EyeOff, Loader2 } from 'lucide-react';
import type { AnswerMode, BoardType } from '@/types';
import { ALL_STANDARDS, ANSWER_MODES, BOARD_OPTIONS, getTierForStandard } from '@/lib/standards';
import {
  clearFallbackToken,
  completeClientLogin,
  getFallbackToken,
  installAuthFetchPatch,
} from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [standard, setStandard] = useState<number>(8);
  const [board, setBoard] = useState<BoardType>('CBSE / NCERT');
  const [preferredMode, setPreferredMode] = useState<AnswerMode>('explain');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tier = getTierForStandard(standard);

  useEffect(() => {
    installAuthFetchPatch();
    const token = getFallbackToken();
    if (!token) return;
    fetch('/api/auth/me', {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.ok) router.replace(`/dashboard#bs_auth=${encodeURIComponent(token)}`);
        else clearFallbackToken();
      })
      .catch(() => undefined);
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, standard, board, preferredMode }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; token?: string };
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
        setLoading(false);
        return;
      }

      await completeClientLogin(data.token, (href) => router.replace(href));
    } catch {
      setError('Network error while signing up. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-lg space-y-5">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
          Create your student account
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Pick your standard so Bookspark loads the right textbooks and tailors every explanation.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-paper-border bg-white p-6 shadow-card"
      >
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="su-name" className="block text-xs font-semibold text-ink">
              Full name
            </label>
            <input
              id="su-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Diya Patel"
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </div>
          <div>
            <label htmlFor="su-email" className="block text-xs font-semibold text-ink">
              Email address
            </label>
            <input
              id="su-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="diya@school.edu"
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </div>
        </div>

        <div>
          <label htmlFor="su-password" className="block text-xs font-semibold text-ink">
            Password <span className="font-normal text-ink-muted">(min. 6 characters)</span>
          </label>
          <div className="relative mt-1.5">
            <input
              id="su-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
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

        {/* Standard / Class Grid */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-ink">Your Standard / Class</label>
            <span className="rounded-full bg-forest-tint px-2 py-0.5 text-[11px] font-semibold text-forest">
              {tier.stage} · {tier.name}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {ALL_STANDARDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStandard(s)}
                className={cn(
                  'rounded-xl border py-2 text-xs font-semibold transition',
                  standard === s
                    ? 'border-forest bg-forest text-white shadow-soft'
                    : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border hover:bg-forest-tint/40'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Board & Preferred Style */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="su-board" className="block text-xs font-semibold text-ink">
              Curriculum / Board
            </label>
            <select
              id="su-board"
              value={board}
              onChange={(e) => setBoard(e.target.value as BoardType)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {BOARD_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="su-mode" className="block text-xs font-semibold text-ink">
              Favorite explanation style
            </label>
            <select
              id="su-mode"
              value={preferredMode}
              onChange={(e) => setPreferredMode(e.target.value as AnswerMode)}
              className="mt-1.5 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {ANSWER_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              Start learning <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-ink-secondary">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-forest hover:underline">
          Log in
        </Link>
      </p>
      <p className="text-center text-[11px] text-ink-muted">
        Using an embedded preview?{' '}
        <a
          href="/signup"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-ink-secondary hover:text-forest hover:underline"
        >
          Open Bookspark in a new tab <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </p>
    </div>
  );
}
