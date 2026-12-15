'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, Sparkles } from 'lucide-react';
import type { StepBlock } from '@/types';
import { cn } from '@/lib/utils';

export function StepsWalkthrough({ steps }: { steps: StepBlock[] }) {
  const [revealed, setRevealed] = useState(Math.min(2, steps.length));
  if (steps.length === 0) return null;

  const allShown = revealed >= steps.length;

  return (
    <div className="space-y-3 rounded-2xl border border-paper-border bg-paper-linen/45 p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-ink">
          Step-by-Step Walkthrough ({Math.min(revealed, steps.length)} of {steps.length} shown)
        </span>
        <button
          type="button"
          onClick={() => setRevealed(allShown ? 1 : steps.length)}
          className="font-medium text-forest hover:underline"
        >
          {allShown ? 'Collapse to Step 1' : 'Show all steps'}
        </button>
      </div>

      <ol className="space-y-2.5">
        {steps.slice(0, revealed).map((step, idx) => {
          const isLast = idx === steps.length - 1;
          return (
            <li
              key={step.stepNumber}
              className="flex gap-3 rounded-xl border border-paper-border bg-white p-3.5"
            >
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold',
                  isLast ? 'bg-forest text-white' : 'bg-forest-tint text-forest'
                )}
              >
                {isLast ? <Check className="h-3.5 w-3.5" /> : step.stepNumber}
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-semibold text-ink">{step.title}</p>
                <p className="text-sm leading-relaxed text-ink-secondary">{step.detail}</p>
                {step.formula && (
                  <div className="inline-block rounded-lg border border-paper-border bg-paper px-2.5 py-1 font-mono text-xs text-forest">
                    {step.formula}
                  </div>
                )}
                {step.tip && (
                  <p className="flex items-start gap-1.5 text-xs text-ochre">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{step.tip}</span>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!allShown && (
        <button
          type="button"
          onClick={() => setRevealed((r) => Math.min(steps.length, r + 1))}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-forest-border bg-white py-2 text-xs font-semibold text-forest transition hover:bg-forest-tint"
        >
          <ChevronDown className="h-4 w-4" />
          Reveal Step {revealed + 1} of {steps.length}
        </button>
      )}
    </div>
  );
}
