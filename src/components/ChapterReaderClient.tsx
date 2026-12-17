'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Layers,
  MessageSquareText,
  Presentation,
  Trophy,
  Youtube,
} from 'lucide-react';
import type { AnswerMode, ChapterStudyPack, TextbookChapter } from '@/types';
import {
  getBookChapters,
  getNcertChapterByCuratedId,
  getNcertChapterById,
} from '@/data/ncert-chapters';
import { useUser } from './UserContext';
import { ANSWER_MODES, formatStandard } from '@/lib/standards';
import { getSubjectMeta } from '@/lib/subjects';
import { cn } from '@/lib/utils';
import { ModeIcon } from './SubjectIcon';
import {
  ChapterInteractiveTabs,
  type ChapterProgressState,
  type ChapterTabId,
} from './ChapterInteractiveTabs';

const VALID_TABS = new Set<ChapterTabId>(['learn', 'flashcards', 'quiz', 'videos', 'notes']);

function normalizeTab(raw?: string): ChapterTabId {
  if (raw && VALID_TABS.has(raw as ChapterTabId)) return raw as ChapterTabId;
  return 'learn';
}

export function ChapterReaderClient({
  chapter,
  initialPack,
  initialTab,
}: {
  chapter: TextbookChapter;
  chunkCount?: number;
  initialPack: ChapterStudyPack;
  initialTab?: string;
}) {
  const { user, setUser } = useUser();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ChapterTabId>(() => normalizeTab(initialTab));
  const [pack, setPack] = useState<ChapterStudyPack>(initialPack);
  const [progress, setProgress] = useState<ChapterProgressState | null>(null);
  const [toggling, setToggling] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<AnswerMode>(user.preferredMode || 'explain');

  const meta = getSubjectMeta(chapter.subjectSlug);
  const completed = user.completedChapterIds.includes(chapter.id);
  const ncertEntry = useMemo(
    () => getNcertChapterById(chapter.id) ?? getNcertChapterByCuratedId(chapter.id),
    [chapter.id]
  );
  const bookSiblings = useMemo(
    () => (ncertEntry ? getBookChapters(ncertEntry.bookCode) : []),
    [ncertEntry]
  );
  const siblingIdx = ncertEntry
    ? bookSiblings.findIndex((s) => s.dbId === ncertEntry.dbId)
    : -1;
  const prevSibling = siblingIdx > 0 ? bookSiblings[siblingIdx - 1] : null;
  const nextSibling =
    siblingIdx >= 0 && siblingIdx < bookSiblings.length - 1
      ? bookSiblings[siblingIdx + 1]
      : null;

  const activeSections = progress?.packSections ?? pack.sections;
  const masteryPct = progress?.percent ?? 0;

  async function handleImportOfficialPdf() {
    if (!chapter.sourceUrl || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const label = ncertEntry
        ? `${ncertEntry.labelKind} ${ncertEntry.chapterNumber}`
        : `Ch. ${chapter.chapterNumber}`;
      const res = await fetch('/api/textbooks/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          url: chapter.sourceUrl,
          title:
            ncertEntry && !ncertEntry.isTitled
              ? `${chapter.bookTitle} — ${chapter.title}`
              : `${label}: ${chapter.title}`,
          bookTitle: `${chapter.bookTitle} (NCERT Class ${chapter.standard})`,
          subjectSlug: chapter.subjectSlug,
          standard: chapter.standard,
          chapterNumber: chapter.chapterNumber,
        }),
      });
      const data = (await res.json()) as { chapter?: TextbookChapter; error?: string };
      if (!res.ok || !data.chapter) {
        setImportError(
          data.error ??
            'Could not fetch this PDF from ncert.nic.in from the server. Click “Open PDF” to view it directly.'
        );
        return;
      }
      router.push(`/subjects/${chapter.subjectSlug}/${data.chapter.id}`);
      router.refresh();
    } catch {
      setImportError(
        'Could not reach ncert.nic.in from this server. Open the official PDF link directly instead.'
      );
    } finally {
      setImporting(false);
    }
  }

  async function toggleCompleted() {
    if (toggling) return;
    setToggling(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toggleChapterId: chapter.id }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: typeof user };
        if (data.user) setUser(data.user);
      }
    } finally {
      setToggling(false);
    }
  }

  function askAboutSection(topic: string, m: AnswerMode = 'explain') {
    const qs = new URLSearchParams({
      chapter: chapter.id,
      subject: chapter.subjectSlug,
      mode: m,
      q: `Help me understand "${topic}" from ${chapter.title} (Class ${chapter.standard}).`,
    });
    router.push(`/tutor?${qs.toString()}`);
  }

  function handleBottomAsk(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    const qs = new URLSearchParams({
      chapter: chapter.id,
      subject: chapter.subjectSlug,
      mode,
      q: trimmed || `Give me a clear summary of ${chapter.title}.`,
    });
    router.push(`/tutor?${qs.toString()}`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top breadcrumb & primary actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Link
            href={`/subjects?standard=${chapter.standard}`}
            className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-white px-2.5 py-1.5 font-semibold text-ink hover:border-forest hover:text-forest"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {formatStandard(chapter.standard)}
          </Link>
          <span>/</span>
          <Link
            href={`/subjects/${chapter.subjectSlug}`}
            className="font-medium text-ink-secondary hover:text-forest"
          >
            {meta.shortName}
          </Link>
          <span>/</span>
          <span className="truncate font-semibold text-ink max-w-[180px] sm:max-w-[280px]">
            {ncertEntry ? `${ncertEntry.labelKind} ${ncertEntry.chapterNumber}` : `Ch. ${chapter.chapterNumber}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('videos')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer',
              activeTab === 'videos'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-paper-strong bg-white text-ink hover:border-red-200 hover:bg-red-50/60 hover:text-red-700'
            )}
          >
            <Youtube className="h-3.5 w-3.5 text-red-600" />
            Videos
          </button>
          <button
            type="button"
            disabled={toggling}
            onClick={toggleCompleted}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-60',
              completed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-paper-strong bg-white text-ink hover:border-forest hover:text-forest'
            )}
          >
            {completed ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Completed
              </>
            ) : (
              <>
                <Circle className="h-4 w-4 text-ink-muted" /> Mark Complete
              </>
            )}
          </button>
          <Link
            href={`/board?topic=${encodeURIComponent(
              ncertEntry && !ncertEntry.isTitled
                ? `${chapter.bookTitle} ${chapter.title}`
                : chapter.title
            )}&standard=${chapter.standard}&subject=${chapter.subjectSlug}&chapter=${chapter.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-white px-3 py-2 text-xs font-semibold text-forest hover:bg-forest-tint"
          >
            <Presentation className="h-3.5 w-3.5" />
            Sketch
          </Link>
          <Link
            href={`/tutor?chapter=${encodeURIComponent(chapter.id)}&subject=${encodeURIComponent(chapter.subjectSlug)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
          >
            <MessageSquareText className="h-4 w-4" />
            Ask Tutor
          </Link>
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-12">
        {/* Main Interactive Chapter Column */}
        <div className="space-y-6 lg:col-span-8">
          <article className="space-y-6 rounded-3xl border border-paper-border bg-white p-5 shadow-card sm:p-9">
            <header className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={cn('rounded-full border px-2.5 py-0.5 font-semibold', meta.badgeClass)}>
                  {ncertEntry?.ncertSubject ?? meta.name}
                </span>
                <span className="rounded-full bg-paper-linen px-2.5 py-0.5 font-medium text-ink-secondary">
                  {formatStandard(chapter.standard)} ·{' '}
                  {ncertEntry
                    ? `${ncertEntry.labelKind} ${ncertEntry.chapterNumber}`
                    : `Ch. ${chapter.chapterNumber}`}
                </span>
                {chapter.pageRange && chapter.pageRange !== 'Official PDF' && (
                  <span className="font-mono text-ink-muted">{chapter.pageRange}</span>
                )}
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <Clock className="h-3.5 w-3.5" /> {chapter.estimatedMinutes} min
                </span>
                {chapter.sourceUrl && /^https?:\/\//i.test(chapter.sourceUrl) && (
                  <a
                    href={chapter.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-ochre/25 bg-ochre-tint px-2.5 py-0.5 font-semibold text-ochre hover:underline"
                  >
                    Official PDF <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              {ncertEntry?.unit && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {ncertEntry.unit}
                </p>
              )}
              <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
                {chapter.title}
              </h1>
              <p className="text-xs text-ink-muted">
                Textbook:{' '}
                <span className="font-medium text-ink-secondary">{chapter.bookTitle}</span>
              </p>
            </header>

            <ChapterInteractiveTabs
              chapter={chapter}
              initialPack={pack}
              ncertEntry={ncertEntry}
              prevSibling={prevSibling}
              nextSibling={nextSibling}
              importing={importing}
              importError={importError}
              onImportOfficialPdf={handleImportOfficialPdf}
              onAskTutor={askAboutSection}
              onProgressChange={setProgress}
              onPackChange={setPack}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          </article>
        </div>

        {/* Sticky Right Rail */}
        <aside className="lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-6">
            {/* Chapter Mastery & Quick Switcher */}
            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">Chapter Mastery</p>
                <span className="font-mono text-xs font-bold text-forest">{masteryPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-paper-linen">
                <div
                  className="h-full rounded-full bg-forest transition-all duration-300"
                  style={{ width: `${Math.max(completed ? 100 : masteryPct, 4)}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('flashcards')}
                  className="rounded-xl border border-paper-border bg-paper/70 px-2 py-2 hover:border-forest-border hover:bg-forest-tint/30 transition cursor-pointer"
                >
                  <Layers className="mx-auto h-3.5 w-3.5 text-forest" />
                  <p className="mt-1 text-[10.5px] font-semibold text-ink">
                    {(pack.flashcards.length + (progress?.customCards.length ?? 0))} Cards
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className="rounded-xl border border-paper-border bg-paper/70 px-2 py-2 hover:border-forest-border hover:bg-forest-tint/30 transition cursor-pointer"
                >
                  <Trophy className="mx-auto h-3.5 w-3.5 text-ochre" />
                  <p className="mt-1 text-[10.5px] font-semibold text-ink">
                    {progress?.quizBest
                      ? `${progress.quizBest.score}/${progress.quizBest.total}`
                      : pack.quiz.length > 0
                        ? `${pack.quiz.length} Qs`
                        : 'Quiz'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('videos')}
                  className="rounded-xl border border-paper-border bg-paper/70 px-2 py-2 hover:border-red-200 hover:bg-red-50/50 transition cursor-pointer"
                >
                  <Youtube className="mx-auto h-3.5 w-3.5 text-red-600" />
                  <p className="mt-1 text-[10.5px] font-semibold text-ink">Videos</p>
                </button>
              </div>
            </div>

            {/* Guide Sections / Textbook Contents */}
            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <BookOpen className="h-4 w-4 text-forest" />
                {activeSections.length > 0
                  ? 'In This Chapter'
                  : bookSiblings.length > 0
                    ? `All Chapters · ${chapter.bookTitle}`
                    : 'Chapter Overview'}
              </div>
              <nav className="mt-3 max-h-[300px] space-y-1 overflow-y-auto pr-1">
                {activeSections.length > 0 ? (
                  activeSections.map((sec, idx) => {
                    const secDone = progress?.doneSections.includes(sec.id);
                    return (
                      <a
                        key={sec.id}
                        href={`#${sec.id}`}
                        onClick={() => setActiveTab('learn')}
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {secDone ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <span className="font-mono text-[10px] text-ink-muted">
                              {idx + 1}.
                            </span>
                          )}
                          <span className="truncate">{sec.heading}</span>
                        </span>
                        {chapter.sections.length > 0 && (
                          <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                            p.{sec.page}
                          </span>
                        )}
                      </a>
                    );
                  })
                ) : bookSiblings.length > 0 ? (
                  bookSiblings.map((sib) => {
                    const isCurrent =
                      sib.dbId === chapter.id ||
                      (sib.curatedChapterId && sib.curatedChapterId === chapter.id);
                    return (
                      <Link
                        key={sib.dbId}
                        href={`/subjects/${sib.subjectSlug}/${sib.curatedChapterId ?? sib.dbId}`}
                        className={cn(
                          'flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition',
                          isCurrent
                            ? 'bg-forest-tint font-semibold text-forest'
                            : 'font-medium text-ink-secondary hover:bg-paper-linen hover:text-ink'
                        )}
                      >
                        <span className="w-6 shrink-0 font-mono text-[10px] text-ink-muted">
                          {sib.chapterNumber}.
                        </span>
                        <span className="truncate">{sib.title}</span>
                      </Link>
                    );
                  })
                ) : (
                  <p className="text-xs text-ink-muted">
                    Use the Learn, Flashcards, Quiz, Videos, and Notes tabs to study this chapter.
                  </p>
                )}
              </nav>

              {/* Show sibling book switcher underneath when sections are present */}
              {activeSections.length > 0 && bookSiblings.length > 1 && (
                <details className="mt-3 border-t border-paper-border pt-3">
                  <summary className="cursor-pointer text-[11px] font-semibold text-ink-muted hover:text-forest">
                    Switch chapter in {chapter.bookTitle} ({bookSiblings.length})
                  </summary>
                  <div className="mt-2 max-h-[200px] space-y-1 overflow-y-auto pr-1">
                    {bookSiblings.map((sib) => {
                      const isCurrent =
                        sib.dbId === chapter.id ||
                        (sib.curatedChapterId && sib.curatedChapterId === chapter.id);
                      return (
                        <Link
                          key={sib.dbId}
                          href={`/subjects/${sib.subjectSlug}/${sib.curatedChapterId ?? sib.dbId}`}
                          className={cn(
                            'flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] transition',
                            isCurrent
                              ? 'bg-forest-tint font-semibold text-forest'
                              : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
                          )}
                        >
                          <span className="w-5 shrink-0 font-mono text-[10px] text-ink-muted">
                            {sib.chapterNumber}.
                          </span>
                          <span className="truncate">{sib.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </details>
              )}
            </div>

            {/* Study This Chapter With AI */}
            <div className="rounded-2xl border border-forest-border bg-forest-tint/45 p-5">
              <p className="text-xs font-semibold text-forest">Study This Chapter With AI</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Questions are scoped to <strong>{chapter.title}</strong> and tailored for{' '}
                <strong>{formatStandard(chapter.standard)}</strong>.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {(['steps', 'diagram', 'flashcards', 'quiz'] as AnswerMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => askAboutSection(chapter.title, m)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-forest-border bg-white px-2.5 py-2 text-xs font-semibold capitalize text-forest transition hover:bg-forest hover:text-white cursor-pointer"
                  >
                    <ModeIcon mode={m} className="h-3.5 w-3.5" />
                    {m}
                  </button>
                ))}
              </div>

              <form onSubmit={handleBottomAsk} className="mt-3 space-y-2">
                <textarea
                  rows={2}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask a doubt about this chapter…"
                  className="w-full resize-none rounded-xl border border-paper-strong bg-white p-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as AnswerMode)}
                    className="rounded-lg border border-paper-strong bg-white px-2 py-1.5 text-[11px] font-medium text-ink focus:border-forest focus:outline-none"
                  >
                    {ANSWER_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-hover cursor-pointer"
                  >
                    Open in Tutor <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
