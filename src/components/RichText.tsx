'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface RichTextProps {
  text: string;
  onCitationClick?: (index: number) => void;
  className?: string;
}

function renderInline(line: string, onCitationClick?: (index: number) => void): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\d+\])/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-ink-secondary">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-paper-linen px-1.5 py-0.5 font-mono text-[0.86em] text-forest"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const citMatch = part.match(/^\[(\d+)\]$/);
    if (citMatch) {
      const idx = parseInt(citMatch[1], 10);
      return (
        <button
          key={i}
          type="button"
          onClick={() => onCitationClick?.(idx)}
          title={`Inspect textbook source [${idx}]`}
          className="mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-0.5 items-center justify-center rounded-full border border-forest-border bg-forest-tint px-1 font-mono text-[10px] font-semibold text-forest transition hover:bg-forest hover:text-white"
        >
          {idx}
        </button>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function RichText({ text, onCitationClick, className }: RichTextProps) {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  return (
    <div className={cn('space-y-2.5 leading-relaxed text-ink-secondary', className)}>
      {paragraphs.map((para, idx) => (
        <p key={idx}>{renderInline(para.trim(), onCitationClick)}</p>
      ))}
    </div>
  );
}
