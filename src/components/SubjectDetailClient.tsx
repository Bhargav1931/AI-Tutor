'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  MessageSquareText,
} from 'lucide-react';
import type { SubjectSlug, TextbookChapter } from '@/types';
import { useUser } from './UserContext';
import { getSubjectMeta } from '@/lib/subjects';
import { formatStandard } from '@/lib/standards';
import { SubjectIcon } from './SubjectIcon';
import { NcertPortalBrowser } from './NcertPortalBrowser';
import { NCERT_CATALOG } from '@/data/ncert-catalog';
import { cn } from '@/lib/utils';

type ChapterCard = Pick<
  TextbookChapter,
  | 'id'
  | 'standard'
  | 'subjectSlug'
  | 'chapterNumber'
  | 'bookTitle'
  | 'title'
  | 'summary'
  | 'pageRange'
  | 'estimatedMinutes'
  | 'tags'
  | 'source'
  | 'sourceKind'
  | 'sourceUrl'
> & { chunkCount: number };

export function SubjectDetailClient({
  slug,
  initialChapters,
  stdParam,
  needsHydration = false,
}: {
  slug: SubjectSlug;
  initialChapters: ChapterCard[];
  stdParam?: string;
  needsHydration?: boolean;
}) {
  const { user } = useUser();
  const [chapters, setChapters] = useState<ChapterCard[]>(initialChapters);
  const [loading, setLoading] = useState(needsHydration);
  const meta = getSubjectMeta(slug);

  useEffect(() => {
    if (!needsHydration) return;
    fetch(`/api/textbooks?subject=${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.chapters) setChapters(data.chapters);
      })
      .finally(() => setLoading(false));
  }, [needsHydration, slug]);

  const parsedStd = stdParam && stdParam !== 'all' ? parseInt(stdParam, 10) : NaN;
  const stdFilter: 'all' | number =
    stdParam === 'all'
      ? 'all'
      : !Number.isNaN(parsedStd) && parsedStd >= 1 && parsedStd <= 12
        ? parsedStd
        : user.standard;

  const availableStandards = useMemo(() => {
    const set = new Set<number>(chapters.map((c) => c.standard));
    for (const b of NCERT_CATALOG) {
      if (b.subjectSlug === slug) set.add(b.standard);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [chapters, slug]);
  const ncertBooksForSubject = useMemo(
    () => NCERT_CATALOG.filter((b) => b.subjectSlug === slug),
    [slug]
  );
  const ncertChapterCountForScope = useMemo(
    () =>
      ncertBooksForSubject
        .filter((b) => stdFilter === 'all' || b.standard === stdFilter)
        .reduce((sum, b) => sum + b.chapterCount, 0),
    [ncertBooksForSubject, stdFilter]
  );
  const importedSourceUrls = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of chapters) {
      if (c.sourceUrl && (c.source === 'uploaded' || c.source === 'ncert')) {
        map.set(c.sourceUrl, c.id);
      }
    }
    return map;
  }, [chapters]);
  const visible = (
    stdFilter === 'all' ? chapters : chapters.filter((c) => c.standard === stdFilter)
  ).sort((a, b) => a.standard - b.standard || a.chapterNumber - b.chapterNumber);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href={`/subjects?standard=${typeof stdFilter === 'number' ? stdFilter : user.standard}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-forest"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Subjects
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-paper-border bg-white p-6 shadow-soft">
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border',
              meta.badgeClass
            )}
          >
            <SubjectIcon slug={slug} className="h-6 w-6" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif text-3xl font-semibold text-ink">{meta.name}</h1>
              {ncertChapterCountForScope > 0 && (
                <span className="rounded-full bg-forest-tint px-2.5 py-0.5 font-mono text-xs font-semibold text-forest">
                  {ncertChapterCountForScope} NCERT chapters
                </span>
              )}
            </div>
            <p className="mt-1 max-w-xl text-sm text-ink-secondary">{meta.description}</p>
          </div>
        </div>
        <Link
          href={`/tutor?subject=${slug}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
        >
          <MessageSquareText className="h-4 w-4" />
          Ask Tutor about {meta.shortName}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          href={`/subjects/${slug}?standard=all`}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-semibold transition',
            stdFilter === 'all'
              ? 'border-forest bg-forest text-white'
              : 'border-paper-border bg-white text-ink-secondary hover:border-forest-border'
          )}
        >
          All Classes ({chapters.length})
        </Link>
        {availableStandards.map((s) => (
          <Link
            key={s}
            href={`/subjects/${slug}?standard=${s}`}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold transition',
              stdFilter === s
                ? 'border-forest bg-forest text-white'
                : 'border-paper-border bg-white text-ink-secondary hover:border-forest-border'
            )}
          >
            {formatStandard(s)} {s === user.standard ? '(You)' : ''}
          </Link>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Loading chapters…
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-paper-border bg-white p-6 text-center">
          <p className="text-sm font-medium text-ink">
            No pre-loaded interactive {meta.name} chapters for this class yet — browse the official
            NCERT chapters below to read, sketch, or import in one click.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visible.map((ch) => {
            const done = user.completedChapterIds.includes(ch.id);
            return (
              <Link
                key={ch.id}
                href={`/subjects/${slug}/${ch.id}`}
                className="group block rounded-2xl border border-paper-border bg-white p-5 shadow-soft transition hover:border-forest-border hover:shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-paper-linen px-2 py-0.5 font-mono font-semibold text-ink-secondary">
                        Class {ch.standard} · Ch. {ch.chapterNumber}
                      </span>
                      <span className="text-ink-muted">{ch.bookTitle}</span>
                      <span className="text-ink-muted">· {ch.pageRange}</span>
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <Clock className="h-3 w-3" /> {ch.estimatedMinutes} min
                      </span>
                      {ch.sourceKind === 'url' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-ochre-tint px-2 py-0.5 font-semibold text-ochre">
                          <Globe className="h-3 w-3" /> From URL
                        </span>
                      )}
                      {done && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Read
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-serif text-xl font-semibold text-ink group-hover:text-forest">
                      {ch.title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{ch.summary}</p>
                  </div>
                  <ArrowRight className="mt-2 h-5 w-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-forest" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {ncertBooksForSubject.length > 0 && (
        <section className="space-y-3 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Official NCERT {meta.name} Chapters
              </h2>
              <p className="text-xs text-ink-secondary">
                Direct official chapter PDFs from ncert.nic.in · Open, sketch on the board, or
                import in one click.
              </p>
            </div>
            <Link
              href="/library"
              className="text-xs font-semibold text-forest hover:underline"
            >
              Browse all 1–12 textbooks →
            </Link>
          </div>
          <NcertPortalBrowser
            key={`${slug}-${stdFilter}`}
            initialStandard={
              stdFilter === 'all' || ncertBooksForSubject.some((b) => b.standard === stdFilter)
                ? stdFilter
                : 'all'
            }
            lockedSubjectSlug={slug}
            importedSourceUrls={importedSourceUrls}
            compactHeader
            onImported={() => {
              fetch(`/api/textbooks?subject=${encodeURIComponent(slug)}`, { cache: 'no-store' })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => {
                  if (data?.chapters) setChapters(data.chapters);
                })
                .catch(() => undefined);
            }}
          />
        </section>
      )}
    </div>
  );
}
