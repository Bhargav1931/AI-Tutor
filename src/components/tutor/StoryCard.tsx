import React from 'react';
import { BookOpenText, Sparkles } from 'lucide-react';
import type { StoryBlock } from '@/types';

export function StoryCard({ story }: { story: StoryBlock }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-ochre-border bg-gradient-to-b from-ochre-tint/55 to-white">
      <div className="border-b border-ochre-border/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ochre">
          <BookOpenText className="h-3.5 w-3.5" />
          <span>Story Mode</span>
          <span className="text-paper-strong">·</span>
          <span className="normal-case tracking-normal font-medium text-ink-secondary">
            Starring {story.character}
          </span>
        </div>
        <h4 className="mt-1 font-serif text-lg font-semibold text-ink">{story.title}</h4>
        <p className="text-xs italic text-ink-muted">Setting: {story.setting}</p>
      </div>

      <div className="divide-y divide-paper-border px-5">
        {story.beats.map((beat, idx) => (
          <div key={idx} className="py-3.5">
            <p className="text-xs font-semibold text-forest">{beat.heading}</p>
            <p className="mt-1.5 font-serif text-[15px] leading-relaxed text-ink">
              {beat.narrative}
            </p>
            <p className="mt-2 inline-block rounded-lg bg-forest-tint/70 px-2.5 py-1 text-[11px] font-medium text-forest">
              Textbook link: {beat.conceptLink}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 border-t border-ochre-border/70 bg-ochre-tint/50 px-5 py-3 text-xs text-ink">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-ochre" />
        <p className="leading-relaxed">
          <span className="font-semibold">Remember this picture:</span> {story.takeaway}
        </p>
      </div>
    </div>
  );
}
