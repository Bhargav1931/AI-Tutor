'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookCheck,
  BookOpen,
  Database,
  Film,
  Flame,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Mic,
  Presentation,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AnswerMode, SubjectSlug, TextbookChapter } from '@/types';
import { useUser } from './UserContext';
import { ANSWER_MODES, formatStandard, getTierForStandard } from '@/lib/standards';
import { getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';
import { getStarterPromptsForStandard } from '@/data/textbooks';
import { cn, formatRelativeTime } from '@/lib/utils';
import { ModeIcon, SubjectIcon } from './SubjectIcon';

interface DashboardClientProps {
  chapters: Array<
    Pick<TextbookChapter, 'id' | 'standard' | 'subjectSlug' | 'chapterNumber' | 'title' | 'summary' | 'pageRange' | 'estimatedMinutes' | 'source' | 'sourceKind'> & {
      chunkCount: number;
    }
  >;
  recentChats: Array<{
    id: string;
    title: string;
    standard: number;
    subjectSlug: SubjectSlug | 'all';
    messageCount: number;
    updatedAt: string;
  }>;
  savedNoteCount: number;
  needsHydration?: boolean;
}

export function DashboardClient({
  chapters: initialChapters,
  recentChats: initialRecentChats,
  savedNoteCount: initialSavedNoteCount,
  needsHydration = false,
}: DashboardClientProps) {
  const { user, engine } = useUser();
  const router = useRouter();
  const [chapters, setChapters] = useState(initialChapters);
  const [recentChats, setRecentChats] = useState(initialRecentChats);
  const [savedNoteCount, setSavedNoteCount] = useState(initialSavedNoteCount);
  const [hydrating, setHydrating] = useState(needsHydration);
  const [hydrateError, setHydrateError] = useState<string | null>(null);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [quickMode, setQuickMode] = useState<AnswerMode>(user.preferredMode || 'explain');

  const hydrateDashboard = useCallback(async () => {
    setHydrating(true);
    setHydrateError(null);
    try {
      const [tbRes, chRes, ntRes] = await Promise.all([
        fetch('/api/textbooks', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/chat/conversations', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/notes', { cache: 'no-store', credentials: 'same-origin' }),
      ]);
      if (!tbRes.ok || !chRes.ok || !ntRes.ok) {
        throw new Error('Could not fetch all student records from the backend.');
      }
      const [tb, ch, nt] = await Promise.all([tbRes.json(), chRes.json(), ntRes.json()]);
      if (tb?.chapters) setChapters(tb.chapters);
      if (ch?.conversations) setRecentChats(ch.conversations.slice(0, 6));
      if (nt?.notes) setSavedNoteCount(nt.notes.length);
    } catch (err) {
      setHydrateError(err instanceof Error ? err.message : 'Failed to load student data.');
    } finally {
      setHydrating(false);
    }
  }, []);

  useEffect(() => {
    if (!needsHydration) return;
    hydrateDashboard();
  }, [needsHydration, hydrateDashboard]);

  if (hydrating) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Loading your study desk…
      </div>
    );
  }

  const tier = getTierForStandard(user.standard);
  const myChapters = chapters.filter((c) => c.standard === user.standard);
  const completedInMyStd = myChapters.filter((c) =>
    user.completedChapterIds.includes(c.id)
  ).length;
  const quizAccuracy =
    user.quizTotalSum > 0 ? Math.round((user.quizScoreSum / user.quizTotalSum) * 100) : null;

  const subjectSlugs = Array.from(
    new Set([...getSubjectsForStandard(user.standard), ...myChapters.map((c) => c.subjectSlug)])
  );

  const starters = getStarterPromptsForStandard(user.standard).slice(0, 3);
  const firstName = user.name.split(' ')[0] || 'Student';

  function launchTutor(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quickPrompt.trim()) params.set('prompt', quickPrompt.trim());
    params.set('mode', quickMode);
    router.push(`/tutor?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {hydrateError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {hydrateError}
          </span>
          <button
            type="button"
            onClick={hydrateDashboard}
            className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1 font-semibold text-white hover:bg-red-800"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}

      {/* Greeting + Quick Ask */}
      <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-forest">
              {formatStandard(user.standard)} · {tier.name} · {user.board}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Ready to study, {firstName}?
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Ask any question from your {formatStandard(user.standard)} textbooks — or open a subject shelf below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/board"
              className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-forest-tint px-3.5 py-2 text-xs font-semibold text-forest transition hover:bg-forest hover:text-white"
            >
              <Presentation className="h-3.5 w-3.5" />
              AI Board
            </Link>
            <Link
              href="/records"
              title={`Student database backend: ${engine.storageLabel}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100/70"
            >
              <Database className="h-3.5 w-3.5 text-emerald-700" />
              My Records
            </Link>
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-forest-border hover:bg-forest-tint hover:text-forest"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload / Import URL
            </Link>
          </div>
        </div>

        <form onSubmit={launchTutor} className="mt-5 space-y-2.5">
          <div className="flex flex-col gap-2 rounded-2xl border border-paper-strong bg-paper p-2 sm:flex-row sm:items-center focus-within:border-forest focus-within:bg-white focus-within:ring-2 focus-within:ring-forest/15">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder={`Ask a ${formatStandard(user.standard)} question… e.g. “${starters[0]?.question ?? 'Explain photosynthesis'}”`}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
            <div className="flex items-center justify-between gap-1.5 px-1 sm:justify-end">
              <Link
                href="/tutor"
                title="Open tutor with image, video & voice inputs"
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-muted hover:bg-paper-linen hover:text-forest"
              >
                <ImagePlus className="h-4 w-4" />
                <Film className="h-4 w-4" />
                <Mic className="h-4 w-4" />
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
              >
                Ask Tutor <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-ink-muted">Style:</span>
            {ANSWER_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setQuickMode(m.id)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition',
                  quickMode === m.id
                    ? 'border-forest bg-forest-tint text-forest'
                    : 'border-paper-border bg-white text-ink-muted hover:text-ink'
                )}
              >
                <ModeIcon mode={m.id} className="h-3 w-3" />
                {m.shortLabel}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* 4 Clean Progress Metrics */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-medium">Chapters Read</span>
            <BookCheck className="h-4 w-4 text-forest" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {completedInMyStd}
            <span className="ml-1 font-sans text-sm font-normal text-ink-muted">
              / {myChapters.length}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-medium">Questions Asked</span>
            <MessageSquareText className="h-4 w-4 text-[#234B8A]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">{user.questionsAsked}</p>
        </div>

        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-medium">Quiz Accuracy</span>
            <Award className="h-4 w-4 text-ochre" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {quizAccuracy !== null ? `${quizAccuracy}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-medium">Study Streak</span>
            <Flame className="h-4 w-4 text-[#9B4528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {user.streakDays}{' '}
            <span className="font-sans text-sm font-normal text-ink-muted">
              {user.streakDays === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>
      </section>

      {/* Subject-Wise Material Grid */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Your {formatStandard(user.standard)} Subjects
            </h2>
            <p className="text-xs text-ink-muted">
              Open a subject to read chapters, review formulas, or ask questions scoped to that book.
            </p>
          </div>
          <Link href="/subjects" className="text-xs font-semibold text-forest hover:underline">
            Browse all classes →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {subjectSlugs.map((slug) => {
            const meta = getSubjectMeta(slug);
            const subChapters = myChapters.filter((c) => c.subjectSlug === slug);
            const done = subChapters.filter((c) =>
              user.completedChapterIds.includes(c.id)
            ).length;
            const chunks = subChapters.reduce((sum, c) => sum + c.chunkCount, 0);
            const pct = subChapters.length > 0 ? Math.round((done / subChapters.length) * 100) : 0;

            return (
              <Link
                key={slug}
                href={`/subjects/${slug}?standard=${user.standard}`}
                className="group flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-soft transition hover:border-forest-border hover:shadow-card"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex h-10 w-10 items-center justify-center rounded-xl border',
                        meta.badgeClass
                      )}
                    >
                      <SubjectIcon slug={slug} className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {subChapters.length} {subChapters.length === 1 ? 'ch.' : 'chs.'}
                    </span>
                  </div>
                  <h3 className="mt-3.5 font-serif text-lg font-semibold text-ink group-hover:text-forest">
                    {meta.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                    {subChapters.length > 0
                      ? subChapters.map((c) => c.title).join(' · ')
                      : meta.description}
                  </p>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-linen">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: meta.accent }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span>{done}/{subChapters.length} read</span>
                    <span>{chunks} indexed chunks</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Two-column Bottom: Featured Chapters + Recent Chats */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-ink">Jump Into a Chapter</h2>
          <div className="space-y-2.5">
            {myChapters.slice(0, 4).map((ch) => {
              const meta = getSubjectMeta(ch.subjectSlug);
              const isDone = user.completedChapterIds.includes(ch.id);
              return (
                <Link
                  key={ch.id}
                  href={`/subjects/${ch.subjectSlug}/${ch.id}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-soft transition hover:border-forest-border"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', meta.badgeClass)}>
                        {meta.shortName}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        Ch. {ch.chapterNumber} · {ch.pageRange} · {ch.estimatedMinutes} min
                      </span>
                      {isDone && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Read
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-sm font-semibold text-ink">{ch.title}</h3>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary">{ch.summary}</p>
                  </div>
                  <BookOpen className="h-4 w-4 shrink-0 text-ink-muted" />
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">Recent Tutor Chats</h2>
            <Link href="/notes" className="text-xs font-semibold text-forest hover:underline">
              {savedNoteCount} saved notes
            </Link>
          </div>
          <div className="rounded-2xl border border-paper-border bg-white p-3 shadow-soft">
            {recentChats.length === 0 ? (
              <div className="space-y-2.5 p-3">
                <p className="text-xs text-ink-muted">
                  No chats yet — try one of these {formatStandard(user.standard)} starters:
                </p>
                {starters.map((st, idx) => (
                  <Link
                    key={idx}
                    href={`/tutor?prompt=${encodeURIComponent(st.question)}&mode=${st.mode}&subject=${st.subjectSlug}`}
                    className="block rounded-xl border border-paper-border bg-paper p-3 text-xs transition hover:border-forest-border hover:bg-forest-tint/40"
                  >
                    <p className="font-semibold text-ink">{st.label}</p>
                    <p className="mt-0.5 text-ink-secondary">“{st.question}”</p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-paper-border">
                {recentChats.slice(0, 5).map((chat) => (
                  <Link
                    key={chat.id}
                    href={`/tutor?chat=${chat.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{chat.title}</p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        Cl.{chat.standard} · {chat.messageCount} msgs · {formatRelativeTime(chat.updatedAt)}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
