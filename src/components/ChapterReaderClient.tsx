'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Presentation,
  Sparkles,
} from 'lucide-react';
import type { AnswerMode, TextbookChapter } from '@/types';
import {
  getBookChapters,
  getNcertBookPrelimsUrl,
  getNcertChapterById,
} from '@/data/ncert-chapters';
import { useUser } from './UserContext';
import { ANSWER_MODES, formatStandard } from '@/lib/standards';
import { getSubjectMeta } from '@/lib/subjects';
import { cn } from '@/lib/utils';
import { ModeIcon } from './SubjectIcon';
const DiagramRenderer = dynamic(
  () => import('./tutor/DiagramRenderer').then((m) => m.DiagramRenderer),
  { ssr: false }
);
const VideoShelf = dynamic(
  () => import('./VideoShelf').then((m) => m.VideoShelf),
  { ssr: false }
);

export function ChapterReaderClient({
  chapter,
}: {
  chapter: TextbookChapter;
  chunkCount?: number;
}) {
  const { user, setUser } = useUser();
  const router = useRouter();
  const [toggling, setToggling] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<AnswerMode>(user.preferredMode || 'explain');

  const meta = getSubjectMeta(chapter.subjectSlug);
  const completed = user.completedChapterIds.includes(chapter.id);
  const isCatalogOnly = chapter.sections.length === 0;
  const ncertEntry = isCatalogOnly
    ? getNcertChapterById(chapter.id)
    : chapter.bookCode
      ? getNcertChapterById(chapter.id)
      : null;
  const bookSiblings = ncertEntry ? getBookChapters(ncertEntry.bookCode) : [];
  const siblingIdx = ncertEntry
    ? bookSiblings.findIndex((s) => s.dbId === ncertEntry.dbId)
    : -1;
  const prevSibling = siblingIdx > 0 ? bookSiblings[siblingIdx - 1] : null;
  const nextSibling =
    siblingIdx >= 0 && siblingIdx < bookSiblings.length - 1
      ? bookSiblings[siblingIdx + 1]
      : null;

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
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        chapter?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.chapter) {
        setImportError(
          data.error ||
            'Could not fetch the PDF right now. You can open it directly on ncert.nic.in and upload it in Library.'
        );
        return;
      }
      router.push(`/subjects/${chapter.subjectSlug}/${data.chapter.id}`);
      router.refresh();
    } catch {
      setImportError(
        'Network error while importing the PDF. Open it on ncert.nic.in or upload it manually in Library.'
      );
    } finally {
      setImporting(false);
    }
  }

  async function toggleRead() {
    setToggling(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toggleChapterId: chapter.id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) setUser(data.user);
      }
    } finally {
      setToggling(false);
    }
  }

  function askAboutSection(heading: string, chosenMode: AnswerMode = mode) {
    const prompt = `Explain “${heading}” from ${chapter.title} for ${formatStandard(user.standard)}.`;
    router.push(
      `/tutor?subject=${chapter.subjectSlug}&chapter=${chapter.id}&mode=${chosenMode}&prompt=${encodeURIComponent(prompt)}`
    );
  }

  function handleBottomAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim() || `Summarize ${chapter.title} and highlight what matters most.`;
    router.push(
      `/tutor?subject=${chapter.subjectSlug}&chapter=${chapter.id}&mode=${mode}&prompt=${encodeURIComponent(q)}`
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/subjects/${chapter.subjectSlug}?standard=${chapter.standard}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {meta.name}
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleRead}
            disabled={toggling}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition',
              completed
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-paper-strong bg-white text-ink hover:border-forest-border hover:bg-forest-tint'
            )}
          >
            {toggling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : completed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4 text-ink-muted" />
            )}
            {completed ? 'Marked as read' : 'Mark as read'}
          </button>
          <Link
            href={`/board?topic=${encodeURIComponent(chapter.title)}&subject=${chapter.subjectSlug}&chapter=${chapter.id}&standard=${user.standard}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-forest-tint px-3.5 py-2 text-xs font-semibold text-forest transition hover:bg-forest hover:text-white"
          >
            <Presentation className="h-4 w-4" />
            AI Board
          </Link>
          <Link
            href={`/tutor?subject=${chapter.subjectSlug}&chapter=${chapter.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
          >
            <MessageSquareText className="h-4 w-4" />
            Ask Tutor
          </Link>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Editorial Textbook Column */}
        <div className="space-y-6 lg:col-span-8">
        <article className="space-y-8 rounded-3xl border border-paper-border bg-white p-6 shadow-card sm:p-10">
          <header className="space-y-3 border-b border-paper-border pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={cn('rounded-full border px-2.5 py-0.5 font-semibold', meta.badgeClass)}>
                {meta.name}
              </span>
              <span className="rounded-full bg-paper-linen px-2.5 py-0.5 font-medium text-ink-secondary">
                {formatStandard(chapter.standard)} · Ch. {chapter.chapterNumber}
              </span>
              <span className="font-mono text-ink-muted">{chapter.pageRange}</span>
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <Clock className="h-3.5 w-3.5" /> {chapter.estimatedMinutes} min read
              </span>
              {chapter.sourceUrl && /^https?:\/\//i.test(chapter.sourceUrl) && (
                <a
                  href={chapter.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-ochre/25 bg-ochre-tint px-2.5 py-0.5 font-semibold text-ochre hover:underline"
                >
                  Source URL <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
              {chapter.title}
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">{chapter.summary}</p>
            <p className="text-xs text-ink-muted">
              Source: <span className="font-medium text-ink-secondary">{chapter.bookTitle}</span>
            </p>
          </header>

          {/* Sections or Official NCERT Catalog Shell */}
          {isCatalogOnly ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-forest-border bg-forest-tint/40 p-6">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-forest">
                  <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <Globe className="h-3 w-3" /> Official NCERT Index
                  </span>
                  {ncertEntry && (
                    <>
                      <span>{ncertEntry.edition}</span>
                      <span>·</span>
                      <span>{ncertEntry.medium} medium</span>
                      <span>·</span>
                      <span className="font-mono">{ncertEntry.bookCode}</span>
                    </>
                  )}
                </div>

                {ncertEntry?.unit && (
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {ncertEntry.unit}
                  </p>
                )}

                <h2 className="mt-2 font-serif text-xl font-semibold text-ink">
                  Full textbook text isn’t imported into your library yet
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  Bookspark stores the official NCERT table of contents and links in the database
                  without redistributing copyrighted textbook body text. Import this official PDF
                  from{' '}
                  <span className="font-medium text-ink">ncert.nic.in</span> in one click to read
                  every section inline and ground AI answers with exact page citations — or open it
                  directly on the NCERT website.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  {ncertEntry?.curatedChapterId && (
                    <Link
                      href={`/subjects/${chapter.subjectSlug}/${ncertEntry.curatedChapterId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-emerald-800"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Open Interactive Study Guide
                    </Link>
                  )}
                  {chapter.sourceUrl && /^https?:\/\//i.test(chapter.sourceUrl) && (
                    <>
                      <button
                        type="button"
                        onClick={handleImportOfficialPdf}
                        disabled={importing}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
                      >
                        {importing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Importing official PDF…
                          </>
                        ) : (
                          <>
                            <Download className="h-3.5 w-3.5" /> Import Full Official PDF
                          </>
                        )}
                      </button>
                      <a
                        href={chapter.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-forest hover:text-forest"
                      >
                        <FileText className="h-3.5 w-3.5" /> Open Official PDF{' '}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </>
                  )}
                  {ncertEntry?.portalUrl && (
                    <a
                      href={ncertEntry.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3.5 py-2.5 text-xs font-semibold text-ink-secondary transition hover:border-forest hover:text-forest"
                    >
                      NCERT Viewer <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {ncertEntry && (
                    <a
                      href={getNcertBookPrelimsUrl(ncertEntry.bookCode)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3.5 py-2.5 text-xs font-semibold text-ink-secondary transition hover:border-forest hover:text-forest"
                    >
                      Book Prelims <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <Link
                    href={`/board?topic=${encodeURIComponent(chapter.title)}&standard=${chapter.standard}&subject=${chapter.subjectSlug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-white px-3.5 py-2.5 text-xs font-semibold text-forest transition hover:bg-forest hover:text-white"
                  >
                    <Presentation className="h-3.5 w-3.5" /> Sketch on Concept Board
                  </Link>
                </div>

                {importError && (
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    {importError}
                  </p>
                )}
              </div>

              {(prevSibling || nextSibling) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {prevSibling ? (
                    <Link
                      href={`/subjects/${prevSibling.subjectSlug}/${prevSibling.curatedChapterId ?? prevSibling.dbId}`}
                      className="flex items-center gap-3 rounded-2xl border border-paper-border bg-paper/60 p-4 transition hover:border-forest-border hover:bg-white"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0 text-ink-muted" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                          Previous · {prevSibling.labelKind} {prevSibling.chapterNumber}
                        </p>
                        <p className="truncate text-sm font-semibold text-ink">
                          {prevSibling.title}
                        </p>
                      </div>
                    </Link>
                  ) : (
                    <div />
                  )}
                  {nextSibling && (
                    <Link
                      href={`/subjects/${nextSibling.subjectSlug}/${nextSibling.curatedChapterId ?? nextSibling.dbId}`}
                      className="flex items-center justify-end gap-3 rounded-2xl border border-paper-border bg-paper/60 p-4 text-right transition hover:border-forest-border hover:bg-white"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                          Next · {nextSibling.labelKind} {nextSibling.chapterNumber}
                        </p>
                        <p className="truncate text-sm font-semibold text-ink">
                          {nextSibling.title}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          ) : (
          <div className="space-y-10">
            {chapter.sections.map((sec, idx) => (
              <section key={sec.id} id={sec.id} className="scroll-mt-20 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-forest">
                      Section {idx + 1} · Page {sec.page}
                    </span>
                    <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                      {sec.heading}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => askAboutSection(sec.heading)}
                    className="inline-flex items-center gap-1 rounded-full border border-forest-border bg-forest-tint px-3 py-1 text-[11px] font-semibold text-forest transition hover:bg-forest hover:text-white"
                  >
                    <Sparkles className="h-3 w-3" /> Ask Tutor about this
                  </button>
                </div>

                <p className="max-w-[66ch] font-serif text-[17px] leading-[1.78] text-ink">
                  {sec.content}
                </p>

                {sec.callout && (
                  <div className="flex items-start gap-3 rounded-2xl border border-ochre-border bg-ochre-tint/55 p-4">
                    {sec.callout.kind === 'did-you-know' ? (
                      <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-ochre" />
                    ) : (
                      <Info className="mt-0.5 h-5 w-5 shrink-0 text-ochre" />
                    )}
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-ochre">
                        {sec.callout.title}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">{sec.callout.text}</p>
                    </div>
                  </div>
                )}

                {sec.formulas && sec.formulas.length > 0 && (
                  <div className="rounded-2xl border border-paper-border bg-paper-linen/60 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Important Formulas
                    </p>
                    <div className="mt-2 flex flex-col gap-1.5">
                      {sec.formulas.map((f, fi) => (
                        <code
                          key={fi}
                          className="rounded-lg border border-paper-strong bg-white px-3 py-1.5 font-mono text-xs font-medium text-forest"
                        >
                          {f}
                        </code>
                      ))}
                    </div>
                  </div>
                )}

                {sec.diagram && <DiagramRenderer diagram={sec.diagram} />}

                {sec.workedExample && (
                  <div className="rounded-2xl border border-forest-border bg-forest-tint/30 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-forest">
                      Worked Example · {sec.workedExample.title}
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-ink">
                      {sec.workedExample.problem}
                    </p>
                    <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm text-ink-secondary">
                      {sec.workedExample.solutionSteps.map((st, si) => (
                        <li key={si}>{st}</li>
                      ))}
                    </ol>
                    <p className="mt-3 inline-block rounded-lg bg-forest px-3 py-1 font-mono text-xs font-semibold text-white">
                      Answer: {sec.workedExample.answer}
                    </p>
                  </div>
                )}

                {sec.keyPoints.length > 0 && (
                  <div className="rounded-2xl border border-paper-border bg-paper p-4">
                    <p className="text-xs font-semibold text-ink">Key Points to Remember</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
                      {sec.keyPoints.map((kp, ki) => (
                        <li key={ki} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />
                          <span>{kp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {sec.keyTerms && sec.keyTerms.length > 0 && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {sec.keyTerms.map((kt) => (
                      <div
                        key={kt.term}
                        className="rounded-xl border border-paper-border bg-paper-linen/40 p-3"
                      >
                        <p className="text-xs font-bold text-forest">{kt.term}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                          {kt.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
          )}
        </article>

        <VideoShelf
          topic={chapter.title}
          standard={user.standard}
          subjectSlug={chapter.subjectSlug}
          chapterId={chapter.id}
          limit={3}
          heading="Related YouTube Videos"
        />
        </div>

        {/* Sticky Right Rail: Contents + Quick Study Launcher */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="sticky top-6 space-y-4">
            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <BookOpen className="h-3.5 w-3.5 text-forest" />{' '}
                {isCatalogOnly && bookSiblings.length > 0
                  ? `${chapter.bookTitle} (${bookSiblings.length})`
                  : 'In This Chapter'}
              </p>
              <nav className="mt-3 max-h-[42vh] space-y-1 overflow-y-auto pr-1">
                {isCatalogOnly && bookSiblings.length > 0 ? (
                  bookSiblings.map((sib) => {
                    const active = sib.dbId === ncertEntry?.dbId;
                    return (
                      <Link
                        key={sib.dbId}
                        href={`/subjects/${sib.subjectSlug}/${sib.curatedChapterId ?? sib.dbId}`}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition',
                          active
                            ? 'bg-forest-tint font-semibold text-forest'
                            : 'text-ink-secondary hover:bg-paper-linen hover:text-forest'
                        )}
                      >
                        <span className="truncate">
                          {sib.chapterNumber}. {sib.title}
                        </span>
                        {sib.curatedChapterId && (
                          <Sparkles className="h-3 w-3 shrink-0 text-emerald-600" />
                        )}
                      </Link>
                    );
                  })
                ) : (
                  chapter.sections.map((sec, idx) => (
                    <a
                      key={sec.id}
                      href={`#${sec.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-paper-linen hover:text-forest"
                    >
                      <span className="truncate">
                        {idx + 1}. {sec.heading}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                        p.{sec.page}
                      </span>
                    </a>
                  ))
                )}
              </nav>
            </div>

            <div className="rounded-2xl border border-forest-border bg-forest-tint/45 p-5">
              <p className="text-xs font-semibold text-forest">Study This Chapter With AI</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Questions are scoped directly to <strong>{chapter.title}</strong> and adapted for{' '}
                <strong>{formatStandard(user.standard)}</strong>.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {(['steps', 'diagram', 'flashcards', 'quiz'] as AnswerMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => askAboutSection(chapter.title, m)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-forest-border bg-white px-2.5 py-2 text-xs font-semibold capitalize text-forest transition hover:bg-forest hover:text-white"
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
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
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
