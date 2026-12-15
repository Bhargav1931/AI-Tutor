'use client';

import React, { useId, useMemo, useState } from 'react';
import type { DiagramNode, DiagramSpec } from '@/types';

const ROLE_STYLES: Record<
  NonNullable<DiagramNode['role']>,
  { fill: string; stroke: string; text: string; sub: string }
> = {
  core: { fill: '#14534B', stroke: '#0E3E38', text: '#FFFFFF', sub: '#D2EAE4' },
  primary: { fill: '#E7F2EF', stroke: '#14534B', text: '#0E3E38', sub: '#3B665F' },
  input: { fill: '#FCF2E1', stroke: '#B86E14', text: '#6D3E08', sub: '#8A5412' },
  outcome: { fill: '#E9F0FA', stroke: '#234B8A', text: '#173564', sub: '#3B5C92' },
  secondary: { fill: '#F3EFE6', stroke: '#9B917B', text: '#1B1F23', sub: '#4E5660' },
};

interface PositionedNode extends DiagramNode {
  x: number;
  y: number;
  w: number;
  h: number;
}

function computeLayout(spec: DiagramSpec): { width: number; height: number; nodes: PositionedNode[] } {
  const nodes = spec.nodes.slice(0, 8);
  const n = nodes.length;
  const W = 720;
  const H = spec.layout === 'flow' ? 270 : spec.layout === 'cycle' ? 350 : 360;

  if (spec.layout === 'flow') {
    // Check if there are multiple input/outcome branches (e.g. photosynthesis 2-1-2)
    const inputs = nodes.filter((nd) => nd.role === 'input');
    const outcomes = nodes.filter((nd) => nd.role === 'outcome');
    const cores = nodes.filter((nd) => nd.role !== 'input' && nd.role !== 'outcome');
    if (inputs.length >= 2 && cores.length >= 1 && outcomes.length >= 2 && n <= 6) {
      const positioned: PositionedNode[] = [];
      const nw = 176;
      const nh = 68;
      inputs.forEach((nd, i) =>
        positioned.push({
          ...nd,
          x: 112,
          y: inputs.length === 2 ? (i === 0 ? 78 : 192) : 60 + i * 75,
          w: nw,
          h: nh,
        })
      );
      cores.forEach((nd, i) =>
        positioned.push({
          ...nd,
          x: 360,
          y: cores.length === 1 ? 135 : 85 + i * 100,
          w: 176,
          h: 74,
        })
      );
      outcomes.forEach((nd, i) =>
        positioned.push({
          ...nd,
          x: 608,
          y: outcomes.length === 2 ? (i === 0 ? 78 : 192) : 60 + i * 75,
          w: nw,
          h: nh,
        })
      );
      return { width: W, height: H, nodes: positioned };
    }

    const cols = Math.max(1, n);
    const nw = Math.min(168, Math.floor((W - 60 - (cols - 1) * 32) / cols));
    const totalW = cols * nw + (cols - 1) * 32;
    const startX = (W - totalW) / 2 + nw / 2;
    return {
      width: W,
      height: 220,
      nodes: nodes.map((nd, i) => ({
        ...nd,
        x: startX + i * (nw + 32),
        y: 110,
        w: nw,
        h: 74,
      })),
    };
  }

  if (spec.layout === 'cycle') {
    const cx = W / 2;
    const cy = H / 2;
    const rx = 215;
    const ry = 105;
    return {
      width: W,
      height: H,
      nodes: nodes.map((nd, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        return {
          ...nd,
          x: cx + rx * Math.cos(angle),
          y: cy + ry * Math.sin(angle),
          w: 184,
          h: 66,
        };
      }),
    };
  }

  if (spec.layout === 'hierarchy') {
    const core = nodes[0];
    const rest = nodes.slice(1);
    const midCount = Math.min(2, rest.length);
    const mid = rest.slice(0, midCount);
    const leaves = rest.slice(midCount);
    const positioned: PositionedNode[] = [
      { ...core, x: W / 2, y: 58, w: 190, h: 62 },
    ];
    mid.forEach((nd, i) => {
      positioned.push({
        ...nd,
        x: mid.length === 1 ? W / 2 : 210 + i * 300,
        y: 170,
        w: 184,
        h: 62,
      });
    });
    if (leaves.length > 0) {
      const gap = 22;
      const lw = Math.min(182, (W - 64 - (leaves.length - 1) * gap) / leaves.length);
      const total = leaves.length * lw + (leaves.length - 1) * gap;
      const sx = (W - total) / 2 + lw / 2;
      leaves.forEach((nd, i) => {
        positioned.push({ ...nd, x: sx + i * (lw + gap), y: 288, w: lw, h: 62 });
      });
    }
    return { width: W, height: 356, nodes: positioned };
  }

  // concept-map radial
  const center = nodes[0];
  const satellites = nodes.slice(1);
  const cx = W / 2;
  const cy = H / 2;
  const rx = 240;
  const ry = 118;
  return {
    width: W,
    height: H,
    nodes: [
      { ...center, x: cx, y: cy, w: 176, h: 72 },
      ...satellites.map((nd, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, satellites.length);
        return {
          ...nd,
          x: cx + rx * Math.cos(angle),
          y: cy + ry * Math.sin(angle),
          w: 178,
          h: 62,
        };
      }),
    ],
  };
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= maxChars) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function rectBorderOffset(ux: number, uy: number, w: number, h: number, extra = 0): number {
  const tx = Math.abs(ux) > 1e-4 ? w / 2 / Math.abs(ux) : Infinity;
  const ty = Math.abs(uy) > 1e-4 ? h / 2 / Math.abs(uy) : Infinity;
  return Math.min(tx, ty) + extra;
}

