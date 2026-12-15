'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Globe, Loader2, Upload } from 'lucide-react';
import type { TextbookChapter } from '@/types';
import { useUser } from './UserContext';
import { ALL_STANDARDS, formatStandard, getTierForStandard } from '@/lib/standards';
import { getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';
import { SubjectIcon } from './SubjectIcon';
import { cn } from '@/lib/utils';

type ChapterSummary = Pick<
  TextbookChapter,
  'id' | 'standard' | 'subjectSlug' | 'chapterNumber' | 'title' | 'pageRange' | 'source' | 'sourceKind'
> & { chunkCount: number };

export function SubjectsClient({
  initialChapters,
  requestedStandard,
  needsHydration = false,
}: {
  initialChapters: ChapterSummary[];
  requestedStandard?: number;
  needsHydration?: boolean;
}) {
  const { user } = useUser();
  const [chapters, setChapters] = useState<ChapterSummary[]>(initialChapters);
  const [loading, setLoading] = useState(needsHydration);

  useEffect(() => {
    if (!needsHydration) return;
    fetch('/api/textbooks', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.chapters) setChapters(data.chapters);
      })
      .finally(() => setLoading(false));
  }, [needsHydration]);

  const activeStd =
    requestedStandard && requestedStandard >= 1 && requestedStandard <= 12
      ? requestedStandard
      : user.standard;
  const tier = getTierForStandard(activeStd);

  const stdChapters = chapters
    .filter((c) => c.standard === activeStd)
    .sort((a, b) => a.chapterNumber - b.chapterNumber);

  const subjectSlugs = Array.from(
    new Set([...getSubjectsForStandard(activeStd), ...stdChapters.map((c) => c.subjectSlug)])
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest">
            Subject-Wise Material · {tier.stage}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-ink">
            {formatStandard(activeStd)} Textbooks
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Browse chapters cleanly by subject, upload a PDF, or import a textbook straight from a URL.
          </p>
        </div>
        <Link
          href="/library"
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
        >
          <Upload className="h-3.5 w-3.5" /> Upload / Import from URL
        </Link>
      </div>

      {/* Standard Switcher Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ALL_STANDARDS.map((s) => {
          const active = s === activeStd;
          const isMine = s === user.standard;
          return (
            <Link
              key={s}
              href={`/subjects?standard=${s}`}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition',
                active
                  ? 'border-forest bg-forest text-white shadow-soft'
                  : 'border-paper-border bg-white text-ink-secondary hover:border-forest-border hover:text-forest'
              )}
            >
              <span>Class {s}</span>
              {isMine && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[9px] leading-none',
                    active ? 'bg-white/20 text-white' : 'bg-ochre-tint text-ochre'
                  )}
                >
                  You
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Loading textbooks…
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {subjectSlugs.map((slug) => {
            const meta = getSubjectMeta(slug);
            const list = stdChapters.filter((c) => c.subjectSlug === slug);
            const totalChunks = list.reduce((sum, c) => sum + c.chunkCount, 0);
            const doneCount = list.filter((c) => user.completedChapterIds.includes(c.id)).length;

            return (
              <div
                key={slug}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-paper-border bg-white shadow-soft"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-paper-border p-5">
                    <div className="flex items-start gap-3.5">
                      <span
                        className={cn(
                          'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
                          meta.badgeClass
                        )}
                      >
                        <SubjectIcon slug={slug} className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="font-serif text-xl font-semibold text-ink">{meta.name}</h2>
                        <p className="mt-0.5 text-xs text-ink-secondary">{meta.description}</p>
                      </div>
                    </div>
                  </div>

                  {list.length === 0 ? (
                    <div className="p-5 text-xs text-ink-muted">
                      No chapters indexed yet for {formatStandard(activeStd)} {meta.name}.{' '}
                      <Link href="/library" className="font-semibold text-forest hover:underline">
                        Upload PDF or import URL →
                      </Link>
                    </div>
                  ) : (
                    <ul className="divide-y divide-paper-border">
                      {list.map((ch) => {
                        const done = user.completedChapterIds.includes(ch.id);
                        return (
                          <li key={ch.id}>
                            <Link
                              href={`/subjects/${slug}/${ch.id}`}
                              className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-paper"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11px] font-semibold text-ink-muted">
                                    Ch. {ch.chapterNumber}
                                  </span>
                                  {ch.source === 'uploaded' && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-ochre-tint px-1.5 py-0.5 text-[9px] font-bold uppercase text-ochre">
                                      {ch.sourceKind === 'url' && <Globe className="h-2.5 w-2.5" />}
                                      {ch.sourceKind === 'url' ? 'From URL' : 'Uploaded'}
                                    </span>
                                  )}
                                  <span className="text-[11px] text-ink-muted">{ch.pageRange}</span>
                                </div>
                                <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                                  {ch.title}
                                </p>
                              </div>
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-paper-border bg-paper-linen/40 px-5 py-3 text-xs">
                  <span className="text-ink-muted">
                    {doneCount}/{list.length} completed · {totalChunks} RAG chunks
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/tutor?subject=${slug}`}
                      className="font-semibold text-forest hover:underline"
                    >
                      Ask Tutor
                    </Link>
                    <Link
                      href={`/subjects/${slug}?standard=${activeStd}`}
                      className="font-semibold text-ink hover:underline"
                    >
                      Open shelf →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
