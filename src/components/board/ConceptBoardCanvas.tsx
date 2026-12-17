'use client';

import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type {
  BoardArrowElement,
  BoardNodeElement,
  BoardTheme,
  BoardTone,
  ConceptBoard,
} from '@/types';
import {
  sketchArrowPaths,
  sketchEllipsePaths,
  sketchRectPaths,
  sketchUnderlinePath,
  wrapLines,
} from '@/lib/board/sketch';

interface TonePalette {
  fill: string;
  stroke: string;
  text: string;
  sub: string;
  eyebrow: string;
  badgeBg: string;
  badgeText: string;
}

interface ThemePalette {
  bg: string;
  frame: string;
  dotColor: string;
  title: string;
  subtitle: string;
  underline: string;
  arrow: string;
  arrowLabelBg: string;
  arrowLabelText: string;
  divider: string;
  ring: string;
  tones: Record<BoardTone, TonePalette>;
  stickyFill: Record<'amber' | 'rose', { fill: string; stroke: string; text: string; sub: string; eyebrow: string; tape: string }>;
  defaultInk: string;
}

export const BOARD_THEMES: Record<BoardTheme, ThemePalette> = {
  chalkboard: {
    bg: '#13302B',
    frame: '#2A4E47',
    dotColor: 'rgba(255,255,255,0.06)',
    title: '#FAF6EB',
    subtitle: '#CFE2DC',
    underline: '#F3C669',
    arrow: '#D6E8E2',
    arrowLabelBg: '#1D463F',
    arrowLabelText: '#F5E7C1',
    divider: 'rgba(235, 244, 240, 0.24)',
    ring: '#F6D07A',
    defaultInk: '#FAF6EB',
    tones: {
      primary: {
        fill: 'rgba(29, 98, 86, 0.58)',
        stroke: '#8EE0CA',
        text: '#FFFFFF',
        sub: '#D4EFE7',
        eyebrow: '#9DE9D5',
        badgeBg: '#8EE0CA',
        badgeText: '#0E2924',
      },
      amber: {
        fill: 'rgba(184, 110, 20, 0.24)',
        stroke: '#F4C76C',
        text: '#FFF5DF',
        sub: '#F2DBA6',
        eyebrow: '#F4C76C',
        badgeBg: '#F4C76C',
        badgeText: '#2A1A04',
      },
      sky: {
        fill: 'rgba(56, 132, 204, 0.24)',
        stroke: '#90CBF9',
        text: '#F0F7FF',
        sub: '#CBE4FA',
        eyebrow: '#90CBF9',
        badgeBg: '#90CBF9',
        badgeText: '#0B233B',
      },
      rose: {
        fill: 'rgba(217, 95, 110, 0.22)',
        stroke: '#F7A8B2',
        text: '#FFF1F3',
        sub: '#F8CCD2',
        eyebrow: '#F7A8B2',
        badgeBg: '#F7A8B2',
        badgeText: '#380E14',
      },
      neutral: {
        fill: 'rgba(255, 255, 255, 0.08)',
        stroke: '#DCE8E4',
        text: '#F7FAF9',
        sub: '#C7DBD5',
        eyebrow: '#B8D0C9',
        badgeBg: '#DCE8E4',
        badgeText: '#13302B',
      },
    },
    stickyFill: {
      amber: {
        fill: '#FBF0C9',
        stroke: '#DFC36B',
        text: '#2B2108',
        sub: '#5E4B16',
        eyebrow: '#8A5A0A',
        tape: 'rgba(255,255,255,0.52)',
      },
      rose: {
        fill: '#FCE5E7',
        stroke: '#E4A8AE',
        text: '#381217',
        sub: '#6E2832',
        eyebrow: '#A02939',
        tape: 'rgba(255,255,255,0.52)',
      },
    },
  },
  whiteboard: {
    bg: '#FFFFFF',
    frame: '#D6D0C2',
    dotColor: 'rgba(27,31,35,0.09)',
    title: '#16201E',
    subtitle: '#4B5754',
    underline: '#14534B',
    arrow: '#2D3C39',
    arrowLabelBg: '#F4F1E8',
    arrowLabelText: '#14534B',
    divider: 'rgba(27, 31, 35, 0.16)',
    ring: '#B86E14',
    defaultInk: '#14534B',
    tones: {
      primary: {
        fill: '#E8F4F1',
        stroke: '#14534B',
        text: '#0E3530',
        sub: '#335C55',
        eyebrow: '#14534B',
        badgeBg: '#14534B',
        badgeText: '#FFFFFF',
      },
      amber: {
        fill: '#FDF3DF',
        stroke: '#B86E14',
        text: '#5A3205',
        sub: '#7B4A0E',
        eyebrow: '#A15B0A',
        badgeBg: '#B86E14',
        badgeText: '#FFFFFF',
      },
      sky: {
        fill: '#EBF2FC',
        stroke: '#234B8A',
        text: '#142F59',
        sub: '#33568B',
        eyebrow: '#234B8A',
        badgeBg: '#234B8A',
        badgeText: '#FFFFFF',
      },
      rose: {
        fill: '#FDECEF',
        stroke: '#A83244',
        text: '#591420',
        sub: '#7D2736',
        eyebrow: '#A83244',
        badgeBg: '#A83244',
        badgeText: '#FFFFFF',
      },
      neutral: {
        fill: '#F5F2EA',
        stroke: '#6D675A',
        text: '#1B1F23',
        sub: '#4D555E',
        eyebrow: '#625C50',
        badgeBg: '#4D555E',
        badgeText: '#FFFFFF',
      },
    },
    stickyFill: {
      amber: {
        fill: '#FEF3C7',
        stroke: '#D9A73E',
        text: '#2B2006',
        sub: '#634A12',
        eyebrow: '#925B06',
        tape: 'rgba(20,83,75,0.16)',
      },
      rose: {
        fill: '#FEE2E2',
        stroke: '#DC858E',
        text: '#3A1116',
        sub: '#72262F',
        eyebrow: '#A52838',
        tape: 'rgba(20,83,75,0.16)',
      },
    },
  },
  paper: {
    bg: '#FAF5E8',
    frame: '#D9CFB8',
    dotColor: 'rgba(120,104,76,0.14)',
    title: '#1B1F23',
    subtitle: '#4E545A',
    underline: '#B86E14',
    arrow: '#3C362C',
    arrowLabelBg: '#EFE7D4',
    arrowLabelText: '#5A3A0E',
    divider: 'rgba(92, 79, 56, 0.22)',
    ring: '#14534B',
    defaultInk: '#1B1F23',
    tones: {
      primary: {
        fill: '#E5F0EC',
        stroke: '#14534B',
        text: '#0F3731',
        sub: '#355A54',
        eyebrow: '#14534B',
        badgeBg: '#14534B',
        badgeText: '#FFFFFF',
      },
      amber: {
        fill: '#FAECD0',
        stroke: '#A9620E',
        text: '#4E2B04',
        sub: '#75440B',
        eyebrow: '#965307',
        badgeBg: '#A9620E',
        badgeText: '#FFFFFF',
      },
      sky: {
        fill: '#E7EEF8',
        stroke: '#284E86',
        text: '#153057',
        sub: '#385784',
        eyebrow: '#284E86',
        badgeBg: '#284E86',
        badgeText: '#FFFFFF',
      },
      rose: {
        fill: '#F8E4E7',
        stroke: '#9B3040',
        text: '#4E121B',
        sub: '#762834',
        eyebrow: '#9B3040',
        badgeBg: '#9B3040',
        badgeText: '#FFFFFF',
      },
      neutral: {
        fill: '#F2EBDC',
        stroke: '#7A705D',
        text: '#1E2226',
        sub: '#4E5358',
        eyebrow: '#69604F',
        badgeBg: '#5C5446',
        badgeText: '#FFFFFF',
      },
    },
    stickyFill: {
      amber: {
        fill: '#FDEFA8',
        stroke: '#CEAA3F',
        text: '#291E05',
        sub: '#5D450E',
        eyebrow: '#8A5605',
        tape: 'rgba(120,104,76,0.2)',
      },
      rose: {
        fill: '#FCDADE',
        stroke: '#D5848E',
        text: '#381016',
        sub: '#6F242E',
        eyebrow: '#9C2535',
        tape: 'rgba(120,104,76,0.2)',
      },
    },
  },
};

