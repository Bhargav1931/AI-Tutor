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
  ExternalLink,
  Info,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Presentation,
  Sparkles,
} from 'lucide-react';
import type { AnswerMode, TextbookChapter } from '@/types';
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
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<AnswerMode>(user.preferredMode || 'explain');

  const meta = getSubjectMeta(chapter.subjectSlug);
  const completed = user.completedChapterIds.includes(chapter.id);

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

          {/* Sections */}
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
                <BookOpen className="h-3.5 w-3.5 text-forest" /> In This Chapter
              </p>
              <nav className="mt-3 space-y-1">
                {chapter.sections.map((sec, idx) => (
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
                ))}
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
