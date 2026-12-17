import type {
  BoardArrowElement,
  BoardElement,
  BoardLayout,
  BoardNodeElement,
  BoardTone,
  DiagramNode,
} from '@/types';
import { hashString } from './sketch';

export const BOARD_WIDTH = 1120;
export const BOARD_HEIGHT = 660;

export interface ConceptNodeInput {
  id: string;
  label: string;
  sublabel?: string;
  detail?: string;
  role: NonNullable<DiagramNode['role']>;
  citationIndex?: number;
}

export interface ConceptEdgeInput {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface BoardLayoutInput {
  title: string;
  oneLiner: string;
  badgeText: string;
  layout: BoardLayout;
  nodes: ConceptNodeInput[];
  edges: ConceptEdgeInput[];
  roughAnalogy?: string;
  formula?: string;
  commonMistake?: { myth: string; truth: string };
  bottomLine: string;
  coreCitationIndex?: number;
}

function roleToTone(role: ConceptNodeInput['role']): BoardTone {
  if (role === 'core') return 'primary';
  if (role === 'input') return 'amber';
  if (role === 'outcome') return 'sky';
  if (role === 'primary') return 'primary';
  return 'neutral';
}

interface BoxRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isEllipse?: boolean;
  step: number;
  role: ConceptNodeInput['role'];
}

