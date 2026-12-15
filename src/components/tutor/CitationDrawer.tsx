'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, X } from 'lucide-react';
import type { Citation } from '@/types';
import { getSubjectMeta } from '@/lib/subjects';
import { cn } from '@/lib/utils';

export function CitationDrawer({
  citation,
  onClose,
}: {
  citation: Citation | null;
  onClose: () => void;
}) {
  if (!citation) return null;
  const subj = getSubjectMeta(citation.subjectSlug);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-ink/25 backdrop-blur-[1px]" onClick={onClose} />
      <aside
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-paper-border bg-paper shadow-2xl"
        aria-label="Textbook citation source"
      >
        <div className="flex items-center justify-between border-b border-paper-border bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-tint font-mono text-xs font-bold text-forest">
              [{citation.index}]
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">Retrieved Textbook Passage</h3>
              <p className="text-[11px] text-ink-muted">RAG relevance match: {citation.score}%</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-linen hover:text-ink"
            aria-label="Close source panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-semibold', subj.badgeClass)}>
              {subj.name}
            </span>
            <span className="rounded-full border border-paper-border bg-white px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
              Class {citation.standard}
            </span>
            <span className="rounded-full border border-paper-border bg-white px-2.5 py-0.5 font-mono text-xs text-ink-secondary">
              Page {citation.page}
            </span>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-muted">{citation.bookTitle}</p>
            <h4 className="mt-0.5 font-serif text-xl font-semibold text-ink">
              {citation.chapterTitle}
            </h4>
            <p className="mt-0.5 text-sm font-medium text-forest">{citation.sectionHeading}</p>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-muted">
            <div
              className="h-full rounded-full bg-forest"
              style={{ width: `${citation.score}%` }}
            />
          </div>

          <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-soft">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <BookOpen className="h-3.5 w-3.5 text-forest" /> Matched Excerpt
            </p>
            <p className="font-serif text-[15px] leading-relaxed text-ink">
              “{citation.excerpt}”
            </p>
          </div>
        </div>

        <div className="border-t border-paper-border bg-white p-4">
          <Link
            href={`/subjects/${citation.subjectSlug}/${citation.chapterId}#${citation.sectionId}`}
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-hover"
          >
            Open in Textbook Reader
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