export type DrawTool = 'pen' | 'highlighter' | 'eraser';
export type StrokeSize = 'sm' | 'md' | 'lg';

const PEN_WIDTHS: Record<StrokeSize, number> = { sm: 2.2, md: 3.8, lg: 6.8 };
const HIGHLIGHT_WIDTHS: Record<StrokeSize, number> = { sm: 12, md: 18, lg: 26 };
const ERASER_WIDTHS: Record<StrokeSize, number> = { sm: 14, md: 24, lg: 38 };

export interface StrokeRecord {
  tool: DrawTool;
  color: string;
  width: number;
  points: Array<[number, number]>;
}

export interface ConceptBoardCanvasHandle {
  undoStroke: () => void;
  redoStroke: () => void;
  clearStrokes: () => void;
  resetPan: () => void;
  exportPng: (filename: string) => Promise<void>;
}

interface ConceptBoardCanvasProps {
  board: ConceptBoard;
  theme: BoardTheme;
  visibleStep: number;
  selectedId: string | null;
  onSelectNode: (node: BoardNodeElement | null) => void;
  drawMode: boolean;
  drawTool?: DrawTool;
  strokeSize?: StrokeSize;
  inkColor: string;
  recallMode?: boolean;
  revealedIds?: Set<string>;
  onToggleReveal?: (id: string) => void;
  zoom?: number;
  spotlight?: boolean;
  onStrokeCountChange?: (count: number) => void;
  onHistoryChange?: (info: { canUndo: boolean; canRedo: boolean; count: number }) => void;
}

const FONT_SERIF = "'Fraunces', Georgia, serif";
const FONT_SANS = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

