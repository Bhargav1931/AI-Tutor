'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  Info,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareText,
  NotebookPen,
  Plus,
  Presentation,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  Volume2,
  Youtube,
} from 'lucide-react';
import type {
  AnswerMode,
  ChapterCheckPrompt,
  ChapterSection,
  ChapterStudyPack,
  FlashcardItem,
  SavedNote,
  TextbookChapter,
} from '@/types';
import {
  getNcertBookPrelimsUrl,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import { useUser } from './UserContext';
import { formatStandard } from '@/lib/standards';
import { cn } from '@/lib/utils';
import { FlashcardDeck } from './tutor/FlashcardDeck';
import { QuizWidget } from './tutor/QuizWidget';
import { StepsWalkthrough } from './tutor/StepsWalkthrough';

const DiagramRenderer = dynamic(
  () => import('./tutor/DiagramRenderer').then((m) => m.DiagramRenderer),
  { ssr: false }
);
const VideoShelf = dynamic(
  () => import('./VideoShelf').then((m) => m.VideoShelf),
  { ssr: false }
);

export type ChapterTabId = 'learn' | 'flashcards' | 'quiz' | 'videos' | 'notes';
type Confidence = 'review' | 'almost' | 'got-it';

export interface ChapterProgressState {
  doneSections: string[];
  ratings: Record<string, Confidence>;
  quizBest?: { score: number; total: number };
  customCards: FlashcardItem[];
  packSections: ChapterSection[];
  percent: number;
}

interface ChapterInteractiveTabsProps {
  chapter: TextbookChapter;
  initialPack: ChapterStudyPack;
  initialTab?: ChapterTabId;
  ncertEntry: NcertChapterEntry | null;
  prevSibling: NcertChapterEntry | null;
  nextSibling: NcertChapterEntry | null;
  importing: boolean;
  importError: string | null;
  onImportOfficialPdf: () => void;
  onAskTutor: (prompt: string, mode?: AnswerMode) => void;
  onProgressChange?: (state: ChapterProgressState) => void;
  onPackChange?: (pack: ChapterStudyPack) => void;
  activeTab: ChapterTabId;
  onTabChange: (tab: ChapterTabId) => void;
}

function InteractiveWorkedExample({
  example,
}: {
  example: NonNullable<ChapterSection['workedExample']>;
}) {
  const [revealed, setRevealed] = useState(1);
  const allShown = revealed >= example.solutionSteps.length;

  return (
    <div className="rounded-2xl border border-forest-border bg-forest-tint/30 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-forest">
          Worked Example · {example.title}
        </p>
        <div className="flex items-center gap-1.5 text-[11px]">
          {!allShown ? (
            <>
              <button
                type="button"
                onClick={() => setRevealed((r) => Math.min(example.solutionSteps.length, r + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1 font-semibold text-white hover:bg-forest-hover cursor-pointer"
              >
                <Eye className="h-3 w-3" /> Reveal step {revealed + 1}/{example.solutionSteps.length}
              </button>
              <button
                type="button"
                onClick={() => setRevealed(example.solutionSteps.length)}
                className="rounded-lg border border-forest-border bg-white px-2 py-1 font-medium text-forest hover:bg-forest-tint cursor-pointer"
              >
                Show all
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(0)}
              className="inline-flex items-center gap-1 rounded-lg border border-forest-border bg-white px-2 py-1 font-medium text-forest hover:bg-forest-tint cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Hide to retry
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold text-ink">{example.problem}</p>
      {revealed > 0 && (
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-secondary">
          {example.solutionSteps.slice(0, revealed).map((st, si) => (
            <li key={si}>{st}</li>
          ))}
        </ol>
      )}
      {revealed === 0 && (
        <p className="mt-2.5 text-xs italic text-ink-muted">
          Try solving this on paper first, then reveal step 1 when ready.
        </p>
      )}
      {allShown && (
        <p className="mt-3 inline-block rounded-lg bg-forest px-3 py-1 font-mono text-xs font-semibold text-white">
          Answer: {example.answer}
        </p>
      )}
    </div>
  );
}

function FlipTermCard({ term, definition }: { term: string; definition: string }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      className={cn(
        'text-left rounded-xl border p-3 transition cursor-pointer min-h-[82px] flex flex-col justify-between',
        flipped
          ? 'border-forest bg-forest-tint/60'
          : 'border-paper-border bg-paper/70 hover:border-forest-border hover:bg-white'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold text-ink">{term}</span>
        <span className="text-[10px] font-medium text-ink-muted shrink-0">
          {flipped ? 'Hide' : 'Flip'}
        </span>
      </div>
      {flipped ? (
        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{definition}</p>
      ) : (
        <p className="mt-1.5 text-[11px] italic text-ink-muted">
          Tap to check definition
        </p>
      )}
    </button>
  );
}

function CheckPromptList({
  prompts,
  ratings,
  onRate,
}: {
  prompts: ChapterCheckPrompt[];
  ratings: Record<string, Confidence>;
  onRate: (id: string, c: Confidence) => void;
}) {
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  if (prompts.length === 0) return null;

  return (
    <div className="rounded-2xl border border-paper-border bg-paper/70 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-forest" /> Active-Recall Self Check
        </p>
        <span className="text-[11px] text-ink-muted">
          {prompts.filter((p) => ratings[p.id] === 'got-it').length}/{prompts.length} confident
        </span>
      </div>
      <div className="space-y-2.5">
        {prompts.map((p, idx) => {
          const rating = ratings[p.id];
          const hintOpen = Boolean(openHints[p.id]);
          return (
            <div
              key={p.id}
              className="rounded-xl border border-paper-border bg-white p-3.5 space-y-2.5"
            >
              <p className="text-sm font-medium text-ink leading-snug">
                <span className="font-mono text-xs text-forest mr-1.5">Q{idx + 1}.</span>
                {p.prompt}
              </p>
              {hintOpen && (
                <p className="text-xs leading-relaxed text-ink-secondary rounded-lg bg-paper-linen/70 px-3 py-2 border border-paper-border">
                  <span className="font-semibold text-ink">Hint: </span>
                  {p.hint}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenHints((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                  className="text-[11.5px] font-semibold text-forest hover:underline cursor-pointer"
                >
                  {hintOpen ? 'Hide hint' : 'Reveal hint'}
                </button>
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['review', 'Need review', 'bg-amber-50 text-amber-800 border-amber-300'],
                      ['almost', 'Getting there', 'bg-sky-50 text-sky-800 border-sky-300'],
                      ['got-it', 'Got it', 'bg-emerald-50 text-emerald-800 border-emerald-300'],
                    ] as const
                  ).map(([val, label, activeCls]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onRate(p.id, val)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold transition cursor-pointer',
                        rating === val
                          ? activeCls
                          : 'border-paper-border bg-paper text-ink-muted hover:text-ink'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ChapterInteractiveTabs({
  chapter,
  initialPack,
  ncertEntry,
  prevSibling,
  nextSibling,
  importing,
  importError,
  onImportOfficialPdf,
  onAskTutor,
  onProgressChange,
  onPackChange,
  activeTab,
  onTabChange,
}: ChapterInteractiveTabsProps) {
  const { setUser } = useUser();
  const [pack, setPack] = useState<ChapterStudyPack>(initialPack);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [videoCount, setVideoCount] = useState<number | null>(null);

  // Per-chapter persisted interactive progress (sections done, recall ratings, custom cards, best quiz)
  const storageKey = `bookspark_ch_prog_${chapter.id}`;
  const [doneSections, setDoneSections] = useState<string[]>([]);
  const [ratings, setRatings] = useState<Record<string, Confidence>>({});
  const [quizBest, setQuizBest] = useState<{ score: number; total: number } | undefined>(undefined);
  const [quizSavedBanner, setQuizSavedBanner] = useState<string | null>(null);
  const [customCards, setCustomCards] = useState<FlashcardItem[]>([]);
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardHint, setCardHint] = useState('');
  const [showCardForm, setShowCardForm] = useState(false);
  const [copiedFormula, setCopiedFormula] = useState<string | null>(null);

  // Browser Web Speech read-aloud
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Chapter Notes
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteStatus, setNoteStatus] = useState<string | null>(null);

  const hydratedRef = useRef(false);

  // Reset when navigating to another chapter
  useEffect(() => {
    setPack(initialPack);
    setAiMessage(null);
    setQuizSavedBanner(null);
    setNotesLoaded(false);
    setNotes([]);
    setVideoCount(null);
    hydratedRef.current = false;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ChapterProgressState>;
        setDoneSections(Array.isArray(parsed.doneSections) ? parsed.doneSections : []);
        setRatings(parsed.ratings && typeof parsed.ratings === 'object' ? parsed.ratings : {});
        setQuizBest(parsed.quizBest);
        setCustomCards(Array.isArray(parsed.customCards) ? parsed.customCards : []);
      } else {
        setDoneSections([]);
        setRatings({});
        setQuizBest(undefined);
        setCustomCards([]);
      }
    } catch {
      setDoneSections([]);
      setRatings({});
      setQuizBest(undefined);
      setCustomCards([]);
    }
    hydratedRef.current = true;
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [chapter.id, initialPack, storageKey]);

  const masteryPercent = useMemo(() => {
    const secTotal = pack.sections.length;
    const promptTotal = pack.checkPrompts.length;
    const quizWeight = pack.quiz.length > 0 ? 1 : 0;
    const denom = secTotal + promptTotal + quizWeight;
    if (denom === 0) return 0;
    const secDone = pack.sections.filter((s) => doneSections.includes(s.id)).length;
    const promptDone = pack.checkPrompts.filter(
      (p) => ratings[p.id] === 'got-it' || ratings[p.id] === 'almost'
    ).length;
    const quizDone = quizWeight && quizBest ? Math.min(1, quizBest.score / Math.max(1, quizBest.total)) : 0;
    return Math.round(((secDone + promptDone + quizDone) / denom) * 100);
  }, [doneSections, pack.checkPrompts, pack.quiz.length, pack.sections, quizBest, ratings]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ doneSections, ratings, quizBest, customCards })
      );
    } catch {
      // ignore quota errors
    }
    onProgressChange?.({
      doneSections,
      ratings,
      quizBest,
      customCards,
      packSections: pack.sections,
      percent: masteryPercent,
    });
  }, [customCards, doneSections, masteryPercent, onProgressChange, pack.sections, quizBest, ratings, storageKey]);

  // Load saved notes when user opens Notes tab
  useEffect(() => {
    if (activeTab !== 'notes' || notesLoaded) return;
    setNotesLoading(true);
    fetch('/api/notes', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { notes?: SavedNote[] } | null) => {
        if (data?.notes) {
          const ids = new Set([chapter.id, ncertEntry?.dbId, ncertEntry?.id, ncertEntry?.curatedChapterId].filter(Boolean));
          setNotes(data.notes.filter((n) => n.chapterId && ids.has(n.chapterId)));
        }
        setNotesLoaded(true);
      })
      .catch(() => setNotesLoaded(true))
      .finally(() => setNotesLoading(false));
  }, [activeTab, chapter.id, ncertEntry?.curatedChapterId, ncertEntry?.dbId, ncertEntry?.id, notesLoaded]);

  const toggleSpeak = useCallback(
    (id: string, text: string) => {
      if (!speechSupported) return;
      if (speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.98;
      utter.lang = ncertEntry?.medium === 'Hindi' ? 'hi-IN' : 'en-IN';
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utter);
    },
    [ncertEntry?.medium, speakingId, speechSupported]
  );

  async function handleGenerateAiPack(force = false) {
    if (generatingAi) return;
    setGeneratingAi(true);
    setAiMessage(null);
    try {
      const res = await fetch(`/api/textbooks/${encodeURIComponent(chapter.id)}/study-pack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const data = (await res.json()) as {
        pack?: ChapterStudyPack;
        generated?: boolean;
        cached?: boolean;
        error?: string;
      };
      if (data.pack) {
        setPack(data.pack);
        onPackChange?.(data.pack);
      }
      if (data.generated) {
        setAiMessage(`Generated fresh interactive study guide, flashcards & quiz via ${data.pack?.engineLabel ?? 'AI'}.`);
      } else if (data.error) {
        setAiMessage(data.error);
      }
    } catch {
      setAiMessage('Could not reach the study-pack generator right now.');
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleQuizComplete(score: number, total: number) {
    setQuizBest((prev) =>
      !prev || score / Math.max(1, total) >= prev.score / Math.max(1, prev.total)
        ? { score, total }
        : prev
    );
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quizResult: { score, total } }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: Parameters<typeof setUser>[0] };
        if (data.user) setUser(data.user);
        setQuizSavedBanner(`Score saved to your profile: ${score}/${total}!`);
      }
    } catch {
      // non-fatal
    }
  }

  function handleAddCustomCard(e: React.FormEvent) {
    e.preventDefault();
    if (!cardFront.trim() || !cardBack.trim()) return;
    const item: FlashcardItem = {
      id: `custom-${Date.now()}`,
      front: cardFront.trim(),
      back: cardBack.trim(),
      hint: cardHint.trim() || 'Your custom card',
    };
    setCustomCards((prev) => [item, ...prev]);
    setCardFront('');
    setCardBack('');
    setCardHint('');
    setShowCardForm(false);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteBody.trim() || noteSaving) return;
    setNoteSaving(true);
    setNoteStatus(null);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: noteTitle.trim() || `${chapter.title} — Study Note`,
          subjectSlug: chapter.subjectSlug,
          standard: chapter.standard,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          mode: 'explain',
          content: noteBody.trim(),
          keyTakeaways: [],
          flashcards: [],
          citations: [],
        }),
      });
      const data = (await res.json()) as { note?: SavedNote; error?: string };
      if (!res.ok || !data.note) {
        setNoteStatus(data.error ?? 'Could not save note.');
        return;
      }
      setNotes((prev) => [data.note!, ...prev]);
      setNoteTitle('');
      setNoteBody('');
      setNoteStatus('Saved to your Notebook!');
    } catch {
      setNoteStatus('Network error while saving note.');
    } finally {
      setNoteSaving(false);
    }
  }

  function copyFormula(f: string) {
    navigator.clipboard?.writeText(f).catch(() => {});
    setCopiedFormula(f);
    setTimeout(() => setCopiedFormula((cur) => (cur === f ? null : cur)), 1500);
  }

  const allFlashcards = useMemo(
    () => [...customCards, ...pack.flashcards],
    [customCards, pack.flashcards]
  );

  const tabs: Array<{
    id: ChapterTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }> = [
    { id: 'learn', label: 'Learn', icon: BookOpen, badge: pack.sections.length || undefined },
    { id: 'flashcards', label: 'Flashcards', icon: Layers, badge: allFlashcards.length },
    { id: 'quiz', label: 'Quiz', icon: Trophy, badge: pack.quiz.length || 'Check' },
    { id: 'videos', label: 'Videos', icon: Youtube, badge: videoCount !== null ? videoCount : 'YT' },
    { id: 'notes', label: 'Notes', icon: NotebookPen, badge: notesLoaded ? notes.length : undefined },
  ];

  const isUntitledCatalog = Boolean(ncertEntry && !ncertEntry.isTitled && chapter.sections.length === 0);

  return (
    <div className="space-y-6">
      {/* Interactive Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border pb-3">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(t.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer',
                  active
                    ? 'bg-forest text-white shadow-soft'
                    : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
                )}
              >
                <Icon className={cn('h-3.5 w-3.5', t.id === 'videos' && !active && 'text-red-600')} />
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                      active ? 'bg-white/20 text-white' : 'bg-paper-linen text-ink-muted'
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-paper-linen px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-forest" />
            {masteryPercent}% mastered
          </span>
        </div>
      </div>

      {/* Feedback banner from AI study-pack generation */}
      {aiMessage && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-forest-border bg-forest-tint/60 px-3.5 py-2.5 text-xs text-ink">
          <p className="leading-relaxed">{aiMessage}</p>
          <button
            type="button"
            onClick={() => setAiMessage(null)}
            className="text-ink-muted hover:text-ink font-semibold shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== TAB 1: LEARN ==================== */}
      {activeTab === 'learn' && (
        <div className="space-y-8">
          {/* Source & Quick Action Strip */}
          <div className="rounded-2xl border border-forest-border/70 bg-forest-tint/35 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-forest">
                <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <Sparkles className="h-3 w-3" /> {pack.engineLabel}
                </span>
                {ncertEntry && (
                  <>
                    <span>{ncertEntry.edition}</span>
                    <span>·</span>
                    <span>{ncertEntry.medium}</span>
                    <span>·</span>
                    <span className="font-mono">{ncertEntry.bookCode}</span>
                  </>
                )}
              </div>
              {speechSupported && pack.overview && (
                <button
                  type="button"
                  onClick={() =>
                    toggleSpeak(
                      'overview',
                      `${chapter.title}. ${pack.overview}`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-forest-border bg-white px-2.5 py-1 text-[11px] font-semibold text-forest hover:bg-forest hover:text-white transition cursor-pointer"
                >
                  {speakingId === 'overview' ? (
                    <>
                      <Square className="h-3 w-3 fill-current" /> Stop
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" /> Listen overview
                    </>
                  )}
                </button>
              )}
            </div>

            <p className="text-sm leading-relaxed text-ink-secondary">{pack.overview}</p>

            {/* Quick Interactive Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {pack.source !== 'curated-text' && !isUntitledCatalog && (
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={() => handleGenerateAiPack(pack.source === 'ai')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                >
                  {generatingAi ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating AI Guide…
                    </>
                  ) : pack.source === 'ai' ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" /> Regenerate AI Guide
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" /> Generate Full AI Guide & Quiz
                    </>
                  )}
                </button>
              )}
              {chapter.sections.length === 0 && chapter.sourceUrl && /^https?:\/\//i.test(chapter.sourceUrl) && (
                <>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={onImportOfficialPdf}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60 cursor-pointer',
                      isUntitledCatalog
                        ? 'bg-forest text-white shadow-soft hover:bg-forest-hover'
                        : 'border border-forest-border bg-white text-forest hover:bg-forest-tint'
                    )}
                  >
                    {importing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Importing PDF…
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" /> Import Official PDF
                      </>
                    )}
                  </button>
                  <a
                    href={chapter.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
                  >
                    <Globe className="h-3.5 w-3.5 text-forest" /> Open PDF{' '}
                    <ExternalLink className="h-3 w-3 text-ink-muted" />
                  </a>
                </>
              )}
              {ncertEntry && (
                <a
                  href={getNcertBookPrelimsUrl(ncertEntry.bookCode)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-paper-strong bg-white px-2.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink"
                >
                  <FileText className="h-3.5 w-3.5" /> Prelims
                </a>
              )}
              <Link
                href={`/board?topic=${encodeURIComponent(
                  ncertEntry && !ncertEntry.isTitled
                    ? `${chapter.bookTitle} ${chapter.title}`
                    : chapter.title
                )}&standard=${chapter.standard}&subject=${chapter.subjectSlug}&chapter=${chapter.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
              >
                <Presentation className="h-3.5 w-3.5 text-forest" /> AI Sketch Board
              </Link>
            </div>
            {importError && <p className="text-xs text-red-600">{importError}</p>}
          </div>

          {/* Learning Goals */}
          {pack.learningGoals.length > 0 && pack.sections.length > 0 && (
            <div className="rounded-2xl border border-paper-border bg-paper/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                What you’ll master
              </p>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {pack.learningGoals.map((g, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Full Interactive Sections (curated / imported / seeded / AI-generated) */}
          {pack.sections.length > 0 ? (
            <div className="space-y-9">
              {pack.sections.map((sec, idx) => {
                const isDone = doneSections.includes(sec.id);
                return (
                  <section
                    key={sec.id}
                    id={sec.id}
                    className={cn(
                      'scroll-mt-20 space-y-4 rounded-2xl border p-4 sm:p-5 transition',
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/20'
                        : 'border-paper-border/80 bg-white'
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-forest">
                          Section {idx + 1}
                          {chapter.sections.length > 0 ? ` · Page ${sec.page}` : ''}
                        </span>
                        <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                          {sec.heading}
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {speechSupported && (
                          <button
                            type="button"
                            onClick={() =>
                              toggleSpeak(sec.id, `${sec.heading}. ${sec.content}`)
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-paper-strong bg-white px-2.5 text-[11px] font-medium text-ink-secondary hover:text-ink cursor-pointer"
                            title="Listen to this section"
                          >
                            {speakingId === sec.id ? (
                              <Square className="h-3 w-3 fill-current text-forest" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                            {speakingId === sec.id ? 'Stop' : 'Listen'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onAskTutor(sec.heading)}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-forest-border bg-forest-tint px-2.5 text-[11px] font-semibold text-forest transition hover:bg-forest hover:text-white cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" /> Ask Tutor
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDoneSections((prev) =>
                              prev.includes(sec.id)
                                ? prev.filter((x) => x !== sec.id)
                                : [...prev, sec.id]
                            )
                          }
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition cursor-pointer',
                            isDone
                              ? 'border-emerald-300 bg-emerald-600 text-white'
                              : 'border-paper-strong bg-paper text-ink-secondary hover:border-forest hover:text-forest'
                          )}
                        >
                          {isDone ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Done
                            </>
                          ) : (
                            <>
                              <Circle className="h-3 w-3" /> Mark done
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="max-w-[66ch] font-serif text-[16.5px] leading-[1.78] text-ink">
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
                          <p className="mt-1 text-sm leading-relaxed text-ink">
                            {sec.callout.text}
                          </p>
                        </div>
                      </div>
                    )}

                    {sec.formulas && sec.formulas.length > 0 && (
                      <div className="rounded-2xl border border-paper-border bg-paper-linen/60 p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          Key Formulas & Expressions
                        </p>
                        <div className="mt-2 flex flex-col gap-1.5">
                          {sec.formulas.map((f, fi) => (
                            <div
                              key={fi}
                              className="flex items-center justify-between gap-2 rounded-lg border border-paper-strong bg-white px-3 py-1.5"
                            >
                              <code className="font-mono text-xs font-medium text-forest break-all">
                                {f}
                              </code>
                              <button
                                type="button"
                                onClick={() => copyFormula(f)}
                                className="shrink-0 text-ink-muted hover:text-forest cursor-pointer"
                                title="Copy formula"
                              >
                                {copiedFormula === f ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {sec.diagram && <DiagramRenderer diagram={sec.diagram} />}

                    {sec.workedExample && (
                      <InteractiveWorkedExample example={sec.workedExample} />
                    )}

                    {sec.keyTerms && sec.keyTerms.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          Tap-to-Flip Key Terms
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {sec.keyTerms.map((kt, ki) => (
                            <FlipTermCard
                              key={ki}
                              term={kt.term}
                              definition={kt.definition}
                            />
                          ))}
                        </div>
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
                  </section>
                );
              })}

              {pack.roadmapDiagram && (
                <div>
                  <DiagramRenderer diagram={pack.roadmapDiagram} />
                </div>
              )}
            </div>
          ) : (
            /* Roadmap Workspace for remaining NCERT catalog chapters */
            <div className="space-y-6">
              {pack.roadmapDiagram && <DiagramRenderer diagram={pack.roadmapDiagram} />}
              {pack.steps.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Guided Study Path
                  </p>
                  <StepsWalkthrough steps={pack.steps} />
                </div>
              )}
            </div>
          )}

          {/* Active-Recall Self Check */}
          <CheckPromptList
            prompts={pack.checkPrompts}
            ratings={ratings}
            onRate={(id, c) => setRatings((prev) => ({ ...prev, [id]: c }))}
          />

          {/* Compact Next-Step Prompt to Flashcards & Quiz */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onTabChange('flashcards')}
              className="flex items-center justify-between gap-3 rounded-2xl border border-paper-border bg-paper/70 p-4 text-left hover:border-forest-border hover:bg-forest-tint/30 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-tint text-forest">
                  <Layers className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-ink">Practice Flashcards</p>
                  <p className="text-[11px] text-ink-muted">
                    {allFlashcards.length} flip cards ready · add your own
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted" />
            </button>
            <button
              type="button"
              onClick={() => onTabChange('quiz')}
              className="flex items-center justify-between gap-3 rounded-2xl border border-paper-border bg-paper/70 p-4 text-left hover:border-forest-border hover:bg-forest-tint/30 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ochre-tint text-ochre">
                  <Trophy className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-ink">
                    {pack.quiz.length > 0 ? 'Take Chapter Quiz' : 'Quiz & Self-Check'}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {pack.quiz.length > 0
                      ? quizBest
                        ? `Best score: ${quizBest.score}/${quizBest.total} · retry anytime`
                        : `${pack.quiz.length} scored questions`
                      : 'Generate 5 AI questions or check recall'}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted" />
            </button>
          </div>

          {/* Embedded YouTube preview strip inside Learn */}
          <VideoShelf
            topic={
              ncertEntry && !ncertEntry.isTitled
                ? `${chapter.bookTitle} ${chapter.title}`
                : chapter.title
            }
            standard={chapter.standard}
            subjectSlug={chapter.subjectSlug}
            chapterId={chapter.id}
            limit={3}
            heading={`Watch YouTube lessons · ${formatStandard(chapter.standard)}`}
            allowPin
            onVideoCountChange={setVideoCount}
          />
        </div>
      )}

      {/* ==================== TAB 2: FLASHCARDS ==================== */}
      {activeTab === 'flashcards' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Interactive Flashcards
              </h2>
              <p className="text-xs text-ink-muted">
                {allFlashcards.length} card{allFlashcards.length === 1 ? '' : 's'} ({customCards.length} custom saved in your browser). Click any card to flip.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCardForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-forest-border bg-white px-3 py-1.5 text-xs font-semibold text-forest hover:bg-forest-tint cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add card
              </button>
              {!isUntitledCatalog && (
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={() => handleGenerateAiPack(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                >
                  {generatingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Generate AI deck
                </button>
              )}
            </div>
          </div>

          {showCardForm && (
            <form
              onSubmit={handleAddCustomCard}
              className="rounded-2xl border border-paper-border bg-paper/70 p-4 space-y-2.5"
            >
              <p className="text-xs font-semibold text-ink">Create a custom revision card</p>
              <input
                type="text"
                required
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="Front (question, term, or formula name)"
                className="w-full rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs text-ink focus:border-forest focus:outline-none"
              />
              <textarea
                rows={2}
                required
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="Back (concise answer or definition)"
                className="w-full rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs text-ink focus:border-forest focus:outline-none resize-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={cardHint}
                  onChange={(e) => setCardHint(e.target.value)}
                  placeholder="Optional hint"
                  className="flex-1 min-w-[160px] rounded-xl border border-paper-strong bg-white px-3 py-1.5 text-xs text-ink focus:border-forest focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-4 py-1.5 text-xs font-semibold text-white hover:bg-forest-hover cursor-pointer"
                >
                  Save card
                </button>
              </div>
            </form>
          )}

          {allFlashcards.length > 0 && <FlashcardDeck cards={allFlashcards} />}

          {customCards.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-paper-border">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Your Custom Cards
              </p>
              <div className="space-y-1.5">
                {customCards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-paper-border bg-paper/50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{c.front}</p>
                      <p className="text-ink-secondary mt-0.5">{c.back}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomCards((prev) => prev.filter((x) => x.id !== c.id))
                      }
                      className="text-ink-muted hover:text-red-600 shrink-0 cursor-pointer"
                      title="Delete custom card"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: QUIZ ==================== */}
      {activeTab === 'quiz' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Chapter Quiz & Mastery Check
              </h2>
              <p className="text-xs text-ink-muted">
                {pack.quiz.length > 0
                  ? 'Answer all questions to save your score toward your student streak & accuracy.'
                  : 'Generate 5 AI-crafted multiple-choice questions for this chapter, or use the active-recall prompts below.'}
              </p>
            </div>
            {quizBest && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Trophy className="h-3.5 w-3.5" /> Best: {quizBest.score}/{quizBest.total}
              </span>
            )}
          </div>

          {quizSavedBanner && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {quizSavedBanner}
            </div>
          )}

          {pack.quiz.length > 0 ? (
            <div className="space-y-4">
              <QuizWidget
                key={`${pack.chapterId}-${pack.generatedAt}`}
                questions={pack.quiz}
                onComplete={handleQuizComplete}
              />
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {!isUntitledCatalog && (
                  <button
                    type="button"
                    disabled={generatingAi}
                    onClick={() => handleGenerateAiPack(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-forest-tint disabled:opacity-60 cursor-pointer"
                  >
                    {generatingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Generate 5 fresh AI questions
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAskTutor(chapter.title, 'quiz')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-forest hover:text-forest cursor-pointer"
                >
                  <MessageSquareText className="h-3.5 w-3.5" /> Practice deeper quiz in AI Tutor
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-forest-border bg-forest-tint/35 p-5 space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Build a scored quiz for “{chapter.title}”
                </p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Bookspark never fills quizzes with filler questions. Generate accurate,
                  syllabus-aligned MCQs with AI (free Gemini or Groq key in AI Keys), import the
                  official NCERT PDF, or launch a live quiz in AI Tutor.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {!isUntitledCatalog && (
                    <button
                      type="button"
                      disabled={generatingAi}
                      onClick={() => handleGenerateAiPack(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                    >
                      {generatingAi ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      Generate 5-Question AI Quiz
                    </button>
                  )}
                  {chapter.sourceUrl && /^https?:\/\//i.test(chapter.sourceUrl) && (
                    <button
                      type="button"
                      disabled={importing}
                      onClick={onImportOfficialPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-forest-border bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-forest-tint cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> Import Official PDF
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAskTutor(chapter.title, 'quiz')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-strong bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-forest hover:text-forest cursor-pointer"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" /> Start Quiz in Tutor
                  </button>
                </div>
              </div>
              <CheckPromptList
                prompts={pack.checkPrompts}
                ratings={ratings}
                onRate={(id, c) => setRatings((prev) => ({ ...prev, [id]: c }))}
              />
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: VIDEOS ==================== */}
      {activeTab === 'videos' && (
        <div className="space-y-4">
          <VideoShelf
            topic={
              ncertEntry && !ncertEntry.isTitled
                ? `${chapter.bookTitle} ${chapter.title}`
                : chapter.title
            }
            standard={chapter.standard}
            subjectSlug={chapter.subjectSlug}
            chapterId={chapter.id}
            limit={6}
            heading={`YouTube Videos · ${chapter.title}`}
            allowPin
            showSearchCards
            onVideoCountChange={setVideoCount}
          />
          <p className="text-[11.5px] leading-relaxed text-ink-muted">
            Tip: Verified lessons play directly inside Bookspark with privacy-enhanced embeds.
            Found a great teacher’s video on YouTube? Click <strong>“Add YouTube link”</strong>{' '}
            above to pin it right onto this chapter for everyone studying{' '}
            <span className="font-medium text-ink-secondary">{chapter.bookTitle}</span>.
          </p>
        </div>
      )}

      {/* ==================== TAB 5: NOTES ==================== */}
      {activeTab === 'notes' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">Chapter Notes</h2>
              <p className="text-xs text-ink-muted">
                Saved directly to your Bookspark Notebook under {chapter.title}.
              </p>
            </div>
            <Link
              href="/notes"
              className="text-xs font-semibold text-forest hover:underline inline-flex items-center gap-1"
            >
              All Notes <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <form
            onSubmit={handleSaveNote}
            className="rounded-2xl border border-paper-border bg-paper/70 p-4 space-y-2.5"
          >
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={`Title (e.g. ${chapter.title} — Key Formulas)`}
              className="w-full rounded-xl border border-paper-strong bg-white px-3 py-2 text-xs font-medium text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
            />
            <textarea
              rows={4}
              required
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write your summary, key definitions, mnemonics, or doubts to revisit before exams…"
              className="w-full rounded-xl border border-paper-strong bg-white p-3 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none resize-y"
            />
            <div className="flex items-center justify-between gap-2">
              {noteStatus ? (
                <span className="text-xs font-medium text-forest">{noteStatus}</span>
              ) : (
                <span className="text-[11px] text-ink-muted">
                  Also saved when you bookmark AI Tutor answers.
                </span>
              )}
              <button
                type="submit"
                disabled={noteSaving || !noteBody.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-50 cursor-pointer"
              >
                {noteSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <NotebookPen className="h-3.5 w-3.5" />
                )}
                Save note
              </button>
            </div>
          </form>

          {notesLoading ? (
            <div className="flex items-center gap-2 text-xs text-ink-muted py-4">
              <Loader2 className="h-4 w-4 animate-spin text-forest" /> Loading your notes…
            </div>
          ) : notes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-paper-strong px-4 py-6 text-center text-xs text-ink-muted">
              No notes saved for this chapter yet. Jot down your first takeaway above!
            </p>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <article
                  key={n.id}
                  className="rounded-2xl border border-paper-border bg-white p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{n.title}</h3>
                    <span className="text-[10.5px] text-ink-muted font-mono">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink-secondary">
                    {n.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Previous / Next NCERT chapter navigation */}
      {(prevSibling || nextSibling) && (
        <div className="grid gap-3 border-t border-paper-border pt-5 sm:grid-cols-2">
          {prevSibling ? (
            <Link
              href={`/subjects/${prevSibling.subjectSlug}/${prevSibling.curatedChapterId ?? prevSibling.dbId}`}
              className="flex items-center gap-3 rounded-2xl border border-paper-border bg-paper/60 p-3.5 transition hover:border-forest-border hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-ink-muted" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Previous · {prevSibling.labelKind} {prevSibling.chapterNumber}
                </p>
                <p className="truncate text-xs font-semibold text-ink">{prevSibling.title}</p>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {nextSibling && (
            <Link
              href={`/subjects/${nextSibling.subjectSlug}/${nextSibling.curatedChapterId ?? nextSibling.dbId}`}
              className="flex items-center justify-end gap-3 rounded-2xl border border-paper-border bg-paper/60 p-3.5 text-right transition hover:border-forest-border hover:bg-white"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Next · {nextSibling.labelKind} {nextSibling.chapterNumber}
                </p>
                <p className="truncate text-xs font-semibold text-ink">{nextSibling.title}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
