'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Loader2,
  MessageSquareText,
  Save,
  Terminal,
} from 'lucide-react';
import type { AnswerMode, BoardType } from '@/types';
import { useUser } from './UserContext';
import { ALL_STANDARDS, ANSWER_MODES, BOARD_OPTIONS, formatStandard } from '@/lib/standards';
import { setFallbackToken } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function ProfileClient() {
  const router = useRouter();
  const { user, setUser, cookieFallbackActive } = useUser();
  const [name, setName] = useState(user.name);
  const [standard, setStandard] = useState(user.standard);
  const [board, setBoard] = useState<BoardType>(user.board);
  const [preferredMode, setPreferredMode] = useState<AnswerMode>(user.preferredMode);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const accuracy =
    user.quizTotalSum > 0 ? Math.round((user.quizScoreSum / user.quizTotalSum) * 100) : null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, standard, board, preferredMode }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        if (cookieFallbackActive && data.token) {
          setFallbackToken(data.token);
        }
        setSavedMsg(`Saved! Your workspace is now set to ${formatStandard(data.user.standard)}.`);
        router.refresh();
      } else {
        setErrorMsg(data.error || 'Could not save your settings.');
      }
    } catch {
      setErrorMsg('Network error while saving your profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Profile &amp; Preferences
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Choose your class, education board, and default explanation style.
          </p>
        </div>
        <Link
          href="/records"
          className="inline-flex items-center gap-1.5 rounded-xl border border-paper-border bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-soft transition hover:border-forest-border hover:text-forest"
        >
          View my progress <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Study Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <BookOpen className="h-4 w-4 text-forest" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {user.completedChapterIds.length}
          </p>
          <p className="text-xs text-ink-muted">Chapters finished</p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <MessageSquareText className="h-4 w-4 text-ochre" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">{user.questionsAsked}</p>
          <p className="text-xs text-ink-muted">Questions asked</p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <Award className="h-4 w-4 text-emerald-700" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {accuracy !== null ? `${accuracy}%` : '—'}
          </p>
          <p className="text-xs text-ink-muted">Quiz accuracy</p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <Flame className="h-4 w-4 text-amber-600" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {user.streakDays} {user.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-ink-muted">Study streak</p>
        </div>
      </div>

      {/* Student Preferences Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-paper-border bg-white p-6 shadow-card"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-ink">
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-paper-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="profile-email" className="block text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user.email}
              className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-paper-border bg-paper-linen px-3.5 py-2.5 text-sm text-ink-muted"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-ink">Current Class / Standard</span>
          <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
            {ALL_STANDARDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStandard(s)}
                className={cn(
                  'rounded-xl border px-2 py-2 text-xs font-semibold transition',
                  standard === s
                    ? 'border-forest bg-forest text-white shadow-soft'
                    : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border hover:bg-white'
                )}
              >
                Class {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-board" className="block text-xs font-semibold text-ink">
              Board / Curriculum
            </label>
            <select
              id="profile-board"
              value={board}
              onChange={(e) => setBoard(e.target.value as BoardType)}
              className="mt-1.5 w-full rounded-xl border border-paper-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {BOARD_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-mode" className="block text-xs font-semibold text-ink">
              Default study mode
            </label>
            <select
              id="profile-mode"
              value={preferredMode}
              onChange={(e) => setPreferredMode(e.target.value as AnswerMode)}
              className="mt-1.5 w-full rounded-xl border border-paper-border bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:bg-white focus:outline-none"
            >
              {ANSWER_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — {m.description}
                </option>
              ))}
            </select>
          </div>
        </div>

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{savedMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-forest-dark disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save preferences
          </button>
        </div>
      </form>

      {user.role === 'developer' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-4 text-slate-100">
          <div className="flex items-start gap-3">
            <Terminal className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-semibold">Developer account active</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Manage AI models &amp; API keys, inspect the NCERT vector database, and debug
                retrieval in the separate Developer Console.
              </p>
            </div>
          </div>
          <Link
            href="/dev"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Open Developer Console <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
