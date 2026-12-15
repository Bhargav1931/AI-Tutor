'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  Presentation,
  Sparkles,
  Square,
  Volume2,
  Youtube,
} from 'lucide-react';
import type { AnswerMode, Citation, TutorAnswer } from '@/types';
import { ALL_STANDARDS, ANSWER_MODES, formatStandard } from '@/lib/standards';
import { cn } from '@/lib/utils';
import { RichText } from '@/components/RichText';
import { ModeIcon } from '@/components/SubjectIcon';
import { StoryCard } from './StoryCard';
import { StepsWalkthrough } from './StepsWalkthrough';
import { DiagramRenderer } from './DiagramRenderer';
import { FlashcardDeck } from './FlashcardDeck';
import { QuizWidget } from './QuizWidget';
import { AnalogyPanel } from './AnalogyPanel';
import { VideoShelf } from '@/components/VideoShelf';

interface AnswerCardProps {
  messageId: string;
  answer: TutorAnswer;
  citations: Citation[];
  isTransforming?: boolean;
  onTransform: (messageId: string, mode: AnswerMode, standardOverride?: number) => void;
  onSelectCitation: (citation: Citation) => void;
  onFollowUp: (question: string) => void;
  onSaveNote: (answer: TutorAnswer, citations: Citation[]) => Promise<boolean>;
  onQuizComplete: (score: number, total: number) => void;
}