function paintStroke(ctx: CanvasRenderingContext2D, s: StrokeRecord) {
  if (s.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = s.width;
  if (s.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.globalAlpha = 1;
  } else if (s.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 0.34;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 0.96;
  }

  ctx.beginPath();
  ctx.moveTo(s.points[0][0], s.points[0][1]);
  if (s.points.length === 1) {
    ctx.lineTo(s.points[0][0] + 0.3, s.points[0][1] + 0.3);
  } else if (s.points.length === 2) {
    ctx.lineTo(s.points[1][0], s.points[1][1]);
  } else {
    // Quadratic midpoint smoothing for natural chalk/marker curves
    for (let i = 1; i < s.points.length - 1; i++) {
      const mx = (s.points[i][0] + s.points[i + 1][0]) / 2;
      const my = (s.points[i][1] + s.points[i + 1][1]) / 2;
      ctx.quadraticCurveTo(s.points[i][0], s.points[i][1], mx, my);
    }
    const last = s.points[s.points.length - 1];
    ctx.lineTo(last[0], last[1]);
  }
  ctx.stroke();
  ctx.restore();
}

export const ConceptBoardCanvas = React.forwardRef<
  ConceptBoardCanvasHandle,
  ConceptBoardCanvasProps
>(function ConceptBoardCanvas(
  {
    board,
    theme,
    visibleStep,
    selectedId,
    onSelectNode,
    drawMode,
    drawTool = 'pen',
    strokeSize = 'md',
    inkColor,
    recallMode = false,
    revealedIds,
    onToggleReveal,
    zoom = 1,
    spotlight = true,
    onStrokeCountChange,
    onHistoryChange,
  },
  ref
) {
  const palette = BOARD_THEMES[theme];
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [history, setHistory] = useState<{ strokes: StrokeRecord[]; redo: StrokeRecord[] }>({
    strokes: [],
    redo: [],
  });
  const strokes = history.strokes;
  const redoStack = history.redo;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const activeStrokeRef = useRef<StrokeRecord | null>(null);

  // Reset freehand sketches & pan whenever a brand-new board is sketched
  useEffect(() => {
    setHistory({ strokes: [], redo: [] });
    setPan({ x: 0, y: 0 });
    setHoveredId(null);
  }, [board.id]);

  // Reset pan smoothly when zoomed back to fit
  useEffect(() => {
    if (zoom <= 1) setPan({ x: 0, y: 0 });
  }, [zoom]);

  useEffect(() => {
    onStrokeCountChange?.(strokes.length);
    onHistoryChange?.({
      canUndo: strokes.length > 0,
      canRedo: redoStack.length > 0,
      count: strokes.length,
    });
  }, [strokes.length, redoStack.length, onStrokeCountChange, onHistoryChange]);

  const repaintCanvas = React.useCallback(
    (list: StrokeRecord[], live?: StrokeRecord | null) => {
      const canvas = drawCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const s of list) paintStroke(ctx, s);
      if (live) paintStroke(ctx, live);
    },
    []
  );

  // Repaint freehand doodle canvas
  useEffect(() => {
    repaintCanvas(strokes);
  }, [strokes, repaintCanvas]);

  useImperativeHandle(
    ref,
    () => ({
      undoStroke: () =>
        setHistory((prev) => {
          if (prev.strokes.length === 0) return prev;
          return {
            strokes: prev.strokes.slice(0, -1),
            redo: [...prev.redo, prev.strokes[prev.strokes.length - 1]],
          };
        }),
      redoStroke: () =>
        setHistory((prev) => {
          if (prev.redo.length === 0) return prev;
          return {
            strokes: [...prev.strokes, prev.redo[prev.redo.length - 1]],
            redo: prev.redo.slice(0, -1),
          };
        }),
      clearStrokes: () => setHistory({ strokes: [], redo: [] }),
      resetPan: () => setPan({ x: 0, y: 0 }),
      exportPng: async (filename: string) => {
        const svg = svgRef.current;
        if (!svg) return;
        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('width', String(board.width));
        bgRect.setAttribute('height', String(board.height));
        bgRect.setAttribute('fill', palette.bg);
        clone.insertBefore(bgRect, clone.firstChild);

        const serialized = new XMLSerializer().serializeToString(clone);
        const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        try {
          const img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Image export failed'));
            img.src = url;
          });
          const scale = 2;
          const out = document.createElement('canvas');
          out.width = board.width * scale;
          out.height = board.height * scale;
          const ctx = out.getContext('2d');
          if (!ctx) return;
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, board.width, board.height);
          if (drawCanvasRef.current) {
            ctx.drawImage(drawCanvasRef.current, 0, 0, board.width, board.height);
          }
          const a = document.createElement('a');
          a.href = out.toDataURL('image/png');
          a.download = filename;
          a.click();
        } finally {
          URL.revokeObjectURL(url);
        }
      },
    }),
    [board.width, board.height, palette.bg]
  );

  function toBoardCoords(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * board.width;
    const y = ((e.clientY - rect.top) / rect.height) * board.height;
    return [x, y];
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toBoardCoords(e);
    const width =
      drawTool === 'highlighter'
        ? HIGHLIGHT_WIDTHS[strokeSize]
        : drawTool === 'eraser'
          ? ERASER_WIDTHS[strokeSize]
          : PEN_WIDTHS[strokeSize];
    const stroke: StrokeRecord = {
      tool: drawTool,
      color: inkColor,
      width,
      points: [pt, [pt[0] + 0.2, pt[1] + 0.2]],
    };
    activeStrokeRef.current = stroke;
    repaintCanvas(strokes, stroke);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawMode || !activeStrokeRef.current) return;
    const pt = toBoardCoords(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    // Skip microscopic duplicate jitter for cleaner curves
    if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 1.2) return;
    pts.push(pt);
    repaintCanvas(strokes, activeStrokeRef.current);
  }

  function finishStroke() {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setHistory((prev) => ({ strokes: [...prev.strokes, finished], redo: [] }));
  }

  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (drawMode || zoom <= 1) return;
    // Allow clicking directly on interactive SVG nodes without starting a pan
    if ((e.target as Element)?.closest?.('[data-board-node="true"]')) return;
    setPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!panning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({ x: panStartRef.current.px + dx, y: panStartRef.current.py + dy });
  }

  function handleStagePointerUp() {
    if (!panning) return;
    setPanning(false);
    panStartRef.current = null;
  }

  // Split arrows & shapes so arrows render cleanly underneath boxes/ellipses
  const { arrows, nodes } = useMemo(() => {
    const a: BoardArrowElement[] = [];
    const n: BoardNodeElement[] = [];
    for (const el of board.elements) {
      if (el.step > visibleStep) continue;
      if (el.kind === 'arrow') a.push(el);
      else n.push(el);
    }
    return { arrows: a, nodes: n };
  }, [board.elements, visibleStep]);

  const totalSteps = board.steps.length || 1;
  const focusId = !drawMode ? hoveredId ?? selectedId : null;

  // Compute connected neighborhood of the focused (hovered/selected) node
  const focusNeighbors = useMemo(() => {
    if (!focusId) return null;
    const set = new Set<string>([focusId]);
    for (const ar of arrows) {
      if (ar.fromId === focusId && ar.toId) set.add(ar.toId);
      if (ar.toId === focusId && ar.fromId) set.add(ar.fromId);
    }
    return set;
  }, [focusId, arrows]);

  const hasDiagramFocus = Boolean(
    focusId && nodes.some((n) => n.id === focusId && (n.kind === 'box' || n.kind === 'ellipse'))
  );
  const spotlightActive = spotlight && visibleStep < totalSteps && !hasDiagramFocus && !recallMode;

  function isHiddenInRecall(id: string): boolean {
    if (!recallMode) return false;
    return !revealedIds?.has(id);
  }

  function handleNodeClick(el: BoardNodeElement, e: React.MouseEvent) {
    if (drawMode) return;
    e.stopPropagation();
    if (recallMode && !revealedIds?.has(el.id)) {
      onToggleReveal?.(el.id);
      return;
    }
    if (el.detail) {
      onSelectNode(selectedId === el.id ? null : el);
    }
  }

  // Automatic legend entries based on visible nodes
  const legendItems = useMemo(() => {
    const items: Array<{ label: string; color: string }> = [];
    const hasCore = nodes.some((n) => n.role === 'core' || n.kind === 'ellipse');
    const hasInput = nodes.some((n) => n.role === 'input');
    const hasOutcome = nodes.some((n) => n.role === 'outcome');
    const hasSticky = nodes.some((n) => n.kind === 'sticky' && n.tone === 'amber');
    const hasMyth = nodes.some((n) => n.kind === 'sticky' && n.tone === 'rose');
    if (hasCore) items.push({ label: 'Core idea', color: palette.tones.primary.stroke });
    if (hasInput) items.push({ label: 'Input / start', color: palette.tones.amber.stroke });
    if (hasOutcome) items.push({ label: 'Result / next', color: palette.tones.sky.stroke });
    if (hasSticky) items.push({ label: 'Analogy', color: palette.stickyFill.amber.stroke });
    if (hasMyth) items.push({ label: 'Common mistake', color: palette.stickyFill.rose.stroke });
    return items;
  }, [nodes, palette]);

  const patternId = `bs-grid-${board.id}-${theme}`;

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-2xl border-2 shadow-card transition-colors duration-200 ${
        !drawMode && zoom > 1 ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.frame,
        aspectRatio: `${board.width} / ${board.height}`,
        boxShadow:
          theme === 'chalkboard'
            ? 'inset 0 0 80px rgba(0,0,0,0.34), 0 10px 28px rgba(15,32,29,0.16)'
            : undefined,
      }}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
    >
      <div
        className="relative h-full w-full origin-center"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: panning ? 'none' : 'transform 160ms ease-out',
        }}
      >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${board.width} ${board.height}`}
        className="block h-full w-full"
        role="img"
        aria-label={`AI Concept Board for ${board.title}`}
        onClick={() => onSelectNode(null)}
      >
        <defs>
          <pattern id={patternId} width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.25" fill={palette.dotColor} />
          </pattern>
        </defs>

        <rect width={board.width} height={board.height} fill={`url(#${patternId})`} />

        {/* Subtle cycle center cue */}
        {board.layout === 'cycle' && visibleStep >= 2 && (() => {
          const cycleCx = board.roughAnalogy || board.commonMistake ? 416 : 560;
          return (
            <g className="bs-pop-in" opacity="0.62">
              <text
                x={cycleCx}
                y={295}
                textAnchor="middle"
                fill={palette.subtitle}
                fontSize="13"
                fontWeight="600"
                fontFamily={FONT_SANS}
              >
                repeats ↻
              </text>
            </g>
          );
        })()}

        {/* Arrows (underneath boxes) */}
        {arrows.map((ar) => {
          const { shaft, head, midX, midY } = sketchArrowPaths(
            ar.x1,
            ar.y1,
            ar.cx,
            ar.cy,
            ar.x2,
            ar.y2,
            ar.seed
          );
          const isConnected = Boolean(
            hasDiagramFocus && focusId && (ar.fromId === focusId || ar.toId === focusId)
          );
          const isNewThisStep = spotlightActive && ar.step === visibleStep;
          const arrowOpacity = hasDiagramFocus
            ? isConnected
              ? 1
              : 0.2
            : spotlightActive
              ? isNewThisStep
                ? 0.98
                : 0.48
              : 0.9;
          const strokeColor =
            ar.tone !== 'neutral' ? palette.tones[ar.tone].stroke : palette.arrow;
          const labelW = ar.label ? Math.max(46, ar.label.length * 6.8 + 16) : 0;
          return (
            <g
              key={ar.id}
              className="bs-sketch-in bs-board-item"
              style={{ opacity: arrowOpacity }}
            >
              <path
                d={shaft}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isConnected ? '3.2' : '2.35'}
                strokeLinecap="round"
                strokeDasharray={ar.dashed ? '7 6' : undefined}
                className={isConnected || isNewThisStep ? 'bs-arrow-flow' : undefined}
              />
              <path
                d={head}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isConnected ? '3.1' : '2.35'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {ar.label && (
                <g>
                  <rect
                    x={midX - labelW / 2}
                    y={midY - 11}
                    width={labelW}
                    height={21}
                    rx={10}
                    fill={palette.arrowLabelBg}
                    stroke={strokeColor}
                    strokeOpacity={isConnected ? '0.75' : '0.35'}
                    strokeWidth={isConnected ? '1.4' : '1'}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fill={palette.arrowLabelText}
                    fontSize="10.8"
                    fontWeight="600"
                    fontFamily={FONT_SANS}
                  >
                    {ar.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Shapes, Header, Sticky Notes, Formula & Banners */}
        {nodes.map((el) => {
          const isSelected = selectedId === el.id;
          const isInteractive = (Boolean(el.detail) || recallMode) && !drawMode;
          const isNewThisStep = spotlightActive && el.step === visibleStep;
          const isNeighbor = Boolean(focusNeighbors?.has(el.id));
          const isStructural = el.kind === 'header' || el.kind === 'badge' || el.kind === 'divider';
          const nodeOpacity = isStructural
            ? 1
            : hasDiagramFocus && (el.kind === 'box' || el.kind === 'ellipse')
              ? isNeighbor
                ? 1
                : 0.36
              : spotlightActive
                ? isNewThisStep
                  ? 1
                  : 0.62
                : 1;
          const hiddenRecall = !isStructural && isHiddenInRecall(el.id);

          if (el.kind === 'divider') {
            return (
              <line
                key={el.id}
                x1={el.x}
                y1={el.y}
                x2={el.x}
                y2={el.y + el.h}
                stroke={palette.divider}
                strokeWidth="2"
                strokeDasharray="6 7"
                className="bs-sketch-in"
              />
            );
          }

          if (el.kind === 'header') {
            const titleFontSize = el.label.length > 42 ? 21 : el.label.length > 32 ? 25 : 29;
            const charPx = titleFontSize * 0.54;
            const maxHeaderW = 768; // stays cleanly left of board-badge at x=834
            const underlineW = Math.min(maxHeaderW, Math.max(200, el.label.length * charPx));
            const underline = sketchUnderlinePath(el.x, el.y + 49, underlineW, el.seed + 5);
            const subLines = wrapLines(el.sublabel || '', 78, 2);
            return (
              <g key={el.id} className="bs-pop-in">
                <text
                  x={el.x}
                  y={el.y + 11}
                  fill={palette.underline}
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="1.8"
                  fontFamily={FONT_MONO}
                >
                  {board.isSyllabusMap ? 'NCERT SYLLABUS ROADMAP' : el.eyebrow || 'CONCEPT SKETCH'}
                </text>
                <text
                  x={el.x}
                  y={el.y + 40}
                  fill={palette.title}
                  fontSize={titleFontSize}
                  fontWeight="600"
                  fontFamily={FONT_SERIF}
                >
                  {el.label}
                </text>
                <path
                  d={underline}
                  fill="none"
                  stroke={palette.underline}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                {subLines.map((line, i) => (
                  <text
                    key={i}
                    x={el.x}
                    y={el.y + 71 + i * 17}
                    fill={palette.subtitle}
                    fontSize="13.5"
                    fontWeight="500"
                    fontFamily={FONT_SANS}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          }

          if (el.kind === 'badge') {
            const tp = palette.tones.neutral;
            const { fillPath, stroke1 } = sketchRectPaths(el.x, el.y, el.w, el.h, el.seed, 1.1, 12);
            return (
              <g key={el.id} className="bs-pop-in">
                <path d={fillPath} fill={tp.fill} />
                <path d={stroke1} fill="none" stroke={tp.stroke} strokeWidth="1.5" strokeOpacity="0.65" />
                <text
                  x={el.x + el.w / 2}
                  y={el.y + 18}
                  textAnchor="middle"
                  fill={tp.eyebrow}
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="1.4"
                  fontFamily={FONT_MONO}
                >
                  {el.eyebrow}
                </text>
                <text
                  x={el.x + el.w / 2}
                  y={el.y + 37}
                  textAnchor="middle"
                  fill={tp.text}
                  fontSize="13.5"
                  fontWeight="700"
                  fontFamily={FONT_SANS}
                >
                  {el.label}
                </text>
              </g>
            );
          }

          if (el.kind === 'sticky') {
            const sp = palette.stickyFill[el.tone === 'rose' ? 'rose' : 'amber'];
            const cx = el.x + el.w / 2;
            const cy = el.y + el.h / 2;
            const rot = el.rotate ?? 0;
            const mainLines = wrapLines(el.label, 28, el.sublabel ? 4 : 7);
            const subLines = el.sublabel ? wrapLines(el.sublabel, 30, 2) : [];
            const { fillPath, stroke1 } = sketchRectPaths(el.x, el.y, el.w, el.h, el.seed, 1.2, 8);
            return (
              <g
                key={el.id}
                data-board-node="true"
                transform={`rotate(${rot} ${cx} ${cy})`}
                className={`bs-pop-in bs-board-item ${isInteractive ? 'cursor-pointer' : ''}`}
                style={{ opacity: nodeOpacity }}
                onClick={(e) => handleNodeClick(el, e)}
              >
                <path
                  d={fillPath}
                  fill="rgba(0,0,0,0.16)"
                  transform="translate(3, 5)"
                />
                <path d={fillPath} fill={sp.fill} />
                <path
                  d={stroke1}
                  fill="none"
                  stroke={isSelected ? palette.ring : sp.stroke}
                  strokeWidth={isSelected ? '3' : '1.6'}
                />
                {/* Masking tape strip */}
                <rect
                  x={cx - 28}
                  y={el.y - 7}
                  width={56}
                  height={14}
                  rx={2}
                  fill={sp.tape}
                />
                <text
                  x={el.x + 16}
                  y={el.y + 26}
                  fill={sp.eyebrow}
                  fontSize="10"
                  fontWeight="800"
                  letterSpacing="1.2"
                  fontFamily={FONT_MONO}
                >
                  {el.eyebrow}
                </text>
                {hiddenRecall ? (
                  <g>
                    <rect
                      x={el.x + 24}
                      y={el.y + el.h / 2 - 14}
                      width={el.w - 48}
                      height={30}
                      rx={10}
                      fill="rgba(0,0,0,0.06)"
                      stroke={sp.stroke}
                      strokeDasharray="4 4"
                      strokeWidth="1.2"
                    />
                    <text
                      x={cx}
                      y={el.y + el.h / 2 + 5}
                      textAnchor="middle"
                      fill={sp.eyebrow}
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily={FONT_SANS}
                    >
                      Tap to reveal ?
                    </text>
                  </g>
                ) : (
                  <>
                    {subLines.map((line, i) => (
                      <text
                        key={`sub-${i}`}
                        x={el.x + 16}
                        y={el.y + 46 + i * 15}
                        fill={sp.sub}
                        fontSize="11.5"
                        fontWeight="600"
                        textDecoration="line-through"
                        opacity="0.85"
                        fontFamily={FONT_SANS}
                      >
                        {line}
                      </text>
                    ))}
                    {mainLines.map((line, i) => (
                      <text
                        key={i}
                        x={el.x + 16}
                        y={el.y + (subLines.length > 0 ? 48 + subLines.length * 15 + 8 : 48) + i * 18}
                        fill={sp.text}
                        fontSize="13"
                        fontWeight="600"
                        fontFamily={FONT_SANS}
                      >
                        {line}
                      </text>
                    ))}
                  </>
                )}
              </g>
            );
          }

          if (el.kind === 'formula' || el.kind === 'banner') {
            const tp = palette.tones[el.tone];
            const isFormula = el.kind === 'formula';
            const { fillPath, stroke1, stroke2 } = sketchRectPaths(
              el.x,
              el.y,
              el.w,
              el.h,
              el.seed,
              1.4,
              14
            );
            const charsPerLine = Math.floor((el.w - 38) / (isFormula ? 8.6 : 7.3));
            const lines = wrapLines(el.label, Math.max(24, charsPerLine), 2);
            return (
              <g
                key={el.id}
                data-board-node="true"
                className={`bs-pop-in bs-board-item ${isInteractive ? 'cursor-pointer' : ''}`}
                style={{ opacity: nodeOpacity }}
                onClick={(e) => handleNodeClick(el, e)}
              >
                <path d={fillPath} fill={tp.fill} />
                <path
                  d={stroke1}
                  fill="none"
                  stroke={isSelected ? palette.ring : tp.stroke}
                  strokeWidth={isSelected ? '3' : '2'}
                />
                <path d={stroke2} fill="none" stroke={tp.stroke} strokeWidth="0.9" strokeOpacity="0.4" />
                <text
                  x={el.x + 20}
                  y={el.y + 23}
                  fill={tp.eyebrow}
                  fontSize="10"
                  fontWeight="700"
                  letterSpacing="1.4"
                  fontFamily={FONT_MONO}
                >
                  {el.eyebrow}
                </text>
                {el.citationIndex && (
                  <text
                    x={el.x + el.w - 18}
                    y={el.y + 23}
                    textAnchor="end"
                    fill={tp.eyebrow}
                    fontSize="10"
                    fontWeight="700"
                    opacity="0.75"
                    fontFamily={FONT_MONO}
                  >
                    [{el.citationIndex}]
                  </text>
                )}
                {hiddenRecall ? (
                  <g>
                    <rect
                      x={el.x + 20}
                      y={el.y + 38}
                      width={Math.min(240, el.w - 40)}
                      height={30}
                      rx={10}
                      fill="rgba(128,128,128,0.12)"
                      stroke={tp.stroke}
                      strokeDasharray="4 4"
                      strokeWidth="1.2"
                    />
                    <text
                      x={el.x + 20 + Math.min(240, el.w - 40) / 2}
                      y={el.y + 57}
                      textAnchor="middle"
                      fill={tp.eyebrow}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily={FONT_SANS}
                    >
                      Tap to reveal {isFormula ? 'formula' : 'takeaway'} ?
                    </text>
                  </g>
                ) : (
                  lines.map((line, i) => (
                    <text
                      key={i}
                      x={el.x + 20}
                      y={el.y + (lines.length === 1 ? 56 : 49 + i * 20)}
                      fill={tp.text}
                      fontSize={isFormula ? '14.5' : '14'}
                      fontWeight="600"
                      fontFamily={isFormula ? FONT_MONO : FONT_SANS}
                    >
                      {line}
                    </text>
                  ))
                )}
              </g>
            );
          }

          if (el.kind === 'ellipse') {
            const tp = palette.tones[el.tone];
            const cx = el.x + el.w / 2;
            const cy = el.y + el.h / 2;
            const rx = el.w / 2;
            const ry = el.h / 2;
            const { stroke1, stroke2 } = sketchEllipsePaths(cx, cy, rx, ry, el.seed, 2.1);
            const maxChars = Math.max(12, Math.floor((el.w - 44) / 8.2));
            const titleLines = wrapLines(el.label, maxChars, 3);
            const subLines = el.sublabel ? wrapLines(el.sublabel, maxChars + 4, 2) : [];
            const totalH = titleLines.length * 19 + subLines.length * 14 + (subLines.length ? 4 : 0);
            const startY = cy - totalH / 2 + 14;
            return (
              <g
                key={el.id}
                data-board-node="true"
                className={`bs-pop-in bs-board-item ${isInteractive ? 'cursor-pointer' : ''}`}
                style={{ opacity: nodeOpacity }}
                onMouseEnter={() => !drawMode && setHoveredId(el.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === el.id ? null : prev))}
                onClick={(e) => handleNodeClick(el, e)}
              >
                {(isNewThisStep || isSelected) && (
                  <ellipse
                    cx={cx}
                    cy={cy}
                    rx={rx + 6}
                    ry={ry + 6}
                    fill="none"
                    stroke={isSelected ? palette.ring : tp.stroke}
                    strokeWidth="2.4"
                    strokeDasharray={isNewThisStep && !isSelected ? '6 5' : undefined}
                    className={isNewThisStep && !isSelected ? 'bs-active-halo' : undefined}
                    opacity="0.82"
                  />
                )}
                <ellipse cx={cx + 2} cy={cy + 4} rx={rx - 1} ry={ry - 1} fill="rgba(0,0,0,0.12)" />
                <ellipse cx={cx} cy={cy} rx={rx - 1} ry={ry - 1} fill={tp.fill} />
                <path
                  d={stroke1}
                  fill="none"
                  stroke={isSelected ? palette.ring : tp.stroke}
                  strokeWidth={isSelected ? '3.4' : '2.5'}
                  strokeLinecap="round"
                />
                <path
                  d={stroke2}
                  fill="none"
                  stroke={isSelected ? palette.ring : tp.stroke}
                  strokeWidth="1.2"
                  strokeOpacity="0.52"
                />
                {el.badgeText && (
                  <g>
                    <rect
                      x={cx - 24}
                      y={el.y - 10}
                      width={48}
                      height={18}
                      rx={9}
                      fill={tp.badgeBg}
                    />
                    <text
                      x={cx}
                      y={el.y + 2.5}
                      textAnchor="middle"
                      fill={tp.badgeText}
                      fontSize="9.5"
                      fontWeight="800"
                      fontFamily={FONT_MONO}
                    >
                      {el.badgeText}
                    </text>
                  </g>
                )}
                {titleLines.map((line, i) => (
                  <text
                    key={i}
                    x={cx}
                    y={startY + i * 19}
                    textAnchor="middle"
                    fill={tp.text}
                    fontSize="16"
                    fontWeight="700"
                    fontFamily={FONT_SERIF}
                  >
                    {line}
                  </text>
                ))}
                {subLines.map((line, i) => (
                  <text
                    key={`s-${i}`}
                    x={cx}
                    y={startY + titleLines.length * 19 + 4 + i * 14}
                    textAnchor="middle"
                    fill={tp.sub}
                    fontSize="11.5"
                    fontWeight="500"
                    fontFamily={FONT_SANS}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          }

          // Default: sketched box
          const tp = palette.tones[el.tone];
          const { fillPath, stroke1, stroke2 } = sketchRectPaths(
            el.x,
            el.y,
            el.w,
            el.h,
            el.seed,
            1.6,
            13
          );
          const cx = el.x + el.w / 2;
          const cy = el.y + el.h / 2;
          const titleChars = Math.max(12, Math.floor((el.w - 26) / 7.8));
          const subChars = Math.max(15, Math.floor((el.w - 26) / 6.3));
          const titleLines = wrapLines(el.label, titleChars, 2);
          const subLines = el.sublabel ? wrapLines(el.sublabel, subChars, el.h >= 100 ? 3 : 2) : [];
          const totalH = titleLines.length * 17 + subLines.length * 14 + (subLines.length ? 4 : 0);
          const startY = cy - totalH / 2 + 13;
          const badgeW = el.badgeText ? Math.max(22, el.badgeText.length * 6.5 + 12) : 0;

          return (
            <g
              key={el.id}
              data-board-node="true"
              className={`bs-pop-in bs-board-item ${isInteractive ? 'cursor-pointer' : ''}`}
              style={{ opacity: nodeOpacity }}
              onMouseEnter={() => !drawMode && setHoveredId(el.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === el.id ? null : prev))}
              onClick={(e) => handleNodeClick(el, e)}
            >
              {(isNewThisStep || isSelected) && (
                <rect
                  x={el.x - 5}
                  y={el.y - 5}
                  width={el.w + 10}
                  height={el.h + 10}
                  rx={16}
                  fill="none"
                  stroke={isSelected ? palette.ring : tp.stroke}
                  strokeWidth="2.4"
                  strokeDasharray={isNewThisStep && !isSelected ? '6 5' : undefined}
                  className={isNewThisStep && !isSelected ? 'bs-active-halo' : undefined}
                  opacity="0.82"
                />
              )}
              <path d={fillPath} fill="rgba(0,0,0,0.1)" transform="translate(2, 4)" />
              <path d={fillPath} fill={tp.fill} />
              <path
                d={stroke1}
                fill="none"
                stroke={isSelected ? palette.ring : tp.stroke}
                strokeWidth={isSelected ? '3.2' : '2.1'}
                strokeLinecap="round"
              />
              <path d={stroke2} fill="none" stroke={tp.stroke} strokeWidth="0.95" strokeOpacity="0.42" />
              {el.badgeText && (
                <g>
                  <rect
                    x={el.x - 6}
                    y={el.y - 9}
                    width={badgeW}
                    height={19}
                    rx={9.5}
                    fill={tp.badgeBg}
                  />
                  <text
                    x={el.x - 6 + badgeW / 2}
                    y={el.y + 3.8}
                    textAnchor="middle"
                    fill={tp.badgeText}
                    fontSize="9.5"
                    fontWeight="800"
                    fontFamily={FONT_MONO}
                  >
                    {el.badgeText}
                  </text>
                </g>
              )}
              {titleLines.map((line, i) => (
                <text
                  key={i}
                  x={cx}
                  y={startY + i * 17}
                  textAnchor="middle"
                  fill={tp.text}
                  fontSize="14"
                  fontWeight="700"
                  fontFamily={FONT_SANS}
                >
                  {line}
                </text>
              ))}
              {hiddenRecall && subLines.length > 0 ? (
                <g>
                  <rect
                    x={cx - Math.min(72, (el.w - 28) / 2)}
                    y={startY + titleLines.length * 17 + 1}
                    width={Math.min(144, el.w - 28)}
                    height={22}
                    rx={8}
                    fill="rgba(128,128,128,0.14)"
                    stroke={tp.stroke}
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x={cx}
                    y={startY + titleLines.length * 17 + 15.5}
                    textAnchor="middle"
                    fill={tp.eyebrow}
                    fontSize="10.2"
                    fontWeight="700"
                    fontFamily={FONT_SANS}
                  >
                    Tap to reveal ?
                  </text>
                </g>
              ) : (
                subLines.map((line, i) => (
                  <text
                    key={`s-${i}`}
                    x={cx}
                    y={startY + titleLines.length * 17 + 4 + i * 14}
                    textAnchor="middle"
                    fill={tp.sub}
                    fontSize="11.2"
                    fontWeight="500"
                    fontFamily={FONT_SANS}
                  >
                    {line}
                  </text>
                ))
              )}
              {el.citationIndex && (
                <text
                  x={el.x + el.w - 10}
                  y={el.y + el.h - 8}
                  textAnchor="end"
                  fill={tp.eyebrow}
                  fontSize="9"
                  fontWeight="700"
                  opacity="0.65"
                  fontFamily={FONT_MONO}
                >
                  [{el.citationIndex}]
                </text>
              )}
            </g>
          );
        })}

        {/* Compact Color-Coded Role Legend + Interaction Cue (when board height >= 640) */}
        {board.height >= 640 && (
          <g opacity="0.82">
            {(() => {
              let cursorX = 44;
              return legendItems.map((item) => {
                const x = cursorX;
                cursorX += item.label.length * 6.4 + 34;
                return (
                  <g key={item.label}>
                    <circle cx={x + 5} cy={board.height - 26} r={5} fill={item.color} />
                    <text
                      x={x + 15}
                      y={board.height - 22}
                      fill={palette.subtitle}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily={FONT_SANS}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              });
            })()}
            <text
              x={board.width - 44}
              y={board.height - 22}
              textAnchor="end"
              fill={palette.subtitle}
              fontSize="10.8"
              fontWeight="500"
              opacity="0.78"
              fontFamily={FONT_SANS}
            >
              {recallMode
                ? 'Recall mode · click any card to check your answer'
                : drawMode
                  ? `${drawTool === 'eraser' ? 'Eraser' : drawTool === 'highlighter' ? 'Highlighter' : 'Pen'} active · annotations stay on top of the board`
                  : 'Hover a box to trace arrows · click to read details'}
            </text>
          </g>
        )}
      </svg>

      {/* Freehand Student Doodle Overlay */}
      <canvas
        ref={drawCanvasRef}
        width={board.width}
        height={board.height}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className={`absolute inset-0 h-full w-full touch-none ${
          drawMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
        }`}
      />
      </div>
    </div>
  );
});
