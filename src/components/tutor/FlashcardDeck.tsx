'use client';

import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, RotateCw } from 'lucide-react';
import type { FlashcardItem } from '@/types';
import { cn } from '@/lib/utils';

export function FlashcardDeck({ cards }: { cards: FlashcardItem[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [mastered, setMastered] = useState<Record<string, 'got' | 'review'>>({});

  if (cards.length === 0) return null;
  const current = cards[index] ?? cards[0];
  const gotCount = Object.values(mastered).filter((v) => v === 'got').length;

  function go(delta: number) {
    setFlipped(false);
    setShowHint(false);
    setIndex((prev) => (prev + delta + cards.length) % cards.length);
  }

  function mark(status: 'got' | 'review') {
    setMastered((prev) => ({ ...prev, [current.id]: status }));
    if (index < cards.length - 1) {
      go(1);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-paper-border bg-paper-linen/50 p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-ink">
          Card {index + 1} of {cards.length}
        </span>
        <span className="font-medium text-forest">
          {gotCount}/{cards.length} mastered
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-muted">
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${((index + 1) / cards.length) * 100}%` }}
        />
      </div>

      {/* 3D Flip Card */}
      <div className="flip-scene">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className={cn('flip-card block text-left focus:outline-none', flipped && 'is-flipped')}
          aria-label={flipped ? 'Show question side' : 'Flip card to reveal answer'}
        >
          {/* Front */}
          <div className="flip-face flex flex-col justify-between rounded-2xl border border-paper-strong bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ochre">
              <span>Question · Front</span>
              <span className="inline-flex items-center gap-1 text-ink-muted normal-case tracking-normal font-medium">
                <RotateCw className="h-3 w-3" /> Tap to flip
              </span>
            </div>
            <p className="my-4 font-serif text-lg font-semibold leading-snug text-ink sm:text-xl">
              {current.front}
            </p>
            <div className="text-xs text-ink-muted">
              {showHint && current.hint ? `Hint: ${current.hint}` : 'Think of your answer before flipping.'}
            </div>
          </div>

          {/* Back */}
          <div className="flip-face flip-face-back flex flex-col justify-between rounded-2xl border border-forest-border bg-forest p-5 text-white shadow-soft">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-forest-border">
              <span>Answer · Back</span>
              <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium text-white/80">
                <RotateCw className="h-3 w-3" /> Tap to flip back
              </span>
            </div>
            <p className="my-4 text-sm font-medium leading-relaxed text-white sm:text-base">
              {current.back}
            </p>
            <div className="text-xs text-white/75">{current.hint ?? 'Textbook-grounded definition'}</div>
          </div>
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => go(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-paper-strong bg-white text-ink-secondary hover:bg-paper-linen"
            aria-label="Previous card"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-paper-strong bg-white text-ink-secondary hover:bg-paper-linen"
            aria-label="Next card"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {current.hint && !flipped && (
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="ml-1 inline-flex items-center gap-1 rounded-lg border border-paper-strong bg-white px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-paper-linen"
            >
              <Eye className="h-3.5 w-3.5" />
              {showHint ? 'Hide hint' : 'Hint'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => mark('review')}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition',
              mastered[current.id] === 'review'
                ? 'border-ochre bg-ochre-tint text-ochre'
                : 'border-paper-strong bg-white text-ink-secondary hover:bg-ochre-tint'
            )}
          >
            Review again
          </button>
          <button
            type="button"
            onClick={() => mark('got')}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
              mastered[current.id] === 'got'
                ? 'border-forest bg-forest text-white'
                : 'border-forest-border bg-forest-tint text-forest hover:bg-forest hover:text-white'
            )}
          >
            <Check className="h-3.5 w-3.5" />
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
