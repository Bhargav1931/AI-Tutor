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

export interface StrokeRecord {
  color: string;
  width: number;
  points: Array<[number, number]>;
}

export interface ConceptBoardCanvasHandle {
  undoStroke: () => void;
  clearStrokes: () => void;
  exportPng: (filename: string) => Promise<void>;
}

interface ConceptBoardCanvasProps {
  board: ConceptBoard;
  theme: BoardTheme;
  visibleStep: number;
  selectedId: string | null;
  onSelectNode: (node: BoardNodeElement | null) => void;
  drawMode: boolean;
  inkColor: string;
  onStrokeCountChange?: (count: number) => void;
}

const FONT_SERIF = "'Fraunces', Georgia, serif";
const FONT_SANS = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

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
    inkColor,
    onStrokeCountChange,
  },
  ref
) {
  const palette = BOARD_THEMES[theme];
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<StrokeRecord[]>([]);
  const activeStrokeRef = useRef<StrokeRecord | null>(null);

  // Reset freehand sketches whenever a brand-new board is sketched
  useEffect(() => {
    setStrokes([]);
  }, [board.id]);

  useEffect(() => {
    onStrokeCountChange?.(strokes.length);
  }, [strokes.length, onStrokeCountChange]);

  // Repaint freehand doodle canvas
  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.points[0][0], s.points[0][1]);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i][0], s.points[i][1]);
      }
      ctx.stroke();
    }
  }, [strokes]);

  useImperativeHandle(
    ref,
    () => ({
      undoStroke: () => setStrokes((prev) => prev.slice(0, -1)),
      clearStrokes: () => setStrokes([]),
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
    const stroke: StrokeRecord = { color: inkColor, width: 3.4, points: [pt, [pt[0] + 0.2, pt[1] + 0.2]] };
    activeStrokeRef.current = stroke;
    const ctx = drawCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(pt[0], pt[1]);
      ctx.lineTo(pt[0] + 0.2, pt[1] + 0.2);
      ctx.stroke();
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawMode || !activeStrokeRef.current) return;
    const pt = toBoardCoords(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    pts.push(pt);
    const ctx = drawCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = activeStrokeRef.current.color;
      ctx.lineWidth = activeStrokeRef.current.width;
      ctx.beginPath();
      ctx.moveTo(prev[0], prev[1]);
      ctx.lineTo(pt[0], pt[1]);
      ctx.stroke();
    }
  }

  function finishStroke() {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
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

  const patternId = `bs-grid-${board.id}-${theme}`;

  return (
    <div
      className="relative w-full select-none overflow-hidden rounded-2xl border-2 shadow-card transition-colors duration-200"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.frame,
        aspectRatio: `${board.width} / ${board.height}`,
        boxShadow:
          theme === 'chalkboard'
            ? 'inset 0 0 80px rgba(0,0,0,0.34), 0 10px 28px rgba(15,32,29,0.16)'
            : undefined,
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
        {board.layout === 'cycle' && visibleStep >= 2 && (
          <g className="bs-pop-in" opacity="0.62">
            <text
              x={416}
              y={295}
              textAnchor="middle"
              fill={palette.subtitle}
              fontSize="13"
              fontWeight="600"
              fontFamily={FONT_SANS}
            >
              keeps
            </text>
            <text
              x={416}
              y={312}
              textAnchor="middle"
              fill={palette.subtitle}
              fontSize="13"
              fontWeight="600"
              fontFamily={FONT_SANS}
            >
              repeating ↻
            </text>
          </g>
        )}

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
          const labelW = ar.label ? Math.max(46, ar.label.length * 7 + 16) : 0;
          return (
            <g key={ar.id} className="bs-sketch-in">
              <path
                d={shaft}
                fill="none"
                stroke={palette.arrow}
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeDasharray={ar.dashed ? '7 6' : undefined}
                opacity="0.88"
              />
              <path
                d={head}
                fill="none"
                stroke={palette.arrow}
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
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
                    stroke={palette.arrow}
                    strokeOpacity="0.25"
                    strokeWidth="1"
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fill={palette.arrowLabelText}
                    fontSize="11"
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
          const isInteractive = Boolean(el.detail) && !drawMode;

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
            const underlineW = Math.min(el.w - 40, Math.max(220, el.label.length * 15.5));
            const underline = sketchUnderlinePath(el.x, el.y + 49, underlineW, el.seed + 5);
            const subLines = wrapLines(el.sublabel || '', 84, 2);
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
                  {el.eyebrow || 'ROUGH IDEA'}
                </text>
                <text
                  x={el.x}
                  y={el.y + 40}
                  fill={palette.title}
                  fontSize="30"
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
                transform={`rotate(${rot} ${cx} ${cy})`}
                className={`bs-pop-in ${isInteractive ? 'cursor-pointer' : ''}`}
                onClick={(e) => {
                  if (!isInteractive) return;
                  e.stopPropagation();
                  onSelectNode(isSelected ? null : el);
                }}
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
                className={`bs-pop-in ${isInteractive ? 'cursor-pointer' : ''}`}
                onClick={(e) => {
                  if (!isInteractive) return;
                  e.stopPropagation();
                  onSelectNode(isSelected ? null : el);
                }}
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
                {lines.map((line, i) => (
                  <text
                    key={i}
                    x={el.x + 20}
                    y={el.y + (lines.length === 1 ? 54 : 47 + i * 19)}
                    fill={tp.text}
                    fontSize={isFormula ? '14.5' : '14'}
                    fontWeight="600"
                    fontFamily={isFormula ? FONT_MONO : FONT_SANS}
                  >
                    {line}
                  </text>
                ))}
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
                className={`bs-pop-in ${isInteractive ? 'cursor-pointer' : ''}`}
                onClick={(e) => {
                  if (!isInteractive) return;
                  e.stopPropagation();
                  onSelectNode(isSelected ? null : el);
                }}
              >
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
              className={`bs-pop-in ${isInteractive ? 'cursor-pointer' : ''}`}
              onClick={(e) => {
                if (!isInteractive) return;
                e.stopPropagation();
                onSelectNode(isSelected ? null : el);
              }}
            >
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
              {subLines.map((line, i) => (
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
              ))}
            </g>
          );
        })}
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
  );
});
