'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Presentation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { SubjectSlug } from '@/types';
import { ALL_STANDARDS, formatStandard } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta } from '@/lib/subjects';
import type { NcertBookEntry } from '@/data/ncert-catalog';
import {
  getNcertBooksWithChapters,
  NCERT_TOTAL_BOOKS,
  NCERT_TOTAL_CHAPTERS,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import { cn } from '@/lib/utils';

interface NcertPortalBrowserProps {
  /** Initial class filter (1–12 or 'all') */
  initialStandard?: number | 'all';
  /** Lock or pre-select a subject slug */
  lockedSubjectSlug?: SubjectSlug;
  /** Initial subject filter when unlocked */
  initialSubjectSlug?: SubjectSlug | 'all';
  /** Existing uploaded/imported chapter URLs (so we show "Imported" badge) */
  importedSourceUrls?: Map<string, string>; // pdfUrl -> chapterId
  /** Called after a chapter PDF is successfully imported */
  onImported?: (chapterId: string, sourceUrl: string) => void;
  /** Compact picker mode (e.g. inside Concept Board modal) */
  pickerMode?: boolean;
  /** Called when a user clicks Sketch / picks a chapter in pickerMode */
  onPickChapter?: (chapter: NcertChapterEntry) => void;
  /** Whether to hide the top NCERT banner header */
  compactHeader?: boolean;
}

const STREAM_OPTIONS: Array<NonNullable<NcertBookEntry['stream']> | 'all'> = [
  'all',
  'Core',
  'Science',
  'Commerce',
  'Humanities',
];

const MEDIUM_OPTIONS: Array<NcertBookEntry['medium'] | 'all'> = [
  'English',
  'Hindi',
  'Sanskrit',
  'all',
];

export function NcertPortalBrowser({
  initialStandard = 'all',
  lockedSubjectSlug,
  initialSubjectSlug = 'all',
  importedSourceUrls,
  onImported,
  pickerMode = false,
  onPickChapter,
  compactHeader = false,
}: NcertPortalBrowserProps) {
  const [standard, setStandard] = useState<number | 'all'>(initialStandard);
  const [subjectSlug, setSubjectSlug] = useState<SubjectSlug | 'all'>(
    lockedSubjectSlug ?? initialSubjectSlug
  );
  const [medium, setMedium] = useState<NcertBookEntry['medium'] | 'all'>('English');
  const [stream, setStream] = useState<NonNullable<NcertBookEntry['stream']> | 'all'>('all');
  const [query, setQuery] = useState('');
  const [expandedCodes, setExpandedCodes] = useState<Record<string, boolean>>({});
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importedLocal, setImportedLocal] = useState<Record<string, string>>({});
  const [importErrors, setImportErrors] = useState<Record<string, string>>({});

  const effectiveSubject = lockedSubjectSlug ?? subjectSlug;

  const books = useMemo(
    () =>
      getNcertBooksWithChapters({
        standard,
        subjectSlug: effectiveSubject,
        medium,
        stream: standard === 11 || standard === 12 || standard === 'all' ? stream : 'all',
        query,
      }),
    [standard, effectiveSubject, medium, stream, query]
  );

  const matchedChapterCount = useMemo(
    () => books.reduce((sum, b) => sum + b.chapters.length, 0),
    [books]
  );

  // Auto-expand when user is searching or viewing a small focused list of books
  const autoExpandAll = query.trim().length >= 2 || books.length <= 3;

  function isExpanded(code: string, index: number): boolean {
    if (code in expandedCodes) return expandedCodes[code];
    if (autoExpandAll) return true;
    return index === 0 && books.length <= 12;
  }

  function toggleBook(code: string, currentlyOpen: boolean) {
    setExpandedCodes((prev) => ({ ...prev, [code]: !currentlyOpen }));
  }

  function toggleAllBooks(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const b of books) next[b.code] = open;
    setExpandedCodes(next);
  }

  async function handleImportPdf(ch: NcertChapterEntry) {
    setImportingId(ch.id);
    setImportErrors((prev) => {
      const copy = { ...prev };
      delete copy[ch.id];
      return copy;
    });
    try {
      const res = await fetch('/api/textbooks/import-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          url: ch.pdfUrl,
          title: ch.isTitled
            ? `${ch.labelKind} ${ch.chapterNumber}: ${ch.title}`
            : `${ch.bookTitle} — ${ch.title}`,
          bookTitle: `${ch.bookTitle} (NCERT Class ${ch.standard})`,
          subjectSlug: ch.subjectSlug,
          standard: ch.standard,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        chapter?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.chapter) {
        throw new Error(data.error || `Could not import PDF (HTTP ${res.status})`);
      }
      setImportedLocal((prev) => ({ ...prev, [ch.id]: data.chapter!.id }));
      onImported?.(data.chapter.id, ch.pdfUrl);
    } catch (err) {
      setImportErrors((prev) => ({
        ...prev,
        [ch.id]:
          err instanceof Error
            ? err.message
            : 'Could not reach ncert.nic.in from this server. Open the PDF directly instead.',
      }));
    } finally {
      setImportingId(null);
    }
  }

  const showStreamFilter = standard === 11 || standard === 12 || (standard === 'all' && !lockedSubjectSlug);
  const allExpanded = books.length > 0 && books.every((b, i) => isExpanded(b.code, i));

  return (
    <div className="space-y-4">
      {!compactHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-forest-border/60 bg-forest-tint/45 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                <Globe className="h-3 w-3" /> Official NCERT Portal
              </span>
              <span className="text-xs font-semibold text-forest">
                {NCERT_TOTAL_BOOKS} textbooks · {NCERT_TOTAL_CHAPTERS.toLocaleString()} chapters · Classes 1–12
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Browse every official NCERT textbook chapter (NCF-FS/SE for Classes 1–8 and
              Rationalised editions for Classes 9–12). Open any chapter PDF straight from{' '}
              <a
                href="https://ncert.nic.in/textbook.php"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-forest underline decoration-forest/40 underline-offset-2 hover:decoration-forest"
              >
                ncert.nic.in
              </a>
              , launch a visual Concept Board, or import the PDF in one click for AI chat &amp;
              page citations.
            </p>
          </div>
          <a
            href="https://ncert.nic.in/textbook.php"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-forest-border bg-white px-3 py-1.5 text-xs font-semibold text-forest shadow-soft transition hover:bg-forest hover:text-white"
          >
            NCERT Portal <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-paper-border bg-white p-3.5 shadow-soft sm:p-4">
        {/* Search + dropdown row */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any NCERT chapter, book, or code… e.g. Heredity, Curiosity, Ganita Prakash, jesc1"
              className="w-full rounded-xl border border-paper-strong bg-paper py-2 pl-9 pr-8 text-xs text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:bg-paper-linen hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!lockedSubjectSlug && (
              <select
                value={subjectSlug}
                onChange={(e) => setSubjectSlug(e.target.value as SubjectSlug | 'all')}
                aria-label="Filter by subject"
                className="rounded-xl border border-paper-strong bg-paper px-2.5 py-2 text-xs font-semibold text-ink focus:border-forest focus:bg-white focus:outline-none"
              >
                <option value="all">All subjects</option>
                {ALL_SUBJECT_SLUGS.map((slug) => (
                  <option key={slug} value={slug}>
                    {getSubjectMeta(slug).name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex items-center rounded-xl border border-paper-strong bg-paper p-0.5 text-[11px]">
              {MEDIUM_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMedium(m)}
                  className={cn(
                    'rounded-lg px-2 py-1 font-semibold transition',
                    medium === m
                      ? 'bg-white text-forest shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {m === 'all' ? 'All' : m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grade 1–12 Pill Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => {
              setStandard('all');
              setExpandedCodes({});
            }}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition',
              standard === 'all'
                ? 'border-forest bg-forest text-white'
                : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border hover:text-ink'
            )}
          >
            All (1–12)
          </button>
          {ALL_STANDARDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStandard(s);
                setExpandedCodes({});
              }}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                standard === s
                  ? 'border-forest bg-forest text-white'
                  : 'border-paper-border bg-paper text-ink-secondary hover:border-forest-border hover:text-ink'
              )}
            >
              Cl. {s}
            </button>
          ))}
        </div>

        {/* Optional Stream Filter + Result Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {showStreamFilter && (
              <>
                <span className="font-semibold text-ink-muted">Stream:</span>
                {STREAM_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStream(st)}
                    className={cn(
                      'rounded-md px-2 py-0.5 font-medium transition',
                      stream === st
                        ? 'bg-forest-tint font-semibold text-forest'
                        : 'text-ink-secondary hover:bg-paper-linen hover:text-ink'
                    )}
                  >
                    {st === 'all' ? 'All' : st}
                  </button>
                ))}
              </>
            )}
          </div>

          <div className="flex items-center gap-3 text-ink-muted">
            <span>
              Showing <strong className="text-ink">{books.length}</strong>{' '}
              {books.length === 1 ? 'book' : 'books'} ·{' '}
              <strong className="text-ink">{matchedChapterCount.toLocaleString()}</strong>{' '}
              {matchedChapterCount === 1 ? 'chapter' : 'chapters'}
            </span>
            {books.length > 1 && books.length <= 40 && (
              <button
                type="button"
                onClick={() => toggleAllBooks(!allExpanded)}
                className="font-semibold text-forest hover:underline"
              >
                {allExpanded ? 'Collapse all' : 'Expand all'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Books & Chapters Accordion List */}
      {books.length === 0 ? (
        <div className="rounded-2xl border border-paper-border bg-white p-8 text-center">
          <p className="text-sm font-semibold text-ink">No matching NCERT books or chapters</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Try switching the class to “All (1–12)”, checking “All” mediums, or clearing your search.
          </p>
          <button
            type="button"
            onClick={() => {
              setStandard('all');
              if (!lockedSubjectSlug) setSubjectSlug('all');
              setMedium('all');
              setStream('all');
              setQuery('');
            }}
            className="mt-3 rounded-xl border border-paper-strong bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-forest hover:text-forest"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className={cn('space-y-2.5', pickerMode && 'max-h-[56vh] overflow-y-auto pr-1')}>
          {books.map((book, idx) => {
            const open = isExpanded(book.code, idx);
            const subjMeta = getSubjectMeta(book.subjectSlug);
            return (
              <section
                key={book.code}
                className="overflow-hidden rounded-2xl border border-paper-border bg-white shadow-soft transition hover:border-forest-border/70"
              >
                {/* Book Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleBook(book.code, open)}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper-linen text-ink-secondary">
                      {open ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-forest-tint px-1.5 py-0.5 font-mono text-[10px] font-bold text-forest">
                          Class {book.standard}
                        </span>
                        <span className="rounded-md bg-paper-linen px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
                          {book.ncertSubject}
                        </span>
                        {book.medium !== 'English' && (
                          <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            {book.medium}
                          </span>
                        )}
                        {book.stream && book.stream !== 'Core' && (
                          <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                            {book.stream}
                          </span>
                        )}
                        <span className="hidden rounded-md border border-paper-border px-1.5 py-0.5 font-mono text-[9.5px] text-ink-muted sm:inline">
                          {book.edition} · {book.code}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate font-serif text-base font-semibold text-ink">
                        {book.title}
                      </h3>
                      <p className="text-[11px] text-ink-muted">
                        {book.chapters.length}
                        {book.chapters.length !== book.chapterCount
                          ? ` of ${book.chapterCount}`
                          : ''}{' '}
                        {book.chapterCount === 1 ? 'chapter' : 'chapters'}
                        {book.curatedMatchCount > 0 && (
                          <span className="ml-1.5 font-semibold text-emerald-700">
                            · {book.curatedMatchCount} with interactive study guide
                          </span>
                        )}
                        {!book.curatedMatchCount && (
                          <span className="ml-1.5">· {subjMeta.shortName}</span>
                        )}
                      </p>
                    </div>
                  </button>

                  {!pickerMode && (
                    <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
                      <a
                        href={book.prelimsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open official book contents / prelims PDF"
                        className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper px-2 py-1 font-medium text-ink-secondary hover:border-forest hover:text-forest"
                      >
                        <FileText className="h-3 w-3" /> Prelims
                      </a>
                      <a
                        href={book.textbookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open on ncert.nic.in"
                        className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper px-2 py-1 font-medium text-ink-secondary hover:border-forest hover:text-forest"
                      >
                        <ExternalLink className="h-3 w-3" /> Portal
                      </a>
                      <a
                        href={book.zipUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Download complete book ZIP from ncert.nic.in"
                        className="hidden items-center gap-1 rounded-lg border border-paper-border bg-paper px-2 py-1 font-medium text-ink-secondary hover:border-forest hover:text-forest sm:inline-flex"
                      >
                        <Archive className="h-3 w-3" /> ZIP
                      </a>
                    </div>
                  )}
                </div>

                {/* Expanded Chapter Rows */}
                {open && (
                  <div className="divide-y divide-paper-border/75 border-t border-paper-border bg-paper/35">
                    {book.chapters.map((ch) => {
                      const importedId =
                        importedLocal[ch.id] ?? importedSourceUrls?.get(ch.pdfUrl);
                      const isImporting = importingId === ch.id;
                      const errMsg = importErrors[ch.id];

                      return (
                        <div key={ch.id} className="px-4 py-2.5 transition hover:bg-white/90">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-start gap-2.5">
                              <span className="mt-0.5 inline-flex min-w-[3.1rem] shrink-0 justify-center rounded-md border border-paper-strong bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary">
                                {ch.labelKind} {ch.chapterNumber}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {pickerMode ? (
                                    <span className="text-xs font-semibold text-ink sm:text-[13px]">
                                      {ch.title}
                                    </span>
                                  ) : (
                                    <Link
                                      href={`/subjects/${ch.subjectSlug}/${importedId ?? ch.curatedChapterId ?? ch.dbId}`}
                                      className="text-xs font-semibold text-ink transition hover:text-forest hover:underline sm:text-[13px]"
                                    >
                                      {ch.title}
                                    </Link>
                                  )}
                                  {ch.curatedChapterId && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                                      <Sparkles className="h-2.5 w-2.5" /> Interactive
                                    </span>
                                  )}
                                  {importedId && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-forest-tint px-2 py-0.5 text-[10px] font-semibold text-forest">
                                      <CheckCircle2 className="h-2.5 w-2.5" /> Imported
                                    </span>
                                  )}
                                </div>
                                {ch.unit && (
                                  <p className="mt-0.5 text-[10.5px] text-ink-muted">{ch.unit}</p>
                                )}
                                {!ch.isTitled && (
                                  <p className="mt-0.5 text-[10.5px] text-ink-muted">
                                    Official {ch.medium} PDF ({ch.bookCode}
                                    {String(ch.fileIndex).padStart(2, '0')}.pdf) — open Prelims or
                                    PDF on ncert.nic.in for full heading
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-[11px]">
                              {pickerMode ? (
                                <button
                                  type="button"
                                  onClick={() => onPickChapter?.(ch)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1.5 font-semibold text-white transition hover:bg-forest-hover"
                                >
                                  <Presentation className="h-3 w-3" /> Sketch this
                                </button>
                              ) : (
                                <>
                                  <Link
                                    href={`/subjects/${ch.subjectSlug}/${importedId ?? ch.curatedChapterId ?? ch.dbId}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1 font-semibold text-white transition hover:bg-forest-hover"
                                  >
                                    <BookOpen className="h-3 w-3" />{' '}
                                    {importedId || ch.curatedChapterId ? 'Read' : 'Study'}
                                  </Link>
                                  <Link
                                    href={`/subjects/${ch.subjectSlug}/${importedId ?? ch.curatedChapterId ?? ch.dbId}?tab=videos`}
                                    title="Watch YouTube lessons for this chapter"
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2 py-1 font-semibold text-red-700 hover:bg-red-100"
                                  >
                                    Videos
                                  </Link>

                                  <Link
                                    href={`/board?topic=${encodeURIComponent(
                                      ch.isTitled ? ch.title : `${ch.bookTitle} ${ch.title}`
                                    )}&standard=${ch.standard}&subject=${ch.subjectSlug}${
                                      importedId ?? ch.curatedChapterId
                                        ? `&chapter=${importedId ?? ch.curatedChapterId}`
                                        : ''
                                    }`}
                                    title="Open in Concept Sketch Board"
                                    className="inline-flex items-center gap-1 rounded-lg border border-paper-strong bg-white px-2 py-1 font-semibold text-ink hover:border-forest hover:text-forest"
                                  >
                                    <Presentation className="h-3 w-3" /> Sketch
                                  </Link>

                                  {!importedId && (
                                    <button
                                      type="button"
                                      disabled={isImporting}
                                      onClick={() => handleImportPdf(ch)}
                                      title="Fetch & index official NCERT PDF into your library for AI chat & citations"
                                      className="inline-flex items-center gap-1 rounded-lg border border-forest-border bg-forest-tint/60 px-2 py-1 font-semibold text-forest transition hover:bg-forest hover:text-white disabled:opacity-60"
                                    >
                                      {isImporting ? (
                                        <>
                                          <Loader2 className="h-3 w-3 animate-spin" /> Importing…
                                        </>
                                      ) : (
                                        <>
                                          <Download className="h-3 w-3" /> Import PDF
                                        </>
                                      )}
                                    </button>
                                  )}

                                  <a
                                    href={ch.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Open official ${formatStandard(ch.standard)} NCERT PDF on ncert.nic.in`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-paper-border bg-paper px-2 py-1 font-semibold text-ink-secondary hover:border-ochre hover:text-ochre"
                                  >
                                    PDF <ExternalLink className="h-3 w-3" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>

                          {errMsg && (
                            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                              {errMsg}{' '}
                              <a
                                href={ch.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold underline"
                              >
                                Download PDF from ncert.nic.in ↗
                              </a>{' '}
                              and upload it under “Indexed &amp; Upload → Upload File”.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Polite Attribution Note */}
      <p className="text-center text-[11px] text-ink-muted">
        Official textbook PDFs belong to NCERT (© National Council of Educational Research and
        Training, free for personal educational use). Only public chapter titles, book codes, and
        direct links to <code className="font-mono">ncert.nic.in</code> are stored here.
      </p>
    </div>
  );
}
