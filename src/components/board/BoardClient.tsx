'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Layers,
  Loader2,
  MousePointer2,
  Pause,
  PenTool,
  Play,
  Presentation,
  RotateCcw,
  Sparkles,
  Square,
  Undo2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BoardLayout,
  BoardNodeElement,
  BoardTheme,
  ConceptBoard,
  SubjectSlug,
} from '@/types';
import { useUser } from '@/components/UserContext';
import { ALL_STANDARDS, formatStandard } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta } from '@/lib/subjects';
import { cn } from '@/lib/utils';
import {
  BOARD_THEMES,
  ConceptBoardCanvas,
  type ConceptBoardCanvasHandle,
} from './ConceptBoardCanvas';
import { VideoShelf } from '@/components/VideoShelf';

interface ChapterSuggestion {
  id: string;
  title: string;
  standard: number;
  subjectSlug: SubjectSlug;
  summary: string;
}

const LAYOUT_OPTIONS: Array<{ id: BoardLayout | 'auto'; label: string }> = [
  { id: 'auto', label: 'Auto layout' },
  { id: 'big-picture', label: 'Big Picture' },
  { id: 'flow', label: 'Flow' },
  { id: 'cycle', label: 'Cycle' },
  { id: 'breakdown', label: 'Breakdown' },
];

const THEME_OPTIONS: Array<{ id: BoardTheme; label: string; swatch: string }> = [
  { id: 'chalkboard', label: 'Chalk', swatch: '#13302B' },
  { id: 'whiteboard', label: 'White', swatch: '#FFFFFF' },
  { id: 'paper', label: 'Paper', swatch: '#FAF5E8' },
];

const INK_SWATCHES: Record<BoardTheme, Array<{ label: string; color: string }>> = {
  chalkboard: [
    { label: 'White chalk', color: '#FAF6EB' },
    { label: 'Yellow chalk', color: '#F6D06B' },
    { label: 'Mint chalk', color: '#8EE0CA' },
    { label: 'Coral chalk', color: '#F79AA6' },
  ],
  whiteboard: [
    { label: 'Forest marker', color: '#14534B' },
    { label: 'Amber marker', color: '#C26D0E' },
    { label: 'Blue marker', color: '#234B8A' },
    { label: 'Rose marker', color: '#B22B40' },
  ],
  paper: [
    { label: 'Charcoal ink', color: '#1B1F23' },
    { label: 'Forest ink', color: '#14534B' },
    { label: 'Ochre ink', color: '#B86E14' },
    { label: 'Crimson ink', color: '#A62B3A' },
  ],
};

const CLASSIC_TOPICS = [
  'Photosynthesis',
  'Water Cycle',
  'Plant vs Animal Cell',
  'Pythagoras Theorem',
];