export function DiagramRenderer({ diagram }: { diagram: DiagramSpec }) {
  const uid = useId().replace(/:/g, '');
  const markerId = `bookspark-arrow-${uid}`;
  const layout = useMemo(() => computeLayout(diagram), [diagram]);
  const [selectedId, setSelectedId] = useState<string>(diagram.nodes[0]?.id ?? '');
  const nodeMap = useMemo(
    () => new Map(layout.nodes.map((n) => [n.id, n])),
    [layout.nodes]
  );
  const activeNode = nodeMap.get(selectedId) ?? layout.nodes[0];

  return (
    <div className="overflow-hidden rounded-2xl border border-paper-border bg-paper">
      <div className="flex items-center justify-between border-b border-paper-border bg-paper-linen/70 px-4 py-2.5">
        <span className="text-xs font-semibold tracking-wide text-ink">{diagram.title}</span>
        <span className="rounded-full border border-paper-strong bg-white px-2 py-0.5 text-[10px] font-medium capitalize text-ink-muted">
          {diagram.layout.replace('-', ' ')} · interactive
        </span>
      </div>

      <div className="overflow-x-auto bg-white px-2 py-3">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full min-w-[500px] max-w-[720px]"
          role="img"
          aria-label={diagram.title}
        >
          <defs>
            <marker
              id={markerId}
              markerWidth="9"
              markerHeight="9"
              refX="7"
              refY="4.5"
              orient="auto"
            >
              <path d="M1,1.5 L7.5,4.5 L1,7.5 Z" fill="#5D6B67" />
            </marker>
          </defs>

          {/* Edges */}
          {diagram.edges.map((edge, idx) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist;
            const uy = dy / dist;
            const padFrom = rectBorderOffset(ux, uy, from.w, from.h, 2);
            const padTo = rectBorderOffset(ux, uy, to.w, to.h, 5);
            const x1 = from.x + ux * padFrom;
            const y1 = from.y + uy * padFrom;
            const x2 = to.x - ux * padTo;
            const y2 = to.y - uy * padTo;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const isHighlighted = edge.from === selectedId || edge.to === selectedId;

            return (
              <g key={idx}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isHighlighted ? '#14534B' : '#A9A190'}
                  strokeWidth={isHighlighted ? 2.4 : 1.7}
                  markerEnd={`url(#${markerId})`}
                />
                {edge.label && (
                  <g>
                    <rect
                      x={mx - edge.label.length * 3.4 - 6}
                      y={my - 9}
                      width={edge.label.length * 6.8 + 12}
                      height={18}
                      rx={9}
                      fill="#FAF8F4"
                      stroke="#E4DECF"
                      strokeWidth={1}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="500"
                      fill="#4E5660"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {layout.nodes.map((node) => {
            const palette = ROLE_STYLES[node.role ?? 'secondary'];
            const isSelected = node.id === selectedId;
            const titleLines = wrapLines(node.label, Math.max(12, Math.floor(node.w / 8.5)));
            const subLines = node.sublabel
              ? wrapLines(node.sublabel, Math.max(16, Math.floor(node.w / 6.7)))
              : [];

            return (
              <g
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                onMouseEnter={() => setSelectedId(node.id)}
                className="cursor-pointer transition-opacity"
              >
                <rect
                  x={node.x - node.w / 2}
                  y={node.y - node.h / 2}
                  width={node.w}
                  height={node.h}
                  rx={12}
                  fill={palette.fill}
                  stroke={isSelected ? '#B86E14' : palette.stroke}
                  strokeWidth={isSelected ? 2.8 : 1.6}
                />
                <text
                  x={node.x}
                  y={node.y - (subLines.length > 0 ? 7 : -3)}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="700"
                  fill={palette.text}
                >
                  {titleLines.map((line, li) => (
                    <tspan key={li} x={node.x} dy={li === 0 ? 0 : 14}>
                      {line}
                    </tspan>
                  ))}
                </text>
                {subLines.length > 0 && (
                  <text
                    x={node.x}
                    y={node.y + (titleLines.length > 1 ? 18 : 11)}
                    textAnchor="middle"
                    fontSize="10"
                    fill={palette.sub}
                  >
                    {subLines[0]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-col gap-1 border-t border-paper-border bg-paper-linen/40 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-secondary">
          {activeNode ? (
            <>
              <span className="font-semibold text-forest">{activeNode.label}:</span>{' '}
              {activeNode.sublabel || 'Core concept node'}
            </>
          ) : (
            diagram.caption
          )}
        </p>
        <p className="text-[11px] text-ink-muted sm:max-w-[42%] sm:text-right">{diagram.caption}</p>
      </div>
    </div>
  );
}
