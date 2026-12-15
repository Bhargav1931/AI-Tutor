'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Flame,
  FolderUp,
  Loader2,
  MessageSquareText,
  RefreshCw,
} from 'lucide-react';
import type { SafeUser, SubjectSlug } from '@/types';
import { formatStandard } from '@/lib/standards';
import { getSubjectMeta } from '@/lib/subjects';
import { formatRelativeTime } from '@/lib/utils';

interface OverviewPayload {
  student: SafeUser;
  summary: {
    totalChapters: number;
    completedCount: number;
    uploadedCount: number;
    conversationCount: number;
    noteCount: number;
  };
  subjectProgress: Array<{
    slug: SubjectSlug;
    name: string;
    shortName: string;
    accent: string;
    total: number;
    completed: number;
    percent: number;
  }>;
  completedChapters: Array<{
    id: string;
    title: string;
    standard: number;
    subjectSlug: SubjectSlug;
    pageRange: string;
  }>;
  uploadedChapters: Array<{
    id: string;
    title: string;
    bookTitle: string;
    subjectSlug: SubjectSlug;
    standard: number;
    pageRange: string;
    chunkCount: number;
    createdAt: string;
  }>;
  conversations: Array<{
    id: string;
    title: string;
    standard: number;
    subjectSlug: SubjectSlug | 'all';
    chapterTitle?: string;
    messageCount: number;
    updatedAt: string;
  }>;
  notes: Array<{
    id: string;
    title: string;
    subjectSlug: SubjectSlug | 'all';
    standard: number;
    mode: string;
    flashcardCount: number;
    createdAt: string;
  }>;
}

export function RecordsClient() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/student/overview', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('Could not load your progress.');
      setData((await res.json()) as OverviewPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-forest" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-medium text-red-800">{error || 'Unable to load progress.'}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  const { student, subjectProgress, completedChapters, uploadedChapters, conversations, notes } =
    data;
  const accuracy =
    student.quizTotalSum > 0
      ? Math.round((student.quizScoreSum / student.quizTotalSum) * 100)
      : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">My Progress</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {student.name} · {formatStandard(student.standard)} · {student.board}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-paper-border bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-soft transition hover:border-forest-border hover:text-forest disabled:opacity-50"
        >
          <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          Refresh
        </button>
      </header>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {completedChapters.length}
          </p>
          <p className="text-xs text-ink-muted">Chapters finished</p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <MessageSquareText className="h-4 w-4 text-forest" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {student.questionsAsked}
          </p>
          <p className="text-xs text-ink-muted">Questions asked</p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <Award className="h-4 w-4 text-ochre" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {accuracy !== null ? `${accuracy}%` : '—'}
          </p>
          <p className="text-xs text-ink-muted">
            {student.quizzesTaken} {student.quizzesTaken === 1 ? 'quiz' : 'quizzes'} taken
          </p>
        </div>
        <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
          <Flame className="h-4 w-4 text-amber-600" />
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {student.streakDays} {student.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-ink-muted">Study streak</p>
        </div>
      </div>

      {/* Subject Progress */}
      <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            {formatStandard(student.standard)} Subjects
          </h2>
          <Link href="/subjects" className="text-xs font-semibold text-forest hover:underline">
            Browse all
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjectProgress.map((sp) => (
            <Link
              key={sp.slug}
              href={`/subjects/${sp.slug}`}
              className="rounded-xl border border-paper-border bg-paper/60 p-3.5 transition hover:border-forest-border hover:bg-white"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-ink">
                <span>{sp.name}</span>
                <span className="text-ink-muted">
                  {sp.completed}/{sp.total}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-muted">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${sp.percent}%`, backgroundColor: sp.accent }}
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recent Tutor Chats */}
        <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
              <MessageSquareText className="h-4 w-4 text-forest" /> Recent Chats
            </h2>
            <Link href="/tutor" className="text-xs font-semibold text-forest hover:underline">
              Open tutor
            </Link>
          </div>
          {conversations.length === 0 ? (
            <p className="mt-4 text-xs text-ink-muted">
              No tutor chats yet. Ask a question from your textbooks to get started.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-paper-border">
              {conversations.slice(0, 6).map((c) => (
                <li key={c.id} className="py-2.5">
                  <Link
                    href={`/tutor?chat=${encodeURIComponent(c.id)}`}
                    className="flex items-center justify-between gap-2 text-sm hover:text-forest"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{c.title}</span>
                    <span className="shrink-0 text-[11px] text-ink-muted">
                      {formatRelativeTime(c.updatedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Saved Notes */}
        <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
              <Bookmark className="h-4 w-4 text-ochre" /> Saved Notes
            </h2>
            <Link href="/notes" className="text-xs font-semibold text-forest hover:underline">
              View all
            </Link>
          </div>
          {notes.length === 0 ? (
            <p className="mt-4 text-xs text-ink-muted">
              No saved notes yet. Bookmark any helpful answer to revise later.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-paper-border">
              {notes.slice(0, 6).map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <Link
                    href="/notes"
                    className="min-w-0 flex-1 truncate font-medium text-ink hover:text-forest"
                  >
                    {n.title}
                  </Link>
                  <span className="shrink-0 text-[11px] text-ink-muted">
                    Class {n.standard} · {formatRelativeTime(n.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Uploaded Chapters */}
      <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
            <FolderUp className="h-4 w-4 text-forest" /> My Uploaded Chapters
          </h2>
          <Link href="/library" className="text-xs font-semibold text-forest hover:underline">
            Manage textbooks
          </Link>
        </div>
        {uploadedChapters.length === 0 ? (
          <p className="mt-4 text-xs text-ink-muted">
            You have not added any personal textbook chapters yet. Upload a PDF, text file, or link
            from the Textbooks page.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-paper-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Chapter</th>
                  <th className="py-2 pr-3 font-semibold">Subject</th>
                  <th className="py-2 pr-3 font-semibold">Class</th>
                  <th className="py-2 pr-3 font-semibold">Passages</th>
                  <th className="py-2 font-semibold">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border">
                {uploadedChapters.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-medium text-ink">
                      <Link
                        href={`/subjects/${c.subjectSlug}/${c.id}`}
                        className="inline-flex items-center gap-1 hover:text-forest hover:underline"
                      >
                        {c.title} <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-ink-secondary">
                      {getSubjectMeta(c.subjectSlug).shortName}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-secondary">Class {c.standard}</td>
                    <td className="py-2.5 pr-3 text-ink-secondary">{c.chunkCount}</td>
                    <td className="py-2.5 text-ink-muted">{formatRelativeTime(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Completed Chapters */}
      {completedChapters.length > 0 && (
        <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
          <h2 className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
            <BookOpen className="h-4 w-4 text-emerald-600" /> Completed Chapters
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {completedChapters.map((ch) => (
              <Link
                key={ch.id}
                href={`/subjects/${ch.subjectSlug}/${ch.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-emerald-900 transition hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {ch.title}
                <span className="text-emerald-700/80">· Cl.{ch.standard}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