function clipPointOnBox(
  rect: BoxRect,
  targetX: number,
  targetY: number,
  pad = 7
): { x: number; y: number } {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const dx = targetX - cx;
  const dy = targetY - cy;
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return { x: cx, y: cy };

  if (rect.isEllipse) {
    const rx = rect.w / 2 + pad;
    const ry = rect.h / 2 + pad;
    const angle = Math.atan2(dy, dx);
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
  }

  const hw = rect.w / 2 + pad;
  const hh = rect.h / 2 + pad;
  const scale = Math.min(
    Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity,
    Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity
  );
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/**
 * Compiles a structured concept graph into crisp, non-overlapping 1120x620
 * board elements grouped across 4 progressive teaching steps:
 *   Step 1: Header + core big-picture idea
 *   Step 2: Key pieces / inputs / first half of graph
 *   Step 3: How it connects / outcomes / remaining arrows & formula
 *   Step 4: Intuition sticky note + common mistake / bottom-line takeaway
 */
export function compileBoardLayout(input: BoardLayoutInput): BoardElement[] {
  const elements: BoardElement[] = [];
  const seedBase = hashString(`${input.title}|${input.layout}`);
  const nodes = input.nodes.slice(0, 7);

  const hasRightRail = Boolean(input.roughAnalogy?.trim() || input.commonMistake);
  // Shift main sketch block cleanly to center when there is no right-hand sticky rail
  const shiftX = hasRightRail ? 0 : 144;

  // ---- Header (Step 1) ----
  elements.push({
    id: 'board-header',
    kind: 'header',
    step: 1,
    x: 42,
    y: 24,
    w: hasRightRail ? 760 : 760,
    h: 82,
    label: input.title,
    sublabel: input.oneLiner,
    eyebrow: 'CONCEPT BOARD',
    tone: 'primary',
    seed: seedBase + 1,
  });

  elements.push({
    id: 'board-badge',
    kind: 'badge',
    step: 1,
    x: 834,
    y: 30,
    w: 244,
    h: 50,
    label: input.badgeText,
    eyebrow: 'CLASS & SUBJECT',
    tone: 'neutral',
    seed: seedBase + 2,
  });

  if (hasRightRail) {
    // Dashed classroom margin separating Sketch Zone (left) and Intuition Rail (right)
    elements.push({
      id: 'margin-divider',
      kind: 'divider',
      step: 4,
      x: 810,
      y: 124,
      w: 2,
      h: 350,
      label: '',
      tone: 'neutral',
      seed: seedBase + 3,
    });
  }

  // ---- Main Sketch Zone: x=40..792 (w=752, cx=416), y=126..472 (h=346, cy=299) ----
  const rectMap = new Map<string, BoxRect>();
  const positioned: Array<{
    node: ConceptNodeInput;
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'box' | 'ellipse';
    step: number;
    badge?: string;
  }> = [];

  const n = nodes.length;
  const cx = 416;
  const cy = 299;

  if (input.layout === 'flow') {
    const inputs = nodes.filter((nd) => nd.role === 'input');
    const outcomes = nodes.filter((nd) => nd.role === 'outcome');
    const cores = nodes.filter((nd) => nd.role !== 'input' && nd.role !== 'outcome');

    if (inputs.length >= 2 && cores.length >= 1 && outcomes.length >= 2 && n <= 6) {
      // Classic 2-1-2 input -> core -> output board (e.g. Photosynthesis)
      inputs.slice(0, 2).forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: 52,
          y: i === 0 ? 174 : 330,
          w: 192,
          h: 88,
          kind: 'box',
          step: 2,
          badge: `IN ${i + 1}`,
        });
      });
      cores.slice(0, 2).forEach((nd, i) => {
        const yPos = cores.length === 1 ? 222 : i === 0 ? 156 : 318;
        positioned.push({
          node: nd,
          x: 312,
          y: yPos,
          w: 208,
          h: cores.length === 1 ? 150 : 120,
          kind: 'ellipse',
          step: 1,
          badge: 'CORE',
        });
      });
      outcomes.slice(0, 2).forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: 588,
          y: i === 0 ? 174 : 330,
          w: 192,
          h: 88,
          kind: 'box',
          step: 3,
          badge: `OUT ${i + 1}`,
        });
      });
    } else if (n <= 4) {
      const gap = n <= 3 ? 44 : 28;
      const bw = Math.min(208, Math.floor((740 - (n - 1) * gap) / Math.max(1, n)));
      const bh = 128;
      const total = n * bw + (n - 1) * gap;
      const startX = cx - total / 2;
      nodes.forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: startX + i * (bw + gap),
          y: cy - bh / 2,
          w: bw,
          h: bh,
          kind: nd.role === 'core' ? 'ellipse' : 'box',
          step: i === 0 ? 1 : i <= Math.ceil((n - 1) / 2) ? 2 : 3,
          badge: `${i + 1}`,
        });
      });
    } else {
      // 5..7 nodes in a neat 2-row snake
      const topCount = Math.ceil(n / 2);
      const botCount = n - topCount;
      const gap = 36;
      const bw = 204;
      const bh = 108;
      const topStart = cx - (topCount * bw + (topCount - 1) * gap) / 2;
      const botStart = cx - (botCount * bw + (botCount - 1) * gap) / 2;
      nodes.forEach((nd, i) => {
        const isTop = i < topCount;
        const col = isTop ? i : i - topCount;
        positioned.push({
          node: nd,
          x: (isTop ? topStart : botStart) + col * (bw + gap),
          y: isTop ? 156 : 330,
          w: bw,
          h: bh,
          kind: nd.role === 'core' ? 'ellipse' : 'box',
          step: i === 0 ? 1 : isTop ? 2 : 3,
          badge: `${i + 1}`,
        });
      });
    }
  } else if (input.layout === 'cycle') {
    const rx = 236;
    const ry = 108;
    const bw = 190;
    const bh = 86;
    nodes.slice(0, 6).forEach((nd, i, arr) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / arr.length;
      positioned.push({
        node: nd,
        x: cx + rx * Math.cos(angle) - bw / 2,
        y: cy + ry * Math.sin(angle) - bh / 2,
        w: bw,
        h: bh,
        kind: i === 0 ? 'ellipse' : 'box',
        step: i === 0 ? 1 : i <= Math.ceil(arr.length / 2) - 1 ? 2 : 3,
        badge: `${i + 1}`,
      });
    });
  } else if (input.layout === 'breakdown') {
    const coreIdx = Math.max(0, nodes.findIndex((nd) => nd.role === 'core'));
    const root = nodes[coreIdx];
    const rest = nodes.filter((_, i) => i !== coreIdx);
    if (root) {
      positioned.push({
        node: root,
        x: cx - 134,
        y: 138,
        w: 268,
        h: 82,
        kind: 'ellipse',
        step: 1,
        badge: 'MAIN',
      });
    }
    if (rest.length <= 4) {
      const gap = 22;
      const bw = Math.min(200, Math.floor((740 - (rest.length - 1) * gap) / Math.max(1, rest.length)));
      const bh = 116;
      const total = rest.length * bw + (rest.length - 1) * gap;
      const startX = cx - total / 2;
      rest.forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: startX + i * (bw + gap),
          y: 318,
          w: bw,
          h: bh,
          kind: 'box',
          step: i < Math.ceil(rest.length / 2) ? 2 : 3,
          badge: `${i + 1}`,
        });
      });
    } else {
      // 3-tier hierarchy (1 root + 2 mid + rest leaves)
      const mid = rest.slice(0, 2);
      const leaves = rest.slice(2, 5);
      mid.forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: i === 0 ? 142 : 490,
          y: 256,
          w: 200,
          h: 74,
          kind: 'box',
          step: 2,
        });
      });
      const gap = 24;
      const lw = 212;
      const startX = cx - (leaves.length * lw + (leaves.length - 1) * gap) / 2;
      leaves.forEach((nd, i) => {
        positioned.push({
          node: nd,
          x: startX + i * (lw + gap),
          y: 374,
          w: lw,
          h: 78,
          kind: 'box',
          step: 3,
        });
      });
    }
  } else {
    // 'big-picture' radial mind-map around the hand-circled core concept
    const coreIdx = Math.max(0, nodes.findIndex((nd) => nd.role === 'core'));
    const center = nodes[coreIdx];
    const satellites = nodes.filter((_, i) => i !== coreIdx).slice(0, 6);
    if (center) {
      positioned.push({
        node: center,
        x: cx - 102,
        y: cy - 58,
        w: 204,
        h: 116,
        kind: 'ellipse',
        step: 1,
        badge: 'CORE',
      });
    }

    // Explicit balanced anchor coordinates inside x=40..792, y=130..468 (zero overlap with center ellipse)
    const anchorsByCount: Record<number, Array<{ x: number; y: number; w: number; h: number }>> = {
      1: [{ x: 560, y: 256, w: 206, h: 86 }],
      2: [
        { x: 52, y: 256, w: 204, h: 86 },
        { x: 576, y: 256, w: 204, h: 86 },
      ],
      3: [
        { x: 312, y: 132, w: 208, h: 80 },
        { x: 64, y: 360, w: 206, h: 84 },
        { x: 562, y: 360, w: 206, h: 84 },
      ],
      4: [
        { x: 54, y: 146, w: 204, h: 84 },
        { x: 574, y: 146, w: 204, h: 84 },
        { x: 574, y: 368, w: 204, h: 84 },
        { x: 54, y: 368, w: 204, h: 84 },
      ],
      5: [
        { x: 316, y: 130, w: 200, h: 74 },
        { x: 586, y: 196, w: 192, h: 78 },
        { x: 548, y: 382, w: 196, h: 78 },
        { x: 88, y: 382, w: 196, h: 78 },
        { x: 54, y: 196, w: 192, h: 78 },
      ],
      6: [
        { x: 320, y: 130, w: 192, h: 72 },
        { x: 584, y: 176, w: 190, h: 74 },
        { x: 584, y: 348, w: 190, h: 74 },
        { x: 320, y: 396, w: 192, h: 72 },
        { x: 58, y: 348, w: 190, h: 74 },
        { x: 58, y: 176, w: 190, h: 74 },
      ],
    };

    const anchors = anchorsByCount[satellites.length] ?? anchorsByCount[4];
    satellites.forEach((nd, i) => {
      const a = anchors[i];
      const halfStep = Math.ceil(satellites.length / 2);
      positioned.push({
        node: nd,
        x: a.x,
        y: a.y,
        w: a.w,
        h: a.h,
        kind: 'box',
        step: i < halfStep ? 2 : 3,
        badge: `${i + 1}`,
      });
    });
  }

  for (let i = 0; i < positioned.length; i++) {
    const p = positioned[i];
    const el: BoardNodeElement = {
      id: p.node.id,
      kind: p.kind,
      step: p.step,
      x: Math.round(p.x + shiftX),
      y: Math.round(p.y),
      w: Math.round(p.w),
      h: Math.round(p.h),
      label: p.node.label,
      sublabel: p.node.sublabel,
      detail: p.node.detail,
      tone: roleToTone(p.node.role),
      role: p.node.role,
      badgeText: p.badge,
      citationIndex: p.node.citationIndex,
      seed: seedBase + 100 + i * 17,
    };
    elements.push(el);
    rectMap.set(p.node.id, {
      id: p.node.id,
      x: el.x,
      y: el.y,
      w: el.w,
      h: el.h,
      isEllipse: p.kind === 'ellipse',
      step: p.step,
      role: p.node.role,
    });
  }

  // ---- Arrows ----
  input.edges.forEach((edge, i) => {
    const fromRect = rectMap.get(edge.from);
    const toRect = rectMap.get(edge.to);
    if (!fromRect || !toRect) return;
    const fx = fromRect.x + fromRect.w / 2;
    const fy = fromRect.y + fromRect.h / 2;
    const tx = toRect.x + toRect.w / 2;
    const ty = toRect.y + toRect.h / 2;
    const start = clipPointOnBox(fromRect, tx, ty, 6);
    const end = clipPointOnBox(toRect, fx, fy, 8);

    const mx = (start.x + end.x) / 2;
    const my = (start.y + end.y) / 2;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Slight organic curve outward for cycle, subtle arc for others
    const curveAmt = input.layout === 'cycle' ? -Math.min(34, dist * 0.2) : (i % 2 === 0 ? 1 : -1) * Math.min(18, dist * 0.08);
    const nx = (-dy / dist) * curveAmt;
    const ny = (dx / dist) * curveAmt;

    // Color-code causal flow so students immediately trace input -> core -> outcome
    let arrowTone: BoardTone = 'neutral';
    if (fromRect.role === 'input') arrowTone = 'amber';
    else if (toRect.role === 'outcome') arrowTone = 'sky';
    else if (fromRect.role === 'core') arrowTone = 'primary';

    const arrow: BoardArrowElement = {
      id: `edge-${i}-${edge.from}-${edge.to}`,
      kind: 'arrow',
      step: Math.max(fromRect.step, toRect.step),
      fromId: edge.from,
      toId: edge.to,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      cx: mx + nx,
      cy: my + ny,
      label: edge.label,
      tone: arrowTone,
      dashed: edge.dashed,
      seed: seedBase + 400 + i * 23,
    };
    elements.push(arrow);
  });

  // ---- Right Intuition Rail (only rendered when textbook has a real analogy or misconception) ----
  const analogyText = input.roughAnalogy?.trim();
  if (analogyText) {
    elements.push({
      id: 'sticky-analogy',
      kind: 'sticky',
      step: 4,
      x: 834,
      y: 136,
      w: 244,
      h: input.commonMistake ? 156 : 220,
      eyebrow: 'IN EVERYDAY TERMS',
      label: analogyText,
      detail: analogyText,
      tone: 'amber',
      rotate: -1.4,
      citationIndex: input.coreCitationIndex,
      seed: seedBase + 701,
    });
  }

  if (input.commonMistake) {
    elements.push({
      id: 'sticky-myth',
      kind: 'sticky',
      step: 4,
      x: 834,
      y: analogyText ? 312 : 176,
      w: 244,
      h: 168,
      eyebrow: 'COMMON MISTAKE',
      label: input.commonMistake.truth,
      sublabel: `Not: ${input.commonMistake.myth}`,
      detail: `Not: “${input.commonMistake.myth}” — ${input.commonMistake.truth}`,
      tone: 'rose',
      rotate: 1.2,
      seed: seedBase + 702,
    });
  }

  const takeawayStep = hasRightRail ? 4 : 3;

  // ---- Bottom Formula & Golden Rule Strip (leaves y=616..654 for visual legend) ----
  if (input.formula) {
    elements.push({
      id: 'bottom-formula',
      kind: 'formula',
      step: 3,
      x: 42,
      y: 514,
      w: 500,
      h: 92,
      eyebrow: 'KEY FORMULA',
      label: input.formula,
      detail: input.formula,
      tone: 'sky',
      citationIndex: input.coreCitationIndex,
      seed: seedBase + 801,
    });
    elements.push({
      id: 'bottom-takeaway',
      kind: 'banner',
      step: takeawayStep,
      x: 562,
      y: 514,
      w: 516,
      h: 92,
      eyebrow: 'KEY TAKEAWAY',
      label: input.bottomLine,
      detail: input.bottomLine,
      tone: 'primary',
      citationIndex: input.coreCitationIndex,
      seed: seedBase + 802,
    });
  } else {
    elements.push({
      id: 'bottom-takeaway',
      kind: 'banner',
      step: takeawayStep,
      x: 42,
      y: 518,
      w: 1036,
      h: 86,
      eyebrow: 'KEY TAKEAWAY',
      label: input.bottomLine,
      detail: input.bottomLine,
      tone: 'primary',
      citationIndex: input.coreCitationIndex,
      seed: seedBase + 803,
    });
  }

  return elements;
}