export function AnswerCard({
  messageId,
  answer,
  citations,
  isTransforming = false,
  onTransform,
  onSelectCitation,
  onFollowUp,
  onSaveNote,
  onQuizComplete,
}: AnswerCardProps) {
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showVideos, setShowVideos] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function toggleSpeak() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answer.spokenSummary || answer.headline);
    utterance.rate = speechRate;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function cycleRate() {
    const next = speechRate === 1 ? 1.25 : speechRate === 1.25 ? 0.85 : 1;
    setSpeechRate(next);
  }

  async function handleCopy() {
    const plain = [
      answer.headline,
      answer.intro.replace(/\*\*/g, ''),
      ...answer.sections.map((s) => `${s.heading}\n${s.body.replace(/\*\*/g, '')}`),
      answer.keyTakeaways.length > 0
        ? `Key Takeaways:\n${answer.keyTakeaways.map((k) => `- ${k}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    await navigator.clipboard?.writeText(plain).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSave() {
    if (saved || saving) return;
    setSaving(true);
    try {
      const ok = await onSaveNote(answer, citations);
      if (ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  function handleInlineCitation(idx: number) {
    const found = citations.find((c) => c.index === idx) ?? citations[idx - 1];
    if (found) onSelectCitation(found);
  }

  return (
    <article className="relative overflow-hidden rounded-2xl border border-paper-border bg-white shadow-soft">
      {/* Top Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border bg-paper-linen/45 px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-semibold text-white">
            <Sparkles className="h-3 w-3 text-[#F3B85A]" />
            Bookspark Tutor
          </span>
          <span className="rounded-full border border-forest-border bg-forest-tint px-2.5 py-0.5 text-[11px] font-semibold text-forest">
            {answer.standardTierLabel}
          </span>
          {answer.grounded ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Cited ({citations.length})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ochre">
              <Info className="h-3.5 w-3.5" />
              Not in textbooks
            </span>
          )}
          <span className="rounded-full border border-paper-border bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary">
            {answer.engineLabel}
          </span>
        </div>

        {/* Utility Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleSpeak}
            title={speaking ? 'Stop reading aloud' : 'Listen to explanation'}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition',
              speaking
                ? 'border-forest bg-forest text-white'
                : 'border-paper-border bg-white text-ink-secondary hover:bg-paper-linen'
            )}
          >
            {speaking ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{speaking ? 'Stop' : 'Listen'}</span>
          </button>
          {speaking && (
            <button
              type="button"
              onClick={cycleRate}
              className="rounded-lg border border-paper-border bg-white px-1.5 py-1 font-mono text-[10px] font-semibold text-ink-secondary hover:bg-paper-linen"
              title="Change voice speed"
            >
              {speechRate}x
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || saved}
            title="Save to study notes"
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition',
              saved
                ? 'border-forest-border bg-forest-tint text-forest'
                : 'border-paper-border bg-white text-ink-secondary hover:bg-paper-linen'
            )}
          >
            {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy answer"
            className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-white px-2 py-1 text-[11px] font-medium text-ink-secondary transition hover:bg-paper-linen"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Answer Body */}
      <div className={cn('space-y-4 p-4 sm:p-6 transition-opacity', isTransforming && 'opacity-50')}>
        <div>
          <h3 className="font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {answer.headline}
          </h3>
          <RichText
            text={answer.intro}
            onCitationClick={handleInlineCitation}
            className="mt-1.5 text-sm text-ink-secondary"
          />
        </div>

        {answer.mediaNote && (
          <div className="flex items-start gap-2 rounded-xl border border-paper-strong bg-paper-linen/60 px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
            <span>{answer.mediaNote}</span>
          </div>
        )}

        {/* Mode-Specific Interactive View */}
        {answer.mode === 'story' && answer.story && <StoryCard story={answer.story} />}
        {answer.mode === 'steps' && answer.steps && <StepsWalkthrough steps={answer.steps} />}
        {answer.mode === 'diagram' && answer.diagram && <DiagramRenderer diagram={answer.diagram} />}
        {answer.mode === 'flashcards' && answer.flashcards && (
          <FlashcardDeck cards={answer.flashcards} />
        )}
        {answer.mode === 'quiz' && answer.quiz && (
          <QuizWidget questions={answer.quiz} onComplete={onQuizComplete} />
        )}
        {answer.mode === 'analogy' && answer.analogies && <AnalogyPanel data={answer.analogies} />}

        {/* Grounded Textbook Sections */}
        {answer.sections.length > 0 && (
          <div className="space-y-3.5">
            {answer.sections.map((sec, idx) => (
              <div key={idx} className={cn(answer.mode !== 'explain' && 'rounded-xl border border-paper-border bg-paper/70 p-4')}>
                <h4 className="text-sm font-semibold text-ink">{sec.heading}</h4>
                <RichText
                  text={sec.body}
                  onCitationClick={handleInlineCitation}
                  className="mt-1.5 text-[14.5px] leading-relaxed"
                />
              </div>
            ))}
          </div>
        )}

        {/* Formulas Strip */}
        {answer.formulas && answer.formulas.length > 0 && (
          <div className="rounded-xl border border-paper-border bg-paper-linen/60 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Key Formulas & Equations
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {answer.formulas.map((f, i) => (
                <code
                  key={i}
                  className="rounded-lg border border-paper-strong bg-white px-2.5 py-1 font-mono text-xs font-medium text-forest"
                >
                  {f}
                </code>
              ))}
            </div>
          </div>
        )}

        {/* Worked Example (Explain mode) */}
        {answer.mode === 'explain' && answer.workedExample && (
          <div className="rounded-xl border border-forest-border/80 bg-forest-tint/35 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-forest">
              Worked Example · {answer.workedExample.title}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">{answer.workedExample.problem}</p>
            <ol className="mt-2.5 list-decimal space-y-1 pl-5 text-sm text-ink-secondary">
              {answer.workedExample.solutionSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="mt-2.5 inline-block rounded-lg bg-forest px-2.5 py-1 font-mono text-xs font-semibold text-white">
              Answer: {answer.workedExample.answer}
            </p>
          </div>
        )}

        {/* Key Takeaways */}
        {answer.keyTakeaways.length > 0 && (
          <div className="rounded-xl border border-paper-border bg-paper p-3.5">
            <p className="text-xs font-semibold text-ink">Key Takeaways</p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
              {answer.keyTakeaways.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {answer.examTip && (
              <p className="mt-2.5 border-t border-paper-border pt-2 text-xs text-ochre">
                <span className="font-semibold">Tip: </span>
                {answer.examTip}
              </p>
            )}
          </div>
        )}

        {/* Instant Mode & Standard Switcher */}
        {answer.grounded && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-ink-muted">
                Explain another way:
              </span>
              {ANSWER_MODES.map((m) => {
                const active = answer.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isTransforming}
                    onClick={() => !active && onTransform(messageId, m.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                      active
                        ? 'border-forest bg-forest text-white'
                        : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border hover:bg-forest-tint hover:text-forest'
                    )}
                  >
                    <ModeIcon mode={m.id} className="h-3 w-3" />
                    <span>{m.shortLabel}</span>
                  </button>
                );
              })}
              {isTransforming && <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin text-forest" />}
              <Link
                href={`/board?topic=${encodeURIComponent(answer.headline)}&standard=${answer.standard}${citations[0] ? `&subject=${citations[0].subjectSlug}&chapter=${citations[0].chapterId}` : ''}`}
                className="inline-flex items-center gap-1 rounded-full border border-ochre/35 bg-ochre-tint/70 px-2.5 py-1 text-[11px] font-semibold text-ochre transition hover:bg-ochre hover:text-white"
              >
                <Presentation className="h-3 w-3" />
                <span>AI Board</span>
              </Link>
              <button
                type="button"
                onClick={() => setShowVideos((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                  showVideos
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-red-200 bg-red-50/80 text-red-700 hover:bg-red-100'
                )}
              >
                <Youtube className="h-3 w-3" />
                <span>{showVideos ? 'Hide videos' : 'Videos'}</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span>Level:</span>
              <select
                value={answer.standard}
                disabled={isTransforming}
                onChange={(e) =>
                  onTransform(messageId, answer.mode, parseInt(e.target.value, 10))
                }
                aria-label="Adapt explanation standard"
                className="rounded-lg border border-paper-border bg-paper px-2 py-1 text-[11px] font-semibold text-ink focus:border-forest focus:outline-none"
              >
                {ALL_STANDARDS.map((s) => (
                  <option key={s} value={s}>
                    {formatStandard(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Citations Strip */}
        {showVideos && (
          <VideoShelf
            topic={citations[0]?.chapterTitle || answer.headline}
            standard={answer.standard}
            subjectSlug={citations[0]?.subjectSlug ?? 'all'}
            chapterId={citations[0]?.chapterId}
            limit={3}
            variant="compact"
            heading="Related YouTube Videos"
          />
        )}

        {citations.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted mr-1">
              <BookOpen className="h-3.5 w-3.5" /> Sources:
            </span>
            {citations.map((cit) => (
              <button
                key={cit.chunkId}
                type="button"
                onClick={() => onSelectCitation(cit)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-paper-border bg-paper-linen/70 px-2.5 py-1 text-[11px] text-ink-secondary transition hover:border-forest-border hover:bg-forest-tint hover:text-forest"
              >
                <span className="font-mono font-bold text-forest">[{cit.index}]</span>
                <span className="max-w-[180px] truncate font-medium">{cit.chapterTitle}</span>
                <span className="text-ink-muted">· Cl.{cit.standard} · p.{cit.page}</span>
              </button>
            ))}
          </div>
        )}

        {/* Follow-ups */}
        {answer.followUps.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {answer.followUps.map((q, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onFollowUp(q)}
                className="rounded-full border border-paper-strong bg-white px-3 py-1 text-xs text-ink-secondary transition hover:border-forest hover:text-forest"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
