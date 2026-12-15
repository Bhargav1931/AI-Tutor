/**
 * Deterministic, zero-dependency hand-sketched SVG path helpers.
 * Gives the AI Concept Board an authentic classroom chalk/marker feel
 * without jittering across React re-renders or requiring external packages.
 */

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jitter(rand: () => number, amount: number): number {
  return (rand() - 0.5) * 2 * amount;
}

function r(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

/** Smooth slightly-wobbly rounded rectangle (primary + faint second sketch pass). */
export function sketchRectPaths(
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  roughness = 1.6,
  radius = 12
): { fillPath: string; stroke1: string; stroke2: string } {
  const rand = mulberry32(seed);
  const rad = Math.min(radius, w / 4, h / 4);

  const buildPass = (amt: number, inset = 0) => {
    const x0 = x + inset;
    const y0 = y + inset;
    const x1 = x + w - inset;
    const y1 = y + h - inset;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const j = (s = amt) => jitter(rand, s);

    return [
      `M ${r(x0 + rad + j(amt * 0.6))} ${r(y0 + j())}`,
      `Q ${r(mx + j(amt * 0.8))} ${r(y0 + j(amt * 1.1))} ${r(x1 - rad + j(amt * 0.6))} ${r(y0 + j())}`,
      `Q ${r(x1 + j(amt * 0.5))} ${r(y0 + j(amt * 0.5))} ${r(x1 + j())} ${r(y0 + rad + j(amt * 0.6))}`,
      `Q ${r(x1 + j(amt * 1.1))} ${r(my + j(amt * 0.8))} ${r(x1 + j())} ${r(y1 - rad + j(amt * 0.6))}`,
      `Q ${r(x1 + j(amt * 0.5))} ${r(y1 + j(amt * 0.5))} ${r(x1 - rad + j(amt * 0.6))} ${r(y1 + j())}`,
      `Q ${r(mx + j(amt * 0.8))} ${r(y1 + j(amt * 1.1))} ${r(x0 + rad + j(amt * 0.6))} ${r(y1 + j())}`,
      `Q ${r(x0 + j(amt * 0.5))} ${r(y1 + j(amt * 0.5))} ${r(x0 + j())} ${r(y1 - rad + j(amt * 0.6))}`,
      `Q ${r(x0 + j(amt * 1.1))} ${r(my + j(amt * 0.8))} ${r(x0 + j())} ${r(y0 + rad + j(amt * 0.6))}`,
      `Q ${r(x0 + j(amt * 0.5))} ${r(y0 + j(amt * 0.5))} ${r(x0 + rad + j(amt * 0.6))} ${r(y0 + j())}`,
      'Z',
    ].join(' ');
  };

  const stroke1 = buildPass(roughness, 0);
  const stroke2 = buildPass(roughness * 1.15, 0.8);
  const fillPath = `M ${r(x + rad)} ${r(y)} H ${r(x + w - rad)} Q ${r(x + w)} ${r(y)} ${r(x + w)} ${r(y + rad)} V ${r(y + h - rad)} Q ${r(x + w)} ${r(y + h)} ${r(x + w - rad)} ${r(y + h)} H ${r(x + rad)} Q ${r(x)} ${r(y + h)} ${r(x)} ${r(y + h - rad)} V ${r(y + rad)} Q ${r(x)} ${r(y)} ${r(x + rad)} ${r(y)} Z`;
  return { fillPath, stroke1, stroke2 };
}

/** Hand-drawn double ellipse (classic teacher circle around a core idea). */
export function sketchEllipsePaths(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  roughness = 2.2
): { stroke1: string; stroke2: string } {
  const rand = mulberry32(seed);
  const buildPass = (amt: number, scale = 1, startOffset = 0) => {
    const steps = 20;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= steps + 1; i++) {
      const theta = startOffset + (i / steps) * Math.PI * 2;
      const px = cx + rx * scale * Math.cos(theta) + jitter(rand, amt);
      const py = cy + ry * scale * Math.sin(theta) + jitter(rand, amt);
      pts.push([px, py]);
    }
    const d: string[] = [`M ${r(pts[0][0])} ${r(pts[0][1])}`];
    for (let i = 1; i < pts.length - 1; i++) {
      const xc = (pts[i][0] + pts[i + 1][0]) / 2;
      const yc = (pts[i][1] + pts[i + 1][1]) / 2;
      d.push(`Q ${r(pts[i][0])} ${r(pts[i][1])} ${r(xc)} ${r(yc)}`);
    }
    return d.join(' ');
  };

  return {
    stroke1: buildPass(roughness, 1, -0.3),
    stroke2: buildPass(roughness * 1.25, 1.03, 0.2),
  };
}

/** Gently wavy chalk underline for headings. */
export function sketchUnderlinePath(x: number, y: number, w: number, seed: number): string {
  const rand = mulberry32(seed);
  const segs = Math.max(3, Math.round(w / 90));
  const step = w / segs;
  const parts = [`M ${r(x)} ${r(y + jitter(rand, 1.2))}`];
  for (let i = 0; i < segs; i++) {
    const mx = x + step * (i + 0.5);
    const ex = x + step * (i + 1);
    parts.push(`Q ${r(mx)} ${r(y + jitter(rand, 2.8))} ${r(ex)} ${r(y + jitter(rand, 1.3))}`);
  }
  return parts.join(' ');
}

/** Curved hand-drawn connector arrow + open chalk arrowhead. */
export function sketchArrowPaths(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  seed: number
): { shaft: string; head: string; midX: number; midY: number } {
  const rand = mulberry32(seed);
  const jx = cx + jitter(rand, 2.2);
  const jy = cy + jitter(rand, 2.2);
  const shaft = `M ${r(x1)} ${r(y1)} Q ${r(jx)} ${r(jy)} ${r(x2)} ${r(y2)}`;

  // Tangent at end of quadratic Bezier is (x2 - cx, y2 - cy)
  const angle = Math.atan2(y2 - jy, x2 - jx);
  const headLen = 11.5;
  const spread = 0.5;
  const lx = x2 - headLen * Math.cos(angle - spread) + jitter(rand, 0.7);
  const ly = y2 - headLen * Math.sin(angle - spread) + jitter(rand, 0.7);
  const rx = x2 - headLen * Math.cos(angle + spread) + jitter(rand, 0.7);
  const ry = y2 - headLen * Math.sin(angle + spread) + jitter(rand, 0.7);
  const head = `M ${r(lx)} ${r(ly)} L ${r(x2)} ${r(y2)} L ${r(rx)} ${r(ry)}`;

  // Midpoint at t = 0.5 of quadratic Bezier
  const midX = 0.25 * x1 + 0.5 * jx + 0.25 * x2;
  const midY = 0.25 * y1 + 0.5 * jy + 0.25 * y2;
  return { shaft, head, midX, midY };
}

/** Word-wraps text cleanly to fit inside an SVG node without overflowing. */
export function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else if (!current) {
      lines.push(word.slice(0, Math.max(4, maxChars - 1)) + '…');
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // If words were left over or the final line exceeds maxChars, truncate gracefully
  const consumed = lines.join(' ').replace(/…$/, '').length;
  if (lines.length === maxLines && consumed < cleaned.length - 1) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > maxChars - 1 ? `${last.slice(0, maxChars - 2).trimEnd()}…` : `${last.trimEnd()}…`;
  } else if (lines.length > 0 && lines[lines.length - 1].length > maxChars) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, maxChars - 1).trimEnd()}…`;
  }

  return lines.slice(0, maxLines);
}