/**
 * Re-wires edges cleanly when a student explicitly switches the visual layout
 * (e.g. from Mind Map to Flow, Cycle, or Hierarchy Tree) while preserving any
 * existing textbook-authored edge labels between connected nodes.
 */
export function adaptEdgesForLayout(
  nodes: ConceptNodeInput[],
  existingEdges: ConceptEdgeInput[],
  targetLayout: BoardLayout,
  originalLayout: BoardLayout
): ConceptEdgeInput[] {
  if (nodes.length < 2) return existingEdges;
  if (targetLayout === originalLayout && existingEdges.length > 0) return existingEdges;

  const labelLookup = new Map<string, string>();
  for (const e of existingEdges) {
    if (e.label) {
      labelLookup.set(`${e.from}->${e.to}`, e.label);
    }
  }

  const core = nodes.find((n) => n.role === 'core') ?? nodes[0];
  const others = nodes.filter((n) => n.id !== core.id);

  if (targetLayout === 'flow') {
    const ordered = [
      ...nodes.filter((n) => n.role === 'input'),
      ...nodes.filter((n) => n.role === 'core'),
      ...nodes.filter((n) => n.role === 'primary' || n.role === 'secondary'),
      ...nodes.filter((n) => n.role === 'outcome'),
    ];
    const unique = ordered.filter((n, i) => ordered.findIndex((x) => x.id === n.id) === i);
    const out: ConceptEdgeInput[] = [];
    for (let i = 0; i < unique.length - 1; i++) {
      const a = unique[i];
      const b = unique[i + 1];
      out.push({
        from: a.id,
        to: b.id,
        label: labelLookup.get(`${a.id}->${b.id}`) ?? (i === 0 ? 'starts' : 'next'),
      });
    }
    return out;
  }

  if (targetLayout === 'cycle') {
    const out: ConceptEdgeInput[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % nodes.length];
      out.push({
        from: a.id,
        to: b.id,
        label: labelLookup.get(`${a.id}->${b.id}`),
      });
    }
    return out;
  }

  // 'big-picture' or 'breakdown' -> hub-and-spoke from core
  return others.map((o) => ({
    from: core.id,
    to: o.id,
    label: labelLookup.get(`${core.id}->${o.id}`) ?? (o.role === 'input' ? 'needs' : o.role === 'outcome' ? 'gives' : undefined),
  }));
}
