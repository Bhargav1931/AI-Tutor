import React from 'react';
import { Clock, FlaskConical, Lightbulb, ShieldCheck } from 'lucide-react';
import type { AnalogyBlock } from '@/types';

export function AnalogyPanel({ data }: { data: AnalogyBlock }) {
  return (
    <div className="space-y-3.5">
      <div className="grid gap-3 md:grid-cols-3">
        {data.analogies.map((a, idx) => (
          <div
            key={idx}
            className="flex flex-col rounded-xl border border-paper-border bg-paper p-3.5"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ochre">
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{a.everydayThing}</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink">{a.title}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{a.mapping}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-forest-border bg-forest-tint/55 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest">
              <FlaskConical className="h-4 w-4" />
              Try It: {data.miniActivity.title}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-ink-muted">
              <Clock className="h-3 w-3" /> {data.miniActivity.time}
            </span>
          </div>
          <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-ink-secondary">
            {data.miniActivity.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border border-paper-border bg-white p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-ochre" />
            Myth vs Truth
          </span>
          <p className="mt-2 rounded-lg bg-red-50/70 px-2.5 py-1.5 text-xs text-red-900">
            <span className="font-semibold">Myth:</span> {data.mythBuster.myth}
          </p>
          <p className="mt-1.5 rounded-lg bg-emerald-50/80 px-2.5 py-1.5 text-xs text-emerald-950">
            <span className="font-semibold">Truth:</span> {data.mythBuster.truth}
          </p>
        </div>
      </div>
    </div>
  );
}
