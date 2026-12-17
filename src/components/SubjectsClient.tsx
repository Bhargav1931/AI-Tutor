'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Loader2,
  Presentation,
  Search,
  Sparkles,
  Upload,
  Youtube,
} from 'lucide-react';
import type { SubjectSlug, TextbookChapter } from '@/types';
import type { NcertBookEntry } from '@/data/ncert-catalog';
import { SEEDED_NCERT_DB_IDS } from '@/data/ncert-study-seeds';
import {
  getNcertBooksWithChapters,
  getNcertSubjectsForStandard,
  NCERT_TOTAL_BOOKS,
  NCERT_TOTAL_CHAPTERS,
} from '@/data/ncert-chapters';
import { useUser } from './UserContext';
import { ALL_STANDARDS, formatStandard, getTierForStandard } from '@/lib/standards';
import { getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';
import { SubjectIcon } from './SubjectIcon';
import { cn } from '@/lib/utils';

type ChapterSummary = Pick<
  TextbookChapter,
  | 'id'
  | 'standard'
  | 'subjectSlug'
  | 'chapterNumber'
  | 'bookTitle'
  | 'title'
  | 'pageRange'
  | 'source'
  | 'sourceKind'
  | 'sourceUrl'
> & { chunkCount: number };

interface ContentListRow {
  key: string;
  href: string;
  targetId: string;
  label: string;
  title: string;
  bookTitle: string;
  bookCode?: string;
  medium?: NcertBookEntry['medium'];
  unit?: string;
  kind: 'interactive' | 'imported' | 'url' | 'ncert-indexed' | 'ncert-catalog';
  pdfUrl?: string;
  sketchHref: string;
  pageRange?: string;
}

const PREVIEW_LIMIT = 8;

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
  const [query, setQuery] = useState('');
  const [medium, setMedium] = useState<'all' | NcertBookEntry['medium']>('all');
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState(false);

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

  const stdChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.standard === activeStd)
        .sort((a, b) => a.chapterNumber - b.chapterNumber),
    [chapters, activeStd]
  );

  // Lookups so each NCERT chapter deduplicates against already-interactive or imported copies.
  const chapterById = useMemo(() => {
    const map = new Map<string, ChapterSummary>();
    for (const c of chapters) map.set(c.id, c);
    return map;
  }, [chapters]);

  const chapterBySourceUrl = useMemo(() => {
    const map = new Map<string, ChapterSummary>();
    for (const c of stdChapters) {
      if (c.sourceUrl) map.set(c.sourceUrl, c);
    }
    return map;
  }, [stdChapters]);

  const ncertBooksForStd = useMemo(
    () =>
      getNcertBooksWithChapters({
        standard: activeStd,
        medium,
      }),
    [activeStd, medium]
  );

  const subjectSlugs = useMemo(
    () =>
      Array.from(
        new Set<SubjectSlug>([
          ...getSubjectsForStandard(activeStd),
          ...getNcertSubjectsForStandard(activeStd),
          ...stdChapters.map((c) => c.subjectSlug),
        ])
      ),
    [activeStd, stdChapters]
  );

  const subjectCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subjectSlugs.map((slug) => {
      const books = ncertBooksForStd.filter((b) => b.subjectSlug === slug);
      const localList = stdChapters.filter((c) => c.subjectSlug === slug);
      const claimedLocalIds = new Set<string>();
      const rows: ContentListRow[] = [];

      // 1. Add every official NCERT chapter in book & chapter order.
      for (const book of books) {
        for (const ch of book.chapters) {
          const ingested = chapterById.get(ch.dbId);
          const imported = chapterBySourceUrl.get(ch.pdfUrl);
          const curated = ch.curatedChapterId ? chapterById.get(ch.curatedChapterId) : undefined;
          const resolved = imported ?? ingested ?? curated;
          if (imported) claimedLocalIds.add(imported.id);
          if (ingested) claimedLocalIds.add(ingested.id);
          if (curated) claimedLocalIds.add(curated.id);

          const targetId = resolved?.id ?? ch.dbId;
          const kind: ContentListRow['kind'] = imported
            ? imported.sourceKind === 'url'
              ? 'url'
              : 'imported'
            : ingested
              ? 'ncert-indexed'
              : curated
                ? 'interactive'
                : 'ncert-catalog';

          rows.push({
            key: ch.dbId,
            href: `/subjects/${slug}/${targetId}`,
            targetId,
            label: `${ch.labelKind} ${ch.chapterNumber}`,
            title: ch.title,
            bookTitle: book.title,
            bookCode: book.code,
            medium: book.medium,
            unit: ch.unit,
            kind,
            pdfUrl: ch.pdfUrl,
            sketchHref: `/board?topic=${encodeURIComponent(
              ch.isTitled ? ch.title : `${book.title} ${ch.title}`
            )}&standard=${activeStd}&subject=${slug}${resolved ? `&chapter=${resolved.id}` : ''}`,
            pageRange: resolved?.pageRange,
          });
        }
      }

      // 2. Append any extra curated or student-uploaded chapters not mapped to an NCERT entry.
      if (medium === 'all' || medium === 'English') {
        for (const ch of localList) {
          if (claimedLocalIds.has(ch.id)) continue;
          const kind: ContentListRow['kind'] =
            ch.source === 'curated'
              ? 'interactive'
              : ch.source === 'ncert'
                ? 'ncert-indexed'
                : ch.sourceKind === 'url'
                  ? 'url'
                  : 'imported';
          rows.push({
            key: ch.id,
            href: `/subjects/${slug}/${ch.id}`,
            targetId: ch.id,
            label: `Ch. ${ch.chapterNumber}`,
            title: ch.title,
            bookTitle: ch.bookTitle || 'Study Material',
            kind,
            pdfUrl: ch.sourceUrl,
            sketchHref: `/board?topic=${encodeURIComponent(ch.title)}&standard=${activeStd}&subject=${slug}&chapter=${ch.id}`,
            pageRange: ch.pageRange,
          });
        }
      }

      const filteredRows = q
        ? rows.filter((r) =>
            `${r.title} ${r.bookTitle} ${r.bookCode ?? ''} ${r.unit ?? ''} ${r.label} ${r.medium ?? ''}`
              .toLowerCase()
              .includes(q)
          )
        : rows;

      const readyCount = rows.filter((r) => r.kind !== 'ncert-catalog').length;
      const doneCount = rows.filter((r) => user.completedChapterIds.includes(r.targetId)).length;
      const distinctBooks = new Set(filteredRows.map((r) => r.bookTitle)).size;

      return {
        slug,
        rows,
        filteredRows,
        readyCount,
        doneCount,
        distinctBooks,
        bookCount: books.length,
      };
    });
  }, [
    activeStd,
    chapterById,
    chapterBySourceUrl,
    medium,
    ncertBooksForStd,
    query,
    stdChapters,
    subjectSlugs,
    user.completedChapterIds,
  ]);

  const totalStdChapters = subjectCards.reduce((sum, c) => sum + c.rows.length, 0);
  const totalStdReady = subjectCards.reduce((sum, c) => sum + c.readyCount, 0);
  const visibleCards = query.trim()
    ? subjectCards.filter((c) => c.filteredRows.length > 0)
    : subjectCards;

  function isSubjectExpanded(slug: SubjectSlug): boolean {
    if (query.trim().length > 0) return true;
    const key = `${activeStd}:${slug}`;
    return key in expandedSubjects ? expandedSubjects[key] : expandAll;
  }

  function toggleSubject(slug: SubjectSlug) {
    const key = `${activeStd}:${slug}`;
    setExpandedSubjects((prev) => ({
      ...prev,
      [key]: !(key in prev ? prev[key] : expandAll),
    }));
  }

  function handleToggleExpandAll() {
    const next = !expandAll;
    setExpandAll(next);
    setExpandedSubjects({});
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest">
            Subject-Wise Material · {tier.stage}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-ink">
            {formatStandard(activeStd)} Textbooks & Chapters
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Complete official NCERT chapter index ({NCERT_TOTAL_BOOKS} books ·{' '}
            {NCERT_TOTAL_CHAPTERS.toLocaleString()} chapters across Classes 1–12).{' '}
            <span className="font-medium text-ink">
              {totalStdChapters} chapter{totalStdChapters === 1 ? '' : 's'}
            </span>{' '}
            in {formatStandard(activeStd)}
            {totalStdReady > 0 ? ` · ${totalStdReady} ready to read inline` : ''}.
          </p>
        </div>
        <Link
          href="/library"
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover"
        >
          <Upload className="h-3.5 w-3.5" /> Library & Import PDF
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

      {/* Search + Medium Filter + Expand All */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-border bg-white px-4 py-3 shadow-soft">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search all ${totalStdChapters} chapters in ${formatStandard(activeStd)}…`}
            className="w-full rounded-xl border border-paper-strong bg-paper py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-paper-border bg-paper p-0.5 text-[11px] font-semibold">
            {(['all', 'English', 'Hindi', 'Sanskrit'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMedium(m)}
                className={cn(
                  'rounded-lg px-2.5 py-1 transition',
                  medium === m
                    ? 'bg-white text-forest shadow-sm'
                    : 'text-ink-secondary hover:text-ink'
                )}
              >
                {m === 'all' ? 'All mediums' : m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleToggleExpandAll}
            className="inline-flex items-center gap-1 rounded-xl border border-paper-border bg-paper px-3 py-1.5 text-[11px] font-semibold text-ink-secondary transition hover:border-forest-border hover:text-forest"
          >
            {expandAll ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Collapse lists
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Expand all chapters
              </>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Loading textbooks…
        </div>
      ) : visibleCards.length === 0 ? (
        <div className="rounded-2xl border border-paper-border bg-white p-10 text-center">
          <p className="text-sm font-semibold text-ink">No matching chapters in {formatStandard(activeStd)}</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Try clearing your search or switching to “All mediums”.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setMedium('all');
            }}
            className="mt-3 rounded-xl border border-paper-strong bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visibleCards.map((card) => {
            const { slug, rows, filteredRows, readyCount, doneCount, distinctBooks, bookCount } =
              card;
            const meta = getSubjectMeta(slug);
            const expanded = isSubjectExpanded(slug);
            const displayed = expanded ? filteredRows : filteredRows.slice(0, PREVIEW_LIMIT);
            const hiddenCount = filteredRows.length - displayed.length;
            const showBookHeaders = distinctBooks > 1;
            let lastBook = '';

            return (
              <div
                key={slug}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-paper-border bg-white shadow-soft"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-paper-border p-5">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className={cn(
                          'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
                          meta.badgeClass
                        )}
                      >
                        <SubjectIcon slug={slug} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-serif text-xl font-semibold text-ink">{meta.name}</h2>
                          <span className="rounded-full bg-forest-tint px-2 py-0.5 font-mono text-[10px] font-bold text-forest">
                            {rows.length} ch.
                          </span>
                          {bookCount > 1 && (
                            <span className="rounded-full bg-paper-linen px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                              {bookCount} books
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-ink-secondary">{meta.description}</p>
                      </div>
                    </div>
                  </div>

                  {displayed.length === 0 ? (
                    <div className="p-5 text-xs text-ink-muted">
                      No {medium !== 'all' ? `${medium}-medium ` : ''}chapters listed for{' '}
                      {formatStandard(activeStd)} {meta.name}.{' '}
                      {medium !== 'all' ? (
                        <button
                          type="button"
                          onClick={() => setMedium('all')}
                          className="font-semibold text-forest hover:underline"
                        >
                          Show all mediums
                        </button>
                      ) : (
                        <Link href="/library" className="font-semibold text-forest hover:underline">
                          Upload PDF or import URL →
                        </Link>
                      )}
                    </div>
                  ) : (
                    <>
                      <ul className="divide-y divide-paper-border">
                        {displayed.map((row) => {
                          const done = user.completedChapterIds.includes(row.targetId);
                          const renderBookHeader = showBookHeaders && row.bookTitle !== lastBook;
                          lastBook = row.bookTitle;

                          return (
                            <React.Fragment key={row.key}>
                              {renderBookHeader && (
                                <li className="flex items-center justify-between gap-2 bg-paper-linen/65 px-5 py-1.5 text-[10.5px] font-semibold text-ink-secondary">
                                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                                    <BookOpen className="h-3 w-3 shrink-0 text-forest" />
                                    <span className="truncate">{row.bookTitle}</span>
                                  </span>
                                  <span className="flex shrink-0 items-center gap-1.5">
                                    {row.medium && row.medium !== 'English' && (
                                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800">
                                        {row.medium}
                                      </span>
                                    )}
                                    {row.bookCode && (
                                      <span className="font-mono text-[9.5px] text-ink-muted">
                                        {row.bookCode}
                                      </span>
                                    )}
                                  </span>
                                </li>
                              )}
                              <li className="flex items-center gap-2 px-5 py-2.5 transition hover:bg-paper">
                                <Link
                                  href={row.href}
                                  className="flex min-w-0 flex-1 items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono text-[10.5px] font-semibold text-ink-muted">
                                        {row.label}
                                      </span>
                                      {row.kind === 'interactive' && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-800 ring-1 ring-emerald-200/80">
                                          <Sparkles className="h-2.5 w-2.5" /> Full Guide
                                        </span>
                                      )}
                                      {row.kind === 'ncert-catalog' && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-emerald-700 ring-1 ring-emerald-200/60">
                                          <Sparkles className="h-2 w-2" />{' '}
                                          {SEEDED_NCERT_DB_IDS.has(row.targetId)
                                            ? 'Full Guide'
                                            : 'Interactive'}
                                        </span>
                                      )}
                                      {row.kind === 'url' && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-ochre-tint px-1.5 py-0.5 text-[9px] font-bold uppercase text-ochre">
                                          <Globe className="h-2.5 w-2.5" /> Imported
                                        </span>
                                      )}
                                      {row.kind === 'imported' && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-ochre-tint px-1.5 py-0.5 text-[9px] font-bold uppercase text-ochre">
                                          Uploaded
                                        </span>
                                      )}
                                      {row.kind === 'ncert-indexed' && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-forest-tint px-1.5 py-0.5 text-[9px] font-bold uppercase text-forest">
                                          Full Text
                                        </span>
                                      )}
                                      {row.pageRange && row.pageRange !== 'Official PDF' && (
                                        <span className="text-[10.5px] text-ink-muted">
                                          {row.pageRange}
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 truncate text-[13px] font-semibold text-ink">
                                      {row.title}
                                    </p>
                                    {row.unit && (
                                      <p className="truncate text-[10.5px] text-ink-muted">
                                        {row.unit}
                                      </p>
                                    )}
                                  </div>
                                  {done ? (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                  ) : (
                                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                                  )}
                                </Link>
                                <div className="flex shrink-0 items-center gap-1">
                                  <Link
                                    href={`${row.href}?tab=videos`}
                                    title="Watch YouTube videos for this chapter"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-red-600/80 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Youtube className="h-3.5 w-3.5" />
                                  </Link>
                                  <Link
                                    href={row.sketchHref}
                                    title="Open in Concept Sketch Board"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-ink-muted transition hover:border-forest-border hover:bg-forest-tint hover:text-forest"
                                  >
                                    <Presentation className="h-3.5 w-3.5" />
                                  </Link>
                                  {row.pdfUrl && /^https?:\/\//i.test(row.pdfUrl) && (
                                    <a
                                      href={row.pdfUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open official NCERT PDF"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-ink-muted transition hover:border-paper-strong hover:bg-paper-linen hover:text-ink"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                  )}
                                </div>
                              </li>
                            </React.Fragment>
                          );
                        })}
                      </ul>

                      {filteredRows.length > PREVIEW_LIMIT && !query.trim() && (
                        <button
                          type="button"
                          onClick={() => toggleSubject(slug)}
                          className="flex w-full items-center justify-center gap-1.5 border-t border-paper-border bg-paper/60 px-5 py-2.5 text-xs font-semibold text-forest transition hover:bg-forest-tint/50"
                        >
                          {expanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" /> Show fewer chapters
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" /> Show all {filteredRows.length}{' '}
                              chapters (+{hiddenCount} more)
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-border bg-paper-linen/40 px-5 py-3 text-xs">
                  <span className="text-ink-muted">
                    {rows.length} chapter{rows.length === 1 ? '' : 's'}
                    {readyCount > 0 ? ` · ${readyCount} inline` : ''}
                    {doneCount > 0 ? ` · ${doneCount} done` : ''}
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