export function BoardClient() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const canvasRef = useRef<ConceptBoardCanvasHandle | null>(null);
  const autoRanRef = useRef(false);

  const [topic, setTopic] = useState('');
  const [standard, setStandard] = useState<number>(user.standard);
  const [subjectSlug, setSubjectSlug] = useState<SubjectSlug | 'all'>('all');
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [layoutHint, setLayoutHint] = useState<BoardLayout | 'auto'>('auto');
  const [includeOtherStandards, setIncludeOtherStandards] = useState(true);

  const [theme, setTheme] = useState<BoardTheme>('chalkboard');
  const [drawMode, setDrawMode] = useState(false);
  const [inkColor, setInkColor] = useState(BOARD_THEMES.chalkboard.defaultInk);
  const [strokeCount, setStrokeCount] = useState(0);
  const [zoom, setZoom] = useState(1);

  const [board, setBoard] = useState<ConceptBoard | null>(null);
  const [visibleStep, setVisibleStep] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [selectedNode, setSelectedNode] = useState<BoardNodeElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [suggestions, setSuggestions] = useState<ChapterSuggestion[]>([]);
  const [recentBoards, setRecentBoards] = useState<Array<{ topic: string; title: string }>>([]);

  // Load curated + uploaded chapter starters for the student's class
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/textbooks?standard=${user.standard}`, {
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.chapters) return;
        setSuggestions((data.chapters as ChapterSuggestion[]).slice(0, 6));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user.standard]);

  // Keep default pen color legible whenever the user flips board surfaces
  function handleThemeChange(next: BoardTheme) {
    setTheme(next);
    setInkColor(BOARD_THEMES[next].defaultInk);
  }

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => stopSpeech, [stopSpeech]);

  const generateBoard = useCallback(
    async (opts: {
      topicText: string;
      std?: number;
      subj?: SubjectSlug | 'all';
      chapId?: string;
      layout?: BoardLayout | 'auto';
      allStds?: boolean;
    }) => {
      const cleaned = opts.topicText.trim();
      if (cleaned.length < 2) {
        setError('Type a concept (for example: Photosynthesis or Solar System) to sketch it.');
        return;
      }
      stopSpeech();
      setPlaying(false);
      setLoading(true);
      setError(null);
      setSelectedNode(null);
      setSaved(false);
      setZoom(1);

      try {
        const res = await fetch('/api/board/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            topic: cleaned,
            standardOverride: opts.std ?? standard,
            subjectSlug: opts.subj ?? subjectSlug,
            chapterId: opts.chapId,
            includeOtherStandards: opts.allStds ?? includeOtherStandards,
            layoutHint: opts.layout ?? layoutHint,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          board?: ConceptBoard;
          error?: string;
        };
        if (!res.ok || !data.board) {
          throw new Error(data.error || `Could not generate AI board (HTTP ${res.status})`);
        }
        setBoard(data.board);
        setTopic(cleaned);
        // Start with Step 1 and gently play through like a teacher drawing!
        setVisibleStep(1);
        setPlaying(data.board.steps.length > 1);
        setRecentBoards((prev) => {
          const filtered = prev.filter((b) => b.title !== data.board!.title);
          return [{ topic: cleaned, title: data.board!.title }, ...filtered].slice(0, 5);
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to sketch the board.');
      } finally {
        setLoading(false);
      }
    },
    [standard, subjectSlug, includeOtherStandards, layoutHint, stopSpeech]
  );

  // Auto-sketch when navigated from Tutor / Chapter Reader with ?topic=...
  useEffect(() => {
    if (autoRanRef.current) return;
    const qTopic = searchParams.get('topic')?.trim();
    const qChapter = searchParams.get('chapter')?.trim() || undefined;
    const qSubj = (searchParams.get('subject')?.trim() as SubjectSlug) || 'all';
    const qStdRaw = searchParams.get('standard');
    const qStd = qStdRaw ? Math.max(1, Math.min(12, parseInt(qStdRaw, 10) || user.standard)) : user.standard;

    if (qTopic) {
      autoRanRef.current = true;
      setTopic(qTopic);
      setChapterId(qChapter);
      setSubjectSlug(qSubj);
      setStandard(qStd);
      generateBoard({
        topicText: qTopic,
        std: qStd,
        subj: qSubj,
        chapId: qChapter,
      });
    }
  }, [searchParams, user.standard, generateBoard]);

  // Auto-play teacher walkthrough timer
  useEffect(() => {
    if (!playing || !board) return;
    const maxStep = board.steps.length;
    if (visibleStep >= maxStep) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleStep((s) => Math.min(maxStep, s + 1));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [playing, visibleStep, board]);

  const activeStepObj = useMemo(() => {
    if (!board) return null;
    return board.steps.find((s) => s.step === visibleStep) ?? board.steps[board.steps.length - 1];
  }, [board, visibleStep]);

  function toggleSpeakCurrent() {
    if (!activeStepObj || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(
      `${activeStepObj.title}. ${activeStepObj.narration}`
    );
    utt.rate = 0.98;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  }

  async function handleSaveToNotes() {
    if (!board || saved || saving) return;
    setSaving(true);
    try {
      const contentParts = [
        `Rough idea: ${board.oneLiner}`,
        ...board.steps.map((s) => `${s.title}: ${s.narration}`),
        board.roughAnalogy ? `Think of it like: ${board.roughAnalogy}` : '',
        board.formula ? `Key formula / rule: ${board.formula}` : '',
        board.commonMistake
          ? `Watch out: Not “${board.commonMistake.myth}” — ${board.commonMistake.truth}`
          : '',
      ].filter(Boolean);

      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          title: `AI Board: ${board.title}`,
          subjectSlug: board.subjectSlug,
          standard: board.standard,
          chapterId: board.citations[0]?.chapterId,
          chapterTitle: board.citations[0]?.chapterTitle,
          mode: 'diagram',
          content: contentParts.join('\n\n'),
          keyTakeaways: [board.bottomLine, ...board.steps.map((s) => s.takeaway)].slice(0, 4),
          citations: board.citations,
        }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setChapterId(undefined);
    generateBoard({ topicText: topic, chapId: undefined });
  }

  function handleLayoutSwitch(next: BoardLayout | 'auto') {
    setLayoutHint(next);
    if (board) {
      generateBoard({ topicText: board.topic, layout: next, chapId: chapterId });
    }
  }

  function handleStandardSwitch(next: number) {
    setStandard(next);
    if (board) {
      generateBoard({ topicText: board.topic, std: next, chapId: chapterId });
    }
  }

  const maxStep = board?.steps.length ?? 4;

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col bg-paper lg:min-h-screen">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-20 border-b border-paper-border bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-forest text-white shadow-soft">
                <Presentation className="h-4 w-4" />
              </span>
              <div>
                <h1 className="font-serif text-lg font-semibold leading-tight text-ink">
                  AI Concept Board
                </h1>
                <p className="text-[11px] text-ink-muted">
                  Step-by-step rough board sketches to grasp the big idea fast
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-1 items-center gap-2 rounded-2xl border border-paper-strong bg-paper p-1.5 focus-within:border-forest focus-within:bg-white focus-within:ring-2 focus-within:ring-forest/15 lg:max-w-2xl"
            >
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Type any concept… e.g. Photosynthesis, Our Solar System, Pythagoras"
                className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Sketching…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Sketch Board
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Secondary compact toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={standard}
                onChange={(e) => handleStandardSwitch(parseInt(e.target.value, 10))}
                aria-label="Student standard"
                className="rounded-lg border border-paper-border bg-paper px-2.5 py-1 text-xs font-semibold text-ink focus:border-forest focus:outline-none"
              >
                {ALL_STANDARDS.map((s) => (
                  <option key={s} value={s}>
                    {formatStandard(s)}
                  </option>
                ))}
              </select>

              <select
                value={subjectSlug}
                onChange={(e) => setSubjectSlug(e.target.value as SubjectSlug | 'all')}
                aria-label="Subject filter"
                className="rounded-lg border border-paper-border bg-paper px-2.5 py-1 text-xs font-medium text-ink focus:border-forest focus:outline-none"
              >
                <option value="all">All subjects</option>
                {ALL_SUBJECT_SLUGS.map((slug) => (
                  <option key={slug} value={slug}>
                    {getSubjectMeta(slug).name}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-0.5 rounded-lg border border-paper-border bg-paper p-0.5">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleLayoutSwitch(opt.id)}
                    className={cn(
                      'rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                      layoutHint === opt.id
                        ? 'bg-white font-semibold text-forest shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-secondary">
                <input
                  type="checkbox"
                  checked={includeOtherStandards}
                  onChange={(e) => setIncludeOtherStandards(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-paper-strong accent-forest"
                />
                Search all classes
              </label>

              {chapterId && (
                <button
                  type="button"
                  onClick={() => setChapterId(undefined)}
                  className="inline-flex items-center gap-1 rounded-full bg-forest-tint px-2.5 py-0.5 text-[11px] font-semibold text-forest hover:bg-forest/15"
                >
                  Chapter pinned <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Surface Switcher */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper p-0.5">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleThemeChange(t.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                    theme === t.id
                      ? 'bg-white font-semibold text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.swatch }}
                  />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Board Stage */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!board ? (
          /* Inviting First-Visit Chalkboard Landing */
          <div
            className="flex flex-1 flex-col items-center justify-center rounded-3xl border-2 p-6 text-center shadow-card sm:p-12"
            style={{
              backgroundColor: BOARD_THEMES[theme].bg,
              borderColor: BOARD_THEMES[theme].frame,
              color: BOARD_THEMES[theme].title,
              boxShadow:
                theme === 'chalkboard'
                  ? 'inset 0 0 90px rgba(0,0,0,0.34), 0 10px 28px rgba(15,32,29,0.14)'
                  : undefined,
            }}
          >
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest ring-1',
                theme === 'chalkboard'
                  ? 'bg-white/10 text-amber-300 ring-white/15'
                  : 'bg-forest-tint text-forest ring-forest/20'
              )}
            >
              <Layers className="h-3.5 w-3.5" /> Interactive Classroom Board
            </span>
            <h2 className="mt-4 max-w-xl font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              See the rough idea before diving into the details
            </h2>
            <p
              className="mt-2.5 max-w-lg text-sm leading-relaxed"
              style={{ color: BOARD_THEMES[theme].subtitle }}
            >
              Pick a topic below or type anything above. Bookspark sketches a 4-step concept board
              from your textbooks with an everyday analogy, formula, and common-mistake sticky note
              — and you can even doodle on top.
            </p>

            {/* Student's own class starters */}
            <div className="mt-7 w-full max-w-3xl space-y-4">
              {suggestions.length > 0 && (
                <div>
                  <p
                    className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-widest opacity-80"
                    style={{ color: BOARD_THEMES[theme].subtitle }}
                  >
                    From your {formatStandard(user.standard)} shelf
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {suggestions.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setChapterId(ch.id);
                          setSubjectSlug(ch.subjectSlug);
                          setStandard(ch.standard);
                          generateBoard({
                            topicText: ch.title,
                            std: ch.standard,
                            subj: ch.subjectSlug,
                            chapId: ch.id,
                          });
                        }}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition',
                          theme === 'chalkboard'
                            ? 'border-white/20 bg-white/10 text-white hover:border-emerald-300/60 hover:bg-white/15'
                            : 'border-paper-strong bg-white/90 text-ink hover:border-forest hover:text-forest'
                        )}
                      >
                        <BookOpen className="h-3.5 w-3.5 opacity-80" />
                        <span>{ch.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p
                  className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-widest opacity-80"
                  style={{ color: BOARD_THEMES[theme].subtitle }}
                >
                  Popular rough boards
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {CLASSIC_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        generateBoard({
                          topicText: t,
                          std: standard,
                          subj: 'all',
                          allStds: true,
                        })
                      }
                      className={cn(
                        'rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                        theme === 'chalkboard'
                          ? 'border-amber-300/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                          : 'border-ochre/30 bg-ochre-tint/70 text-ochre hover:bg-ochre-tint'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Action strip above canvas */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                    board.grounded
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  )}
                >
                  <Sparkles className="h-3 w-3" />
                  {board.grounded ? 'Textbook-grounded' : 'Starter template'}
                </span>
                <span className="font-mono text-[11px] text-ink-muted">{board.engineLabel}</span>
                {recentBoards.length > 1 && (
                  <div className="ml-2 hidden items-center gap-1 xl:flex">
                    <span className="text-[11px] text-ink-muted">Recent:</span>
                    {recentBoards.slice(1, 4).map((rb) => (
                      <button
                        key={rb.title}
                        type="button"
                        onClick={() => generateBoard({ topicText: rb.topic })}
                        className="max-w-[140px] truncate rounded-full border border-paper-border bg-white px-2.5 py-0.5 text-[11px] text-ink-secondary hover:border-forest hover:text-forest"
                      >
                        {rb.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Draw + Zoom + Save + Export */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center rounded-xl border border-paper-border bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setDrawMode(false)}
                    title="Explore & click boxes"
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                      !drawMode ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
                    )}
                  >
                    <MousePointer2 className="h-3.5 w-3.5" /> Explore
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawMode(true);
                      setSelectedNode(null);
                    }}
                    title="Sketch your own notes on the board"
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                      drawMode ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
                    )}
                  >
                    <PenTool className="h-3.5 w-3.5" /> Draw
                  </button>
                </div>

                {drawMode && (
                  <div className="inline-flex items-center gap-1 rounded-xl border border-paper-border bg-white px-2 py-1">
                    {INK_SWATCHES[theme].map((sw) => (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        aria-label={sw.label}
                        onClick={() => setInkColor(sw.color)}
                        className={cn(
                          'h-4 w-4 rounded-full border transition',
                          inkColor === sw.color
                            ? 'scale-110 ring-2 ring-forest ring-offset-1'
                            : 'border-black/25'
                        )}
                        style={{ backgroundColor: sw.color }}
                      />
                    ))}
                    <button
                      type="button"
                      disabled={strokeCount === 0}
                      onClick={() => canvasRef.current?.undoStroke()}
                      title="Undo stroke"
                      className="ml-1 rounded p-1 text-ink-muted hover:bg-paper-linen hover:text-ink disabled:opacity-40"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={strokeCount === 0}
                      onClick={() => canvasRef.current?.clearStrokes()}
                      title="Clear doodles"
                      className="rounded p-1 text-ink-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="hidden items-center rounded-xl border border-paper-border bg-white p-0.5 sm:inline-flex">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.15) * 100) / 100))}
                    title="Zoom out"
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-paper-linen"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="px-1.5 font-mono text-[11px] font-medium text-ink-secondary hover:text-ink"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.15) * 100) / 100))}
                    title="Zoom in"
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-paper-linen"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveToNotes}
                  disabled={saving || saved}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                    saved
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-paper-border bg-white text-ink hover:border-forest hover:text-forest'
                  )}
                >
                  {saved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5" /> Saved
                    </>
                  ) : saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" /> Save note
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    canvasRef.current?.exportPng(
                      `bookspark-board-${board.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-border bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
                >
                  <Download className="h-3.5 w-3.5" /> PNG
                </button>
              </div>
            </div>

            {/* Interactive Canvas + Optional Floating Node Inspector */}
            <div className="relative overflow-auto rounded-2xl">
              <div
                className="mx-auto transition-[width] duration-150"
                style={{ width: `${zoom * 100}%`, minWidth: zoom > 1 ? `${zoom * 900}px` : undefined }}
              >
                <ConceptBoardCanvas
                  ref={canvasRef}
                  board={board}
                  theme={theme}
                  visibleStep={visibleStep}
                  selectedId={selectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                  drawMode={drawMode}
                  inkColor={inkColor}
                  onStrokeCountChange={setStrokeCount}
                />
              </div>

              {selectedNode && !drawMode && (
                <div className="mt-2 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-forest/25 bg-white p-4 shadow-card sm:absolute sm:bottom-4 sm:left-4 sm:right-auto sm:mt-0 sm:max-w-md">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-forest">
                      {selectedNode.eyebrow || 'Board Note'}
                    </p>
                    <p className="font-serif text-base font-semibold text-ink">
                      {selectedNode.kind === 'sticky' ? 'Closer look' : selectedNode.label}
                    </p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {selectedNode.detail}
                    </p>
                    <div className="pt-1.5">
                      <Link
                        href={`/tutor?prompt=${encodeURIComponent(
                          `Explain “${selectedNode.kind === 'sticky' ? board.title : selectedNode.label}” in simple words for ${formatStandard(board.standard)}.`
                        )}&subject=${board.subjectSlug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                      >
                        Ask AI Tutor about this <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNode(null)}
                    aria-label="Close note"
                    className="rounded-lg p-1 text-ink-muted hover:bg-paper-linen hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Teacher Step-by-Step Walkthrough Panel */}
            <section className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (visibleStep >= maxStep) {
                        setVisibleStep(1);
                        setPlaying(true);
                      } else {
                        setPlaying((p) => !p);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-soft hover:bg-forest-hover"
                  >
                    {playing ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </>
                    ) : visibleStep >= maxStep ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Replay
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Play
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={visibleStep <= 1}
                    onClick={() => {
                      setPlaying(false);
                      setVisibleStep((s) => Math.max(1, s - 1));
                    }}
                    aria-label="Previous step"
                    className="rounded-xl border border-paper-border bg-paper p-2 text-ink hover:bg-paper-linen disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={visibleStep >= maxStep}
                    onClick={() => {
                      setPlaying(false);
                      setVisibleStep((s) => Math.min(maxStep, s + 1));
                    }}
                    aria-label="Next step"
                    className="rounded-xl border border-paper-border bg-paper p-2 text-ink hover:bg-paper-linen disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  <div className="ml-1 flex flex-wrap gap-1">
                    {board.steps.map((st) => (
                      <button
                        key={st.step}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setVisibleStep(st.step);
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium transition',
                          visibleStep === st.step
                            ? 'border-forest bg-forest-tint font-semibold text-forest'
                            : st.step < visibleStep
                              ? 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border'
                              : 'border-paper-border bg-white text-ink-muted hover:text-ink'
                        )}
                      >
                        {st.step}. {st.shortTitle}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {visibleStep < maxStep && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setVisibleStep(maxStep);
                      }}
                      className="rounded-xl border border-paper-border bg-paper px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink"
                    >
                      Show all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleSpeakCurrent}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                      speaking
                        ? 'border-forest bg-forest-tint text-forest'
                        : 'border-paper-border bg-paper text-ink-secondary hover:text-ink'
                    )}
                  >
                    {speaking ? (
                      <>
                        <Square className="h-3 w-3 fill-current" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Read aloud
                      </>
                    )}
                  </button>
                </div>
              </div>

              {activeStepObj && (
                <div className="mt-3.5 rounded-xl border border-paper-border bg-paper/60 px-4 py-3">
                  <p className="text-xs font-bold text-forest">{activeStepObj.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">{activeStepObj.narration}</p>
                </div>
              )}

              {/* Citations + Follow-ups + Deep Dive */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-paper-border pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {board.citations.length > 0 ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
                        <BookOpen className="h-3.5 w-3.5" /> Sources:
                      </span>
                      {board.citations.map((c) => (
                        <Link
                          key={c.chunkId}
                          href={`/subjects/${c.subjectSlug}/${c.chapterId}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper-linen/70 px-2.5 py-1 text-[11px] text-ink-secondary hover:border-forest hover:text-forest"
                        >
                          <span className="font-mono font-bold text-forest">[{c.index}]</span>
                          <span className="max-w-[160px] truncate">{c.chapterTitle}</span>
                          <span className="text-ink-muted">· Cl.{c.standard} · p.{c.page}</span>
                        </Link>
                      ))}
                    </>
                  ) : (
                    <Link
                      href="/library"
                      className="text-xs font-semibold text-forest hover:underline"
                    >
                      + Upload a textbook or URL on this topic
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {board.followUps.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => generateBoard({ topicText: f, chapId: undefined })}
                      className="rounded-full border border-paper-strong bg-white px-3 py-1 text-xs text-ink-secondary hover:border-forest hover:text-forest"
                    >
                      Sketch: {f}
                    </button>
                  ))}
                  <Link
                    href={`/tutor?prompt=${encodeURIComponent(
                      `Explain ${board.title} in full detail for ${formatStandard(board.standard)}.`
                    )}&subject=${board.subjectSlug}${board.citations[0] ? `&chapter=${board.citations[0].chapterId}` : ''}`}
                    className="inline-flex items-center gap-1 rounded-full bg-forest-tint px-3.5 py-1 text-xs font-semibold text-forest hover:bg-forest hover:text-white"
                  >
                    Deep-dive in AI Tutor <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Relevant YouTube Videos for this Concept */}
            <VideoShelf
              topic={board.grounded ? board.title : board.topic}
              standard={board.standard}
              subjectSlug={board.subjectSlug}
              chapterId={board.citations[0]?.chapterId}
              limit={3}
              heading="Watch & Reinforce on YouTube"
            />
          </>
        )}
      </div>
    </div>
  );
}
