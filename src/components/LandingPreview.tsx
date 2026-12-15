'use client';

import React, { useState } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

type DemoLevel = 4 | 10 | 11;
type DemoStyle = 'explain' | 'story' | 'formula';

const CONTENT: Record<DemoLevel, { label: string; cite: string; explain: string; story: string; formula: string }> = {
  4: {
    label: 'Class 4',
    cite: 'Living Science · Ch. 1 · p. 16',
    explain:
      'Think of a green leaf as the plant’s tiny solar-powered kitchen! Its green pigment (chlorophyll) traps sunlight, mixes water from the roots with carbon dioxide from the air, and cooks sweet glucose food — while releasing fresh oxygen for us to breathe.',
    story:
      'At 8 a.m. atop a mango tree, Lila the green leaf chef switched on her sunlight stove. “Water from roots — check! Air through stomata doors — check!” Moments later, she packed sweet sugar snacks and puffed crisp oxygen into the morning breeze.',
    formula: 'Water + Carbon dioxide  —(Sunlight)→  Glucose (Food) + Oxygen',
  },
  10: {
    label: 'Class 10',
    cite: 'NCERT Science · Ch. 6 · p. 95',
    explain:
      'Autotrophic photosynthesis occurs inside chloroplasts in three key events: (1) absorption of light energy by chlorophyll, (2) conversion to chemical energy plus photolysis (splitting H₂O into H₂ and O₂), and (3) reduction of CO₂ into glucose (C₆H₁₂O₆).',
    story:
      'Inside a guard-cell-monitored chloroplast, a photon struck chlorophyll like a starting gun — splitting a water molecule clean apart, freeing O₂ through the stoma, and handing energized hydrogen off to reduce CO₂ into a crisp glucose ring.',
    formula: '6CO₂ + 12H₂O  —(Sunlight / Chlorophyll)→  C₆H₁₂O₆ + 6O₂ + 6H₂O',
  },
  11: {
    label: 'Class 11',
    cite: 'NCERT Biology · Ch. 13 · p. 210',
    explain:
      'Spatially decoupled into thylakoid light reactions (non-cyclic Z-scheme across PS II and PS I driving chemiosmotic ATP synthesis & NADPH) and the stromal Calvin (C₃) cycle, where RuBisCO carboxylates RuBP into 3-PGA before reduction and regeneration.',
    story:
      'On the thylakoid membrane, PS II (P680) stripped electrons from water to charge molecular batteries — 18 ATP and 12 NADPH — which shuttled straight into the stroma so RuBisCO could lock six CO₂ molecules into a single glucose backbone.',
    formula: '6CO₂ + 18ATP + 12NADPH → C₆H₁₂O₆ + 18ADP + 18Pᵢ + 12NADP⁺',
  },
};

export function LandingPreview() {
  const [level, setLevel] = useState<DemoLevel>(4);
  const [style, setStyle] = useState<DemoStyle>('explain');
  const active = CONTENT[level];

  return (
    <div className="overflow-hidden rounded-3xl border border-paper-strong bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border bg-paper-linen/70 px-5 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest">
          <Sparkles className="h-3.5 w-3.5 text-ochre" />
          Try adapting the same question
        </span>
        <div className="flex rounded-lg border border-paper-strong bg-white p-0.5 text-xs">
          {([4, 10, 11] as DemoLevel[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLevel(l)}
              className={cn(
                'rounded-md px-2.5 py-1 font-semibold transition',
                level === l ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              Class {l}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex justify-end">
          <div className="rounded-2xl rounded-br-md bg-forest px-4 py-2 text-xs font-medium text-white sm:text-sm">
            “How do plants make food through photosynthesis?”
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-paper-border bg-paper p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-forest-tint px-2.5 py-0.5 text-[11px] font-semibold text-forest">
              Adapted for {active.label}
            </span>
            <div className="flex gap-1 text-[11px]">
              {(['explain', 'story', 'formula'] as DemoStyle[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 font-medium capitalize transition',
                    style === s
                      ? 'border-ochre bg-ochre-tint text-ochre'
                      : 'border-paper-border bg-white text-ink-muted hover:text-ink'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {style === 'formula' ? (
            <div className="rounded-xl border border-paper-strong bg-white p-4 text-center font-mono text-xs font-semibold text-forest sm:text-sm">
              {active.formula}
            </div>
          ) : (
            <p className="font-serif text-[15px] leading-relaxed text-ink">
              {style === 'story' ? active.story : active.explain}
            </p>
          )}

          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-ink-muted">
            <BookOpen className="h-3.5 w-3.5 text-forest" />
            <span>
              Cited source: <strong className="font-medium text-ink-secondary">[1] {active.cite}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
