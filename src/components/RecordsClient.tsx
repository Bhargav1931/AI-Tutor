'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FolderUp,
  Globe,
  Loader2,
  MessageSquare,
  RefreshCw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { SafeUser, SubjectSlug } from '@/types';
import { ANSWER_MODES, formatStandard } from '@/lib/standards';
import { getSubjectMeta } from '@/lib/subjects';
import { formatRelativeTime } from '@/lib/utils';

type OverviewData = {
  student: SafeUser;
  backend: {
    storageProvider: 'supabase' | 'supabase-offline' | 'local' | 'vercel-tmp';
    storageLabel: string;
    supabaseConfigured: boolean;
    supabaseLive: boolean;
    supabaseProjectRef?: string;
    supabaseError?: string;
    tables: Array<{ name: string; label: string; count: number }>;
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
    sourceKind: string;
    sourceUrl?: string;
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
    createdAt: string;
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
};

type TabId = 'overview' | 'textbooks' | 'chats' | 'notes';

export function RecordsClient() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('overview');

  const loadOverview = useCallback(async (forceProbe = false) => {
    if (forceProbe) setProbing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/student/overview${forceProbe ? '?probe=1' : ''}`, {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Failed to load student database (HTTP ${res.status})`);
      }
      const json = (await res.json()) as OverviewData;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load student database.');
    } finally {
      setLoading(false);
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  function handleExportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookspark-student-${data.student.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteChapter(id: string) {
    const res = await fetch(`/api/textbooks/${id}`, { method: 'DELETE' });
    if (res.ok) loadOverview(false);
  }

  async function handleDeleteChat(id: string) {
    const res = await fetch(`/api/chat/conversations/${id}`, { method: 'DELETE' });
    if (res.ok) loadOverview(false);
  }

  async function handleDeleteNote(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: 'DELETE' });
    if (res.ok) loadOverview(false);
  }

  if (loading && !data) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-3 px-4 py-20 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-forest" />
        <p className="text-sm text-ink-secondary">Loading your student database records…</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50/80 p-6 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-red-700" />
          <h2 className="font-serif text-lg font-semibold text-ink">
            Could not load student records
          </h2>
          <p className="text-xs text-red-800">{error}</p>
          <button
            type="button"
            onClick={() => loadOverview(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { student, backend } = data;
  const quizAccuracy =
    student.quizTotalSum > 0 ? Math.round((student.quizScoreSum / student.quizTotalSum) * 100) : null;
  const preferredModeLabel =
    ANSWER_MODES.find((m) => m.id === student.preferredMode)?.label ?? student.preferredMode;
  const supabaseDashboardUrl = backend.supabaseProjectRef
    ? `https://supabase.com/dashboard/project/${backend.supabaseProjectRef}/editor`
    : null;

  const isLiveSupabase = backend.storageProvider === 'supabase' && backend.supabaseLive;
  const isOfflineSupabase = backend.storageProvider === 'supabase-offline';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-forest">
            Student Database
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            My Records &amp; Backend
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Your private student profile, uploaded textbooks, AI Tutor chats, and saved study notes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={probing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-paper-linen disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
            {probing ? 'Checking…' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* Backend Connection Status */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          isLiveSupabase
            ? 'border-emerald-200 bg-emerald-50/70'
            : isOfflineSupabase
              ? 'border-amber-200 bg-amber-50/60'
              : 'border-paper-border bg-white'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isLiveSupabase
                  ? 'bg-emerald-600 text-white'
                  : isOfflineSupabase
                    ? 'bg-amber-600 text-white'
                    : 'bg-forest text-white'
              }`}
            >
              <Database className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">{backend.storageLabel}</p>
                {backend.supabaseProjectRef && (
                  <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] text-ink-secondary ring-1 ring-black/5">
                    {backend.supabaseProjectRef}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {isLiveSupabase
                  ? 'Connected live to your Supabase PostgreSQL database. Every signup, chapter upload, chat, quiz score, and note is saved directly to PostgreSQL.'
                  : isOfflineSupabase
                    ? 'Your Supabase PostgreSQL database is provisioned and seeded with all 5 tables. This preview sandbox blocks direct outbound connections to *.supabase.co, so your records are served live from the local workspace mirror right now — and switch automatically to live Supabase once deployed on Vercel or run locally.'
                    : 'Saving your student records directly to the local server store. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to connect Supabase PostgreSQL.'}
              </p>
            </div>
          </div>
          {supabaseDashboardUrl && (
            <a
              href={supabaseDashboardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-paper"
            >
              Supabase Tables <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {backend.tables.map((t) => (
            <div
              key={t.name}
              className="rounded-xl border border-black/5 bg-white/90 px-3 py-2.5"
            >
              <p className="font-mono text-[10px] text-ink-muted">{t.name}</p>
              <p className="mt-0.5 font-serif text-lg font-semibold text-ink">{t.count}</p>
              <p className="text-[11px] text-ink-secondary">{t.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-paper-border pb-2">
        {(
          [
            { id: 'overview', label: 'Profile & Progress', icon: UserCheck },
            { id: 'textbooks', label: `My Textbooks (${data.uploadedChapters.length})`, icon: FolderUp },
            { id: 'chats', label: `Chat Records (${data.conversations.length})`, icon: MessageSquare },
            { id: 'notes', label: `Saved Notes (${data.notes.length})`, icon: Bookmark },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-forest text-white'
                  : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Student Profile Row */}
          <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-card lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-ink">Student Record</h2>
              <Link
                href="/profile"
                className="text-xs font-semibold text-forest hover:underline"
              >
                Edit profile
              </Link>
            </div>
            <dl className="mt-4 divide-y divide-paper-border text-xs">
              {[
                ['Student ID', student.id, true],
                ['Full Name', student.name, false],
                ['Email', student.email, false],
                ['Standard', formatStandard(student.standard), false],
                ['Board', student.board, false],
                ['Preferred Style', preferredModeLabel, false],
                ['Default AI Model', student.preferredModel || 'auto', true],
                ['Study Streak', `${student.streakDays} day${student.streakDays === 1 ? '' : 's'}`, false],
                ['Questions Asked', String(student.questionsAsked), false],
                ['Quizzes Taken', `${student.quizzesTaken}${quizAccuracy !== null ? ` (${quizAccuracy}% avg)` : ''}`, false],
                ['Chapters Completed', String(student.completedChapterIds.length), false],
                ['Joined', new Date(student.createdAt).toLocaleDateString(), false],
              ].map(([label, value, mono]) => (
                <div key={String(label)} className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd
                    className={`truncate text-right font-medium text-ink ${mono ? 'font-mono text-[11px]' : ''}`}
                    title={String(value)}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Subject Mastery & Completed Chapters */}
          <section className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  {formatStandard(student.standard)} Subject Progress
                </h2>
                <Link href="/subjects" className="text-xs font-semibold text-forest hover:underline">
                  Open textbooks
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {data.subjectProgress.map((s) => (
                  <Link
                    key={s.slug}
                    href={`/subjects/${s.slug}`}
                    className="block rounded-xl border border-paper-border bg-paper/50 p-3 transition hover:border-forest/40"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{s.name}</span>
                      <span className="font-mono text-[11px] text-ink-secondary">
                        {s.completed} / {s.total} chapters ({s.percent}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-linen">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${s.percent}%`, backgroundColor: s.accent }}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-card">
              <h2 className="font-serif text-lg font-semibold text-ink">Completed Chapters</h2>
              {data.completedChapters.length === 0 ? (
                <p className="mt-2 text-xs text-ink-secondary">
                  No chapters marked completed yet. Open any chapter in{' '}
                  <Link href="/subjects" className="font-semibold text-forest hover:underline">
                    Subjects
                  </Link>{' '}
                  and click &ldquo;Mark as read&rdquo;.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-paper-border">
                  {data.completedChapters.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                      <Link
                        href={`/subjects/${c.subjectSlug}/${c.id}`}
                        className="flex items-center gap-2 font-medium text-ink hover:text-forest"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{c.title}</span>
                      </Link>
                      <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                        Class {c.standard} · {c.pageRange}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'textbooks' && (
        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Uploaded &amp; URL-Imported Textbooks
            </h2>
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-hover"
            >
              <FolderUp className="h-3.5 w-3.5" /> Add textbook
            </Link>
          </div>
          {data.uploadedChapters.length === 0 ? (
            <p className="mt-4 text-xs text-ink-secondary">
              You haven&apos;t uploaded or imported any textbook chapters yet. Add a PDF, TXT/MD,
              pasted notes, or web URL from the{' '}
              <Link href="/library" className="font-semibold text-forest hover:underline">
                Library
              </Link>
              .
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-paper-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3">Chapter</th>
                    <th className="py-2 pr-3">Class / Subject</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Chunks</th>
                    <th className="py-2 pr-3">Added</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border">
                  {data.uploadedChapters.map((c) => (
                    <tr key={c.id} className="hover:bg-paper/60">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/subjects/${c.subjectSlug}/${c.id}`}
                          className="font-semibold text-ink hover:text-forest"
                        >
                          {c.title}
                        </Link>
                        <p className="text-[11px] text-ink-muted">{c.bookTitle}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-ink-secondary">
                        Class {c.standard} · {getSubjectMeta(c.subjectSlug).shortName}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-paper-linen px-2 py-0.5 text-[10px] font-medium capitalize text-ink-secondary">
                          {c.sourceKind === 'url' ? (
                            <Globe className="h-2.5 w-2.5" />
                          ) : (
                            <BookOpen className="h-2.5 w-2.5" />
                          )}
                          {c.sourceKind}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-secondary">
                        {c.chunkCount}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-muted">
                        {formatRelativeTime(c.createdAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteChapter(c.id)}
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                          title="Delete chapter"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'chats' && (
        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-ink">AI Tutor Chat History</h2>
            <Link
              href="/tutor"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-hover"
            >
              <MessageSquare className="h-3.5 w-3.5" /> New chat
            </Link>
          </div>
          {data.conversations.length === 0 ? (
            <p className="mt-4 text-xs text-ink-secondary">
              No tutor chats saved yet. Ask your first question in the{' '}
              <Link href="/tutor" className="font-semibold text-forest hover:underline">
                AI Tutor
              </Link>
              .
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-paper-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Messages</th>
                    <th className="py-2 pr-3">Updated</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border">
                  {data.conversations.map((c) => (
                    <tr key={c.id} className="hover:bg-paper/60">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/tutor?c=${c.id}`}
                          className="font-semibold text-ink hover:text-forest"
                        >
                          {c.title}
                        </Link>
                        {c.chapterTitle && (
                          <p className="text-[11px] text-ink-muted">{c.chapterTitle}</p>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-secondary">
                        Class {c.standard} ·{' '}
                        {c.subjectSlug === 'all' ? 'All subjects' : getSubjectMeta(c.subjectSlug).shortName}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-secondary">
                        {c.messageCount}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-muted">
                        {formatRelativeTime(c.updatedAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteChat(c.id)}
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                          title="Delete conversation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'notes' && (
        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-ink">Saved Study Notes</h2>
            <Link href="/notes" className="text-xs font-semibold text-forest hover:underline">
              Open full notes view
            </Link>
          </div>
          {data.notes.length === 0 ? (
            <p className="mt-4 text-xs text-ink-secondary">
              No saved notes yet. Click &ldquo;Save note&rdquo; on any AI Tutor answer to bookmark it
              here.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-paper-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Format</th>
                    <th className="py-2 pr-3">Flashcards</th>
                    <th className="py-2 pr-3">Saved</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border">
                  {data.notes.map((n) => (
                    <tr key={n.id} className="hover:bg-paper/60">
                      <td className="py-2.5 pr-3 font-semibold text-ink">{n.title}</td>
                      <td className="py-2.5 pr-3 text-ink-secondary">
                        Class {n.standard} ·{' '}
                        {n.subjectSlug === 'all' ? 'General' : getSubjectMeta(n.subjectSlug).shortName}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-ink-secondary">{n.mode}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-secondary">
                        {n.flashcardCount}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-muted">
                        {formatRelativeTime(n.createdAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                          title="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
