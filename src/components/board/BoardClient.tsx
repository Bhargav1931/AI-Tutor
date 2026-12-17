'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  Highlighter,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Network,
  Pause,
  PenTool,
  Play,
  Presentation,
  Redo2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Volume2,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BoardArrowElement,
  BoardLayout,
  BoardNodeElement,
  BoardTheme,
  ConceptBoard,
  SubjectSlug,
} from '@/types';
import { useUser } from '@/components/UserContext';
import { ALL_STANDARDS, formatStandard } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta } from '@/lib/subjects';
import {
  getNcertBooksWithChapters,
  NCERT_TOTAL_CHAPTERS,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import { cn } from '@/lib/utils';
import {
  BOARD_THEMES,
  ConceptBoardCanvas,
  type ConceptBoardCanvasHandle,
  type DrawTool,
  type StrokeSize,
} from './ConceptBoardCanvas';
const VideoShelf = dynamic(
  () => import('@/components/VideoShelf').then((m) => m.VideoShelf),
  { ssr: false }
);
const NcertPortalBrowser = dynamic(
  () => import('@/components/NcertPortalBrowser').then((m) => m.NcertPortalBrowser),
  { ssr: false }
);

interface ChapterSuggestion {
  id: string;
  title: string;
  standard: number;
  subjectSlug: SubjectSlug;
  summary: string;
}

const LAYOUT_OPTIONS: Array<{
  id: BoardLayout;
  label: string;
  hint: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'big-picture', label: 'Mind Map', hint: 'Core idea in center with branches', Icon: Network },
  { id: 'flow', label: 'Flow', hint: 'Step-by-step cause and effect', Icon: Workflow },
  { id: 'cycle', label: 'Cycle', hint: 'Repeating loop of stages', Icon: RefreshCw },
  { id: 'breakdown', label: 'Tree', hint: 'Top concept broken into parts', Icon: GitBranch },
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

export function BoardClient() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const canvasRef = useRef<ConceptBoardCanvasHandle | null>(null);
  const autoRanRef = useRef(false);

  const [topic, setTopic] = useState('');
  const [standard, setStandard] = useState<number>(user.standard);
  const [subjectSlug, setSubjectSlug] = useState<SubjectSlug | 'all'>('all');
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [includeOtherStandards, setIncludeOtherStandards] = useState(true);

  const [theme, setTheme] = useState<BoardTheme>('chalkboard');
  const [drawMode, setDrawMode] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawTool>('pen');
  const [strokeSize, setStrokeSize] = useState<StrokeSize>('md');
  const [inkColor, setInkColor] = useState(BOARD_THEMES.chalkboard.defaultInk);
  const [historyInfo, setHistoryInfo] = useState({ canUndo: false, canRedo: false, count: 0 });
  const [zoom, setZoom] = useState(1);
  const [focusMode, setFocusMode] = useState(false);
  const [recallMode, setRecallMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [autoNarrate, setAutoNarrate] = useState(false);
  const [ncertPickerOpen, setNcertPickerOpen] = useState(false);
  const [importingNcert, setImportingNcert] = useState(false);
  const [importNcertErr, setImportNcertErr] = useState<string | null>(null);
  const [copiedFormula, setCopiedFormula] = useState(false);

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

  // Quick official NCERT chapter pills for the currently selected standard
  const ncertQuickPicks = useMemo(() => {
    const books = getNcertBooksWithChapters({
      standard,
      subjectSlug,
      medium: 'English',
    });
    const picks: NcertChapterEntry[] = [];
    for (const b of books) {
      for (const ch of b.chapters) {
        if (ch.isTitled) picks.push(ch);
        if (picks.length >= 24) break;
      }
      if (picks.length >= 24) break;
    }
    return picks.slice(0, 6);
  }, [standard, subjectSlug]);

  // Load curated + uploaded chapter starters for the selected class
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/textbooks?standard=${standard}`, {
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
  }, [standard]);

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
      allStds?: boolean;
      layout?: BoardLayout | 'auto';
      startAtEnd?: boolean;
    }) => {
      const cleaned = opts.topicText.trim();
      if (cleaned.length < 2) {
        setError('Enter a concept name to sketch.');
        return;
      }
      stopSpeech();
      setPlaying(false);
      setLoading(true);
      setError(null);
      setImportNcertErr(null);
      setSelectedNode(null);
      setSaved(false);
      setRecallMode(false);
      setRevealedIds(new Set());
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
            layoutHint: opts.layout ?? 'auto',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          board?: ConceptBoard;
          error?: string;
        };
        if (!res.ok || !data.board) {
          throw new Error(data.error || `Could not generate board (HTTP ${res.status})`);
        }
        setBoard(data.board);
        setTopic(cleaned);
        if (opts.startAtEnd) {
          setVisibleStep(Math.max(1, data.board.steps.length));
          setPlaying(false);
        } else {
          setVisibleStep(1);
          setPlaying(data.board.grounded && data.board.steps.length > 1);
        }
        if (data.board.grounded) {
          setRecentBoards((prev) => {
            const filtered = prev.filter((b) => b.title !== data.board!.title);
            return [{ topic: cleaned, title: data.board!.title }, ...filtered].slice(0, 4);
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to sketch the board.');
      } finally {
        setLoading(false);
      }
    },
    [standard, subjectSlug, includeOtherStandards, stopSpeech]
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

  const activeStepObj = useMemo(() => {
    if (!board) return null;
    return board.steps.find((s) => s.step === visibleStep) ?? board.steps[board.steps.length - 1];
  }, [board, visibleStep]);

  // Auto-play teacher walkthrough (timer-driven OR voice-synced when autoNarrate is enabled)
  useEffect(() => {
    if (!playing || !board) return;
    const total = board.steps.length;
    const stepData = board.steps.find((s) => s.step === visibleStep);

    if (
      autoNarrate &&
      stepData &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      let cancelled = false;
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(`${stepData.title}. ${stepData.narration}`);
      utt.rate = 0.98;
      utt.onend = () => {
        if (cancelled) return;
        setSpeaking(false);
        if (visibleStep < total) {
          setVisibleStep((s) => Math.min(total, s + 1));
        } else {
          setPlaying(false);
        }
      };
      utt.onerror = () => {
        if (cancelled) return;
        setSpeaking(false);
        setPlaying(false);
      };
      setSpeaking(true);
      window.speechSynthesis.speak(utt);
      return () => {
        cancelled = true;
        window.speechSynthesis.cancel();
        setSpeaking(false);
      };
    }

    if (visibleStep >= total) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleStep((s) => Math.min(total, s + 1));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [playing, visibleStep, board, autoNarrate]);

  // Count how many cards are masked in Active Recall mode
  const recallableIds = useMemo(() => {
    if (!board) return [] as string[];
    return board.elements
      .filter(
        (el): el is BoardNodeElement =>
          el.kind !== 'arrow' &&
          el.step <= visibleStep &&
          (el.kind === 'sticky' ||
            el.kind === 'formula' ||
            el.kind === 'banner' ||
            (el.kind === 'box' && Boolean(el.sublabel)))
      )
      .map((el) => el.id);
  }, [board, visibleStep]);

  const revealedCount = useMemo(
    () => recallableIds.filter((id) => revealedIds.has(id)).length,
    [recallableIds, revealedIds]
  );

  // Connected nodes for the currently selected node in the inspector
  const selectedConnections = useMemo(() => {
    if (!board || !selectedNode) return { incoming: [] as Array<{ node: BoardNodeElement; label?: string }>, outgoing: [] as Array<{ node: BoardNodeElement; label?: string }> };
    const nodeMap = new Map<string, BoardNodeElement>();
    const arrows: BoardArrowElement[] = [];
    for (const el of board.elements) {
      if (el.step > visibleStep) continue;
      if (el.kind === 'arrow') arrows.push(el);
      else nodeMap.set(el.id, el);
    }
    const incoming: Array<{ node: BoardNodeElement; label?: string }> = [];
    const outgoing: Array<{ node: BoardNodeElement; label?: string }> = [];
    for (const ar of arrows) {
      if (ar.toId === selectedNode.id && ar.fromId && nodeMap.has(ar.fromId)) {
        incoming.push({ node: nodeMap.get(ar.fromId)!, label: ar.label });
      }
      if (ar.fromId === selectedNode.id && ar.toId && nodeMap.has(ar.toId)) {
        outgoing.push({ node: nodeMap.get(ar.toId)!, label: ar.label });
      }
    }
    return { incoming, outgoing };
  }, [board, selectedNode, visibleStep]);

  // Keyboard shortcuts: Left/Right step, Space play/pause, R recall, F focus, Esc close
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        if (ncertPickerOpen) setNcertPickerOpen(false);
        else if (focusMode) setFocusMode(false);
        else if (selectedNode) setSelectedNode(null);
        return;
      }
      if (!board || !board.grounded) return;
      const total = board.steps.length || 1;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setVisibleStep((s) => Math.min(total, s + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setVisibleStep((s) => Math.max(1, s - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        if (visibleStep >= total) {
          setVisibleStep(1);
          setPlaying(true);
        } else {
          setPlaying((p) => !p);
        }
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setRecallMode((prev) => {
          const next = !prev;
          if (next) {
            setVisibleStep(total);
            setPlaying(false);
            setDrawMode(false);
            setRevealedIds(new Set());
          }
          return next;
        });
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusMode((f) => !f);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [board, visibleStep, focusMode, ncertPickerOpen, selectedNode]);

  function handleToggleReveal(id: string) {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function handleToggleRecall() {
    if (!board) return;
    setRecallMode((prev) => {
      const next = !prev;
      if (next) {
        setVisibleStep(Math.max(1, board.steps.length));
        setPlaying(false);
        setDrawMode(false);
        setSelectedNode(null);
        setRevealedIds(new Set());
      }
      return next;
    });
  }

  function handleLayoutSwitch(nextLayout: BoardLayout) {
    if (!board || loading || board.layout === nextLayout) return;
    generateBoard({
      topicText: board.topic,
      std: board.standard,
      subj: board.subjectSlug,
      chapId: chapterId,
      layout: nextLayout,
      startAtEnd: true,
    });
  }

  function handlePickNcertChapter(ch: NcertChapterEntry) {
    setNcertPickerOpen(false);
    setStandard(ch.standard);
    setSubjectSlug(ch.subjectSlug);
    setChapterId(ch.curatedChapterId);
    generateBoard({
      topicText: ch.isTitled ? ch.title : `${ch.bookTitle} ${ch.title}`,
      std: ch.standard,
      subj: ch.subjectSlug,
      chapId: ch.curatedChapterId,
    });
  }

  async function handleImportNcertSource() {
    if (!board?.ncertSource || importingNcert) return;
    const src = board.ncertSource;
    setImportingNcert(true);
    setImportNcertErr(null);
    try {
      const res = await fetch('/api/textbooks/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          url: src.pdfUrl,
          title: `Ch. ${src.chapterNumber}: ${board.title}`,
          bookTitle: `${src.bookTitle} (NCERT Class ${board.standard})`,
          subjectSlug: board.subjectSlug === 'all' ? 'science' : board.subjectSlug,
          standard: board.standard,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        chapter?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.chapter) {
        throw new Error(data.error || `Could not import PDF (HTTP ${res.status})`);
      }
      setChapterId(data.chapter.id);
      await generateBoard({
        topicText: board.title,
        std: board.standard,
        subj: board.subjectSlug,
        chapId: data.chapter.id,
        layout: board.layout,
      });
    } catch (err) {
      setImportNcertErr(
        err instanceof Error ? err.message : 'Could not fetch PDF from ncert.nic.in.'
      );
    } finally {
      setImportingNcert(false);
    }
  }

  function handleCopyFormula(text: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedFormula(true);
        window.setTimeout(() => setCopiedFormula(false), 1800);
      })
      .catch(() => undefined);
  }

  const handleHistoryChange = useCallback(
    (info: { canUndo: boolean; canRedo: boolean; count: number }) => {
      setHistoryInfo(info);
    },
    []
  );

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
                  Concept Board
                </h1>
                <p className="text-[11px] text-ink-muted">
                  Visual overview built from your textbooks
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

              <button
                type="button"
                onClick={() => setNcertPickerOpen(true)}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-forest-border bg-forest-tint/50 px-2.5 py-1 text-[11px] font-semibold text-forest transition hover:bg-forest hover:text-white"
              >
                <Globe className="h-3 w-3" /> Browse NCERT (1–12)
              </button>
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
            <h2 className="mt-4 max-w-xl font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Pick a chapter or enter a concept
            </h2>
            <p
              className="mt-2 max-w-md text-sm leading-relaxed"
              style={{ color: BOARD_THEMES[theme].subtitle }}
            >
              Sketches key ideas, formulas, and terms directly from your loaded textbooks.
            </p>

            {/* Student's own class starters */}
            {suggestions.length > 0 && (
              <div className="mt-6 w-full max-w-3xl">
                <p
                  className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-widest opacity-80"
                  style={{ color: BOARD_THEMES[theme].subtitle }}
                >
                  {formatStandard(standard)} interactive chapters (full citations)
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

            {ncertQuickPicks.length > 0 && (
              <div className="mt-5 w-full max-w-3xl">
                <p
                  className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest opacity-70"
                  style={{ color: BOARD_THEMES[theme].subtitle }}
                >
                  Official {formatStandard(standard)} NCERT portal chapters
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {ncertQuickPicks.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handlePickNcertChapter(ch)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition',
                        theme === 'chalkboard'
                          ? 'border-white/15 bg-white/5 text-white/90 hover:border-amber-300/60 hover:bg-white/10'
                          : 'border-paper-border bg-white/70 text-ink-secondary hover:border-forest hover:text-forest'
                      )}
                    >
                      <span className="font-mono text-[10px] opacity-70">
                        {ch.labelKind} {ch.chapterNumber}
                      </span>
                      <span className="max-w-[200px] truncate">{ch.title}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setNcertPickerOpen(true)}
                  className={cn(
                    'mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition',
                    theme === 'chalkboard'
                      ? 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-300/30'
                      : 'bg-forest text-white hover:bg-forest-hover'
                  )}
                >
                  <Globe className="h-3.5 w-3.5" /> Browse all {NCERT_TOTAL_CHAPTERS.toLocaleString()}{' '}
                  NCERT chapters (Class 1–12)
                </button>
              </div>
            )}
          </div>
        ) : !board.grounded ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-paper-strong bg-white p-8 text-center shadow-soft sm:p-12">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-ochre">
              <AlertCircle className="h-5 w-5" />
            </span>
            <h2 className="mt-3 font-serif text-2xl font-semibold text-ink">
              Not found in your textbooks
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-ink-secondary">
              No matching chapter was found for “{board.topic}”. Try one of your{' '}
              {formatStandard(board.standard)} chapters below, browse all{' '}
              {NCERT_TOTAL_CHAPTERS.toLocaleString()} official NCERT chapters, or upload a file in{' '}
              <Link href="/library" className="font-semibold text-forest hover:underline">
                Textbooks
              </Link>
              .
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setNcertPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-hover"
              >
                <Globe className="h-3.5 w-3.5" /> Browse NCERT (1–12)
              </button>
              {board.followUps.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => generateBoard({ topicText: f, chapId: undefined })}
                  className="rounded-xl border border-paper-strong bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Optional NCERT Syllabus Roadmap Banner (1-click official PDF import) */}
            {board.isSyllabusMap && board.ncertSource && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-amber-950">
                    Showing official NCERT syllabus roadmap ({board.ncertSource.bookTitle} · Ch.{' '}
                    {board.ncertSource.chapterNumber})
                  </p>
                  <p className="mt-0.5 text-amber-900/85">
                    Import the official chapter PDF in one click to unlock full definitions,
                    formulas, worked examples, and exact page citations on this board.
                  </p>
                  {importNcertErr && (
                    <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-medium text-red-700">
                      {importNcertErr}{' '}
                      <Link href="/library" className="underline">
                        Open Textbooks to upload manually
                      </Link>
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={importingNcert}
                    onClick={handleImportNcertSource}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
                  >
                    {importingNcert ? (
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
                    href={board.ncertSource.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold text-amber-950 hover:bg-amber-100/60"
                  >
                    Open PDF <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {/* Action strip above canvas */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                    board.isSyllabusMap
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  )}
                >
                  <BookOpen className="h-3 w-3" />
                  {board.isSyllabusMap
                    ? 'NCERT Roadmap'
                    : `${board.citations.length} ${board.citations.length === 1 ? 'source' : 'sources'}`}
                </span>

                {/* 4-Way Layout Switcher */}
                <div
                  className="inline-flex items-center rounded-xl border border-paper-border bg-white p-0.5 shadow-soft"
                  role="group"
                  aria-label="Diagram layout"
                >
                  {LAYOUT_OPTIONS.map(({ id, label, hint, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={loading}
                      title={hint}
                      onClick={() => handleLayoutSwitch(id)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition',
                        board.layout === id
                          ? 'bg-forest text-white shadow-sm'
                          : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>

                {/* Active Recall / Quiz-Yourself Toggle */}
                <button
                  type="button"
                  onClick={handleToggleRecall}
                  title="Hide details on the board and click cards to test your memory (shortcut: R)"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition',
                    recallMode
                      ? 'border-amber-300 bg-amber-50 text-amber-900 shadow-sm'
                      : 'border-paper-border bg-white text-ink-secondary hover:border-forest hover:text-forest'
                  )}
                >
                  {recallMode ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Recall: {revealedCount}/
                      {recallableIds.length}
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Recall
                    </>
                  )}
                </button>
                {recallMode && revealedCount < recallableIds.length && (
                  <button
                    type="button"
                    onClick={() => setRevealedIds(new Set(recallableIds))}
                    className="text-[11px] font-semibold text-forest hover:underline"
                  >
                    Reveal all
                  </button>
                )}

                {recentBoards.length > 1 && (
                  <div className="ml-1 hidden items-center gap-1 2xl:flex">
                    <span className="text-[11px] text-ink-muted">Recent:</span>
                    {recentBoards.slice(1, 3).map((rb) => (
                      <button
                        key={rb.title}
                        type="button"
                        onClick={() => generateBoard({ topicText: rb.topic })}
                        className="max-w-[130px] truncate rounded-full border border-paper-border bg-white px-2.5 py-0.5 text-[11px] text-ink-secondary hover:border-forest hover:text-forest"
                      >
                        {rb.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Draw + Zoom + Focus + Save + Export */}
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
                    title="Sketch your own notes & highlights on the board"
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
                      drawMode ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
                    )}
                  >
                    <PenTool className="h-3.5 w-3.5" /> Draw
                  </button>
                </div>

                {drawMode && (
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-paper-border bg-white px-2 py-1">
                    {/* Tool picker: Pen / Highlighter / Eraser */}
                    {(
                      [
                        { id: 'pen', label: 'Pen', Icon: PenTool },
                        { id: 'highlighter', label: 'Highlighter', Icon: Highlighter },
                        { id: 'eraser', label: 'Stroke eraser', Icon: Eraser },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        title={label}
                        aria-label={label}
                        onClick={() => setDrawTool(id)}
                        className={cn(
                          'rounded-md p-1 transition',
                          drawTool === id
                            ? 'bg-forest-tint text-forest'
                            : 'text-ink-muted hover:bg-paper-linen hover:text-ink'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    ))}
                    <span className="mx-0.5 h-4 w-px bg-paper-border" />
                    {/* Colors */}
                    {drawTool !== 'eraser' &&
                      INK_SWATCHES[theme].map((sw) => (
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
                    <span className="mx-0.5 h-4 w-px bg-paper-border" />
                    {/* Nib size */}
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        title={`Size: ${sz.toUpperCase()}`}
                        aria-label={`Stroke size ${sz}`}
                        onClick={() => setStrokeSize(sz)}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-md transition',
                          strokeSize === sz
                            ? 'bg-forest-tint text-forest'
                            : 'text-ink-muted hover:bg-paper-linen'
                        )}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{
                            width: sz === 'sm' ? 4 : sz === 'md' ? 7 : 10,
                            height: sz === 'sm' ? 4 : sz === 'md' ? 7 : 10,
                          }}
                        />
                      </button>
                    ))}
                    <span className="mx-0.5 h-4 w-px bg-paper-border" />
                    <button
                      type="button"
                      disabled={!historyInfo.canUndo}
                      onClick={() => canvasRef.current?.undoStroke()}
                      title="Undo stroke"
                      className="rounded p-1 text-ink-muted hover:bg-paper-linen hover:text-ink disabled:opacity-40"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!historyInfo.canRedo}
                      onClick={() => canvasRef.current?.redoStroke()}
                      title="Redo stroke"
                      className="rounded p-1 text-ink-muted hover:bg-paper-linen hover:text-ink disabled:opacity-40"
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={historyInfo.count === 0}
                      onClick={() => canvasRef.current?.clearStrokes()}
                      title="Clear all doodles"
                      className="rounded p-1 text-ink-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Zoom Controls */}
                <div className="inline-flex items-center rounded-xl border border-paper-border bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    disabled={zoom <= 0.75}
                    onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
                    title="Zoom out"
                    aria-label="Zoom out"
                    className="rounded-lg p-1 text-ink-secondary hover:bg-paper-linen hover:text-ink disabled:opacity-35"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      canvasRef.current?.resetPan();
                    }}
                    title="Reset zoom & position"
                    className="min-w-[2.6rem] px-1 font-mono font-semibold text-ink-secondary hover:text-forest"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    disabled={zoom >= 2}
                    onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.25) * 100) / 100))}
                    title="Zoom in (drag board to pan)"
                    aria-label="Zoom in"
                    className="rounded-lg p-1 text-ink-secondary hover:bg-paper-linen hover:text-ink disabled:opacity-35"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Focus / Fullscreen Toggle */}
                <button
                  type="button"
                  onClick={() => setFocusMode((f) => !f)}
                  title={focusMode ? 'Exit focus mode (Esc)' : 'Focus mode (shortcut: F)'}
                  aria-label="Toggle focus mode"
                  className="inline-flex items-center gap-1 rounded-xl border border-paper-border bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
                >
                  {focusMode ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>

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

            {/* Interactive Canvas + Optional Focus Mode Overlay + Floating Node Inspector */}
            <div
              className={cn(
                focusMode
                  ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6'
                  : 'relative overflow-hidden rounded-2xl'
              )}
            >
              {focusMode && (
                <div className="mb-3 flex w-full max-w-6xl items-center justify-between gap-2 text-xs text-white">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-semibold">{board.title}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10.5px]">
                      Step {visibleStep} / {maxStep}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={visibleStep <= 1}
                      onClick={() => {
                        setPlaying(false);
                        setVisibleStep((s) => Math.max(1, s - 1));
                      }}
                      className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 disabled:opacity-40"
                      aria-label="Previous step"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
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
                      className="rounded-lg bg-forest px-3 py-1.5 font-semibold hover:bg-forest-hover"
                    >
                      {playing ? 'Pause' : visibleStep >= maxStep ? 'Replay' : 'Play'}
                    </button>
                    <button
                      type="button"
                      disabled={visibleStep >= maxStep}
                      onClick={() => {
                        setPlaying(false);
                        setVisibleStep((s) => Math.min(maxStep, s + 1));
                      }}
                      className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 disabled:opacity-40"
                      aria-label="Next step"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFocusMode(false)}
                      className="ml-2 inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 font-semibold hover:bg-white/25"
                    >
                      <Minimize2 className="h-3.5 w-3.5" /> Exit (Esc)
                    </button>
                  </div>
                </div>
              )}

              <div className={cn('relative w-full', focusMode && 'max-w-6xl')}>
                <ConceptBoardCanvas
                  ref={canvasRef}
                  board={board}
                  theme={theme}
                  visibleStep={visibleStep}
                  selectedId={selectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                  drawMode={drawMode}
                  drawTool={drawTool}
                  strokeSize={strokeSize}
                  inkColor={inkColor}
                  recallMode={recallMode}
                  revealedIds={revealedIds}
                  onToggleReveal={handleToggleReveal}
                  zoom={zoom}
                  spotlight={!focusMode || visibleStep < maxStep}
                  onHistoryChange={handleHistoryChange}
                />

                {selectedNode && !drawMode && (
                  <div className="mt-2 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-forest/25 bg-white p-4 shadow-card sm:absolute sm:bottom-4 sm:left-4 sm:right-auto sm:mt-0 sm:max-w-md">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-forest">
                          {selectedNode.eyebrow ||
                            (selectedNode.role === 'core'
                              ? 'Core Concept'
                              : selectedNode.role === 'input'
                                ? 'Input / Starting Idea'
                                : selectedNode.role === 'outcome'
                                  ? 'Result / Next Step'
                                  : 'Board Note')}
                        </p>
                        {selectedNode.citationIndex && (
                          <span className="rounded bg-forest-tint px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-forest">
                            [{selectedNode.citationIndex}]
                          </span>
                        )}
                      </div>
                      <p className="font-serif text-base font-semibold text-ink">
                        {selectedNode.kind === 'sticky' ? 'Closer look' : selectedNode.label}
                      </p>
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        {selectedNode.detail}
                      </p>

                      {(selectedConnections.incoming.length > 0 ||
                        selectedConnections.outgoing.length > 0) && (
                        <div className="space-y-1 border-t border-paper-border pt-2 text-[11px]">
                          {selectedConnections.incoming.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-semibold text-ink-muted">From:</span>
                              {selectedConnections.incoming.map(({ node }) => (
                                <button
                                  key={`in-${node.id}`}
                                  type="button"
                                  onClick={() => setSelectedNode(node)}
                                  className="rounded-md border border-paper-border bg-paper px-1.5 py-0.5 font-medium text-ink hover:border-forest hover:text-forest"
                                >
                                  {node.label}
                                </button>
                              ))}
                            </div>
                          )}
                          {selectedConnections.outgoing.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-semibold text-ink-muted">Leads to:</span>
                              {selectedConnections.outgoing.map(({ node, label }) => (
                                <button
                                  key={`out-${node.id}`}
                                  type="button"
                                  onClick={() => setSelectedNode(node)}
                                  className="rounded-md border border-paper-border bg-paper px-1.5 py-0.5 font-medium text-ink hover:border-forest hover:text-forest"
                                >
                                  {label ? `${label} → ` : ''}
                                  {node.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {selectedNode.kind === 'formula' && (
                          <button
                            type="button"
                            onClick={() => handleCopyFormula(selectedNode.label)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                          >
                            {copiedFormula ? (
                              <>
                                <Check className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy formula
                              </>
                            )}
                          </button>
                        )}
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

              {focusMode && activeStepObj && (
                <div className="mt-3 w-full max-w-6xl rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-center text-xs text-white/95 sm:text-sm">
                  <span className="mr-2 font-bold text-amber-300">{activeStepObj.title}:</span>
                  <span>{activeStepObj.narration}</span>
                </div>
              )}
            </div>

            {/* Teacher Step-by-Step Walkthrough Panel */}
            <section className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft sm:p-5">
              {/* Thin animated progress bar */}
              <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-paper-linen">
                <div
                  className="h-full rounded-full bg-forest transition-all duration-300"
                  style={{ width: `${Math.round((visibleStep / Math.max(1, maxStep)) * 100)}%` }}
                />
              </div>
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

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-paper-border bg-paper px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary"
                    title="Speak each step aloud automatically when pressing Play"
                  >
                    <input
                      type="checkbox"
                      checked={autoNarrate}
                      onChange={(e) => setAutoNarrate(e.target.checked)}
                      className="h-3 w-3 rounded accent-forest"
                    />
                    Auto-read
                  </label>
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
                <div className="mt-3.5 flex flex-wrap items-start justify-between gap-2 rounded-xl border border-paper-border bg-paper/60 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-forest">{activeStepObj.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink">
                      {activeStepObj.narration}
                    </p>
                  </div>
                  <p className="hidden shrink-0 font-mono text-[10px] text-ink-muted lg:block">
                    ← → step · Space play · R recall · F focus
                  </p>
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

            {/* Structured Concept Summary Cards (for quick reading alongside the diagram) */}
            {(board.formula || board.roughAnalogy || board.commonMistake) && (
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {board.roughAnalogy && (
                  <div className="rounded-2xl border border-amber-200/80 bg-amber-50/55 p-4">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-900">
                      <Lightbulb className="h-3.5 w-3.5" /> In Everyday Terms
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                      {board.roughAnalogy}
                    </p>
                  </div>
                )}
                {board.commonMistake && (
                  <div className="rounded-2xl border border-rose-200/80 bg-rose-50/55 p-4">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-900">
                      <AlertTriangle className="h-3.5 w-3.5" /> Common Mistake
                    </p>
                    <p className="mt-1.5 text-xs text-rose-700 line-through">
                      {board.commonMistake.myth}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold leading-relaxed text-rose-950">
                      {board.commonMistake.truth}
                    </p>
                  </div>
                )}
                {board.formula && (
                  <div className="rounded-2xl border border-sky-200/80 bg-sky-50/55 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-900">
                        Key Formula
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopyFormula(board.formula!)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-800 hover:bg-sky-100"
                      >
                        {copiedFormula ? (
                          <>
                            <Check className="h-3 w-3" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 break-words font-mono text-sm font-semibold text-sky-950">
                      {board.formula}
                    </p>
                  </div>
                )}
              </section>
            )}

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

      {/* NCERT Class 1–12 Chapter Picker Modal */}
      {ncertPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Pick an NCERT chapter to sketch"
          onClick={() => setNcertPickerOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-paper-border bg-paper shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-paper-border bg-white px-5 py-3.5">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Pick any Official NCERT Chapter (Class 1–12)
                </h2>
                <p className="text-xs text-ink-muted">
                  {NCERT_TOTAL_CHAPTERS.toLocaleString()} chapters across Classes 1–12 — select one
                  to sketch on the board.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNcertPickerOpen(false)}
                aria-label="Close NCERT picker"
                className="rounded-xl p-1.5 text-ink-muted hover:bg-paper-linen hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 sm:p-5">
              <NcertPortalBrowser
                initialStandard={standard}
                initialSubjectSlug={subjectSlug}
                pickerMode
                compactHeader
                onPickChapter={handlePickNcertChapter}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
