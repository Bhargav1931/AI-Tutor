'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Library,
  Link2,
  Loader2,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Citation, SubjectSlug, TextbookChapter } from '@/types';
import { useUser } from './UserContext';
import { ALL_STANDARDS, formatStandard } from '@/lib/standards';
import { ALL_SUBJECT_SLUGS, getSubjectMeta } from '@/lib/subjects';
import { cn, formatBytes } from '@/lib/utils';
import { SubjectIcon } from './SubjectIcon';
import { NcertPortalBrowser } from './NcertPortalBrowser';
import { NCERT_TOTAL_BOOKS, NCERT_TOTAL_CHAPTERS } from '@/data/ncert-chapters';

type EnrichedChapter = TextbookChapter & { chunkCount: number; completed: boolean };

interface LibraryClientProps {
  initialChapters: EnrichedChapter[];
  initialStats: { totalChapters: number; uploadedChapters: number; totalChunks: number };
}

export function LibraryClient({ initialChapters, initialStats }: LibraryClientProps) {
  const { user } = useUser();
  const [libraryView, setLibraryView] = useState<'ncert' | 'indexed'>('ncert');
  const [chapters, setChapters] = useState<EnrichedChapter[]>(initialChapters);
  const [stats, setStats] = useState(initialStats);
  const [filterStd, setFilterStd] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<Citation[]>([]);
  const [searching, setSearching] = useState(false);

  const importedSourceUrls = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of chapters) {
      if (ch.sourceUrl) map.set(ch.sourceUrl, ch.id);
    }
    return map;
  }, [chapters]);

  // Upload / Import state
  const [inputTab, setInputTab] = useState<'file' | 'url' | 'paste'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [title, setTitle] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [subjectSlug, setSubjectSlug] = useState<SubjectSlug>('science');
  const [standard, setStandard] = useState<number>(user.standard);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fetchLibrary = useCallback(async (std: string, subj: string, q: string) => {
    setSearching(q.trim().length >= 2);
    try {
      const params = new URLSearchParams({ standard: std, subject: subj });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/textbooks?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setChapters(data.chapters);
        setSearchHits(data.searchHits || []);
        setStats(data.stats);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchLibrary(filterStd, filterSubject, searchQuery);
    }, 220);
    return () => clearTimeout(t);
  }, [filterStd, filterSubject, searchQuery, fetchLibrary]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setUploadMsg(null);
    if (inputTab === 'file' && !file) {
      setUploadMsg({ kind: 'err', text: 'Please select a .pdf, .txt, or .md file.' });
      return;
    }
    if (inputTab === 'url' && !/^https?:\/\/\S+/i.test(importUrl.trim())) {
      setUploadMsg({
        kind: 'err',
        text: 'Please paste a valid textbook URL starting with https:// or http://.',
      });
      return;
    }
    if (inputTab === 'paste' && pastedText.trim().length < 40) {
      setUploadMsg({ kind: 'err', text: 'Please paste at least 40 characters of textbook text.' });
      return;
    }

    setUploading(true);
    try {
      let res: Response;
      if (inputTab === 'url') {
        res = await fetch('/api/textbooks/import-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: importUrl.trim(),
            title: title.trim() || undefined,
            bookTitle: bookTitle.trim() || undefined,
            subjectSlug,
            standard,
          }),
        });
      } else {
        const fd = new FormData();
        fd.append('title', title);
        fd.append('bookTitle', bookTitle);
        fd.append('subjectSlug', subjectSlug);
        fd.append('standard', String(standard));
        if (inputTab === 'file' && file) {
          fd.append('file', file);
        } else {
          fd.append('text', pastedText);
        }
        res = await fetch('/api/textbooks/upload', { method: 'POST', body: fd });
      }

      const data = await res.json();
      if (!res.ok) {
        setUploadMsg({ kind: 'err', text: data.error || 'Import failed.' });
        return;
      }

      const kindNote = data.detectedType ? ` (${String(data.detectedType).toUpperCase()})` : '';
      setUploadMsg({
        kind: 'ok',
        text: `Added “${data.chapter.title}”${kindNote} — ${data.sectionCount} section(s) ready.`,
      });
      setFile(null);
      setImportUrl('');
      setPastedText('');
      setTitle('');
      setBookTitle('');
      await fetchLibrary(filterStd, filterSubject, searchQuery);
    } catch {
      setUploadMsg({ kind: 'err', text: 'Network error while indexing textbook.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/textbooks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchLibrary(filterStd, filterSubject, searchQuery);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Textbooks &amp; NCERT Portal</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Explore all {NCERT_TOTAL_CHAPTERS.toLocaleString()} official NCERT chapters across
            Classes 1–12 ({NCERT_TOTAL_BOOKS} books), or upload PDFs, URLs, and notes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="rounded-xl border border-forest-border/60 bg-forest-tint/40 px-3.5 py-2 shadow-soft">
            <span className="font-serif text-lg font-semibold text-forest">
              {NCERT_TOTAL_CHAPTERS.toLocaleString()}
            </span>
            <span className="ml-1.5 text-ink-secondary">NCERT ch.</span>
          </div>
          <div className="rounded-xl border border-paper-border bg-white px-3.5 py-2 shadow-soft">
            <span className="font-serif text-lg font-semibold text-ink">{stats.totalChapters}</span>
            <span className="ml-1.5 text-ink-muted">indexed</span>
          </div>
          <div className="rounded-xl border border-paper-border bg-white px-3.5 py-2 shadow-soft">
            <span className="font-serif text-lg font-semibold text-ochre">
              {stats.uploadedChapters}
            </span>
            <span className="ml-1.5 text-ink-muted">uploaded</span>
          </div>
        </div>
      </div>

      {/* Primary View Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-paper-strong bg-paper p-1 text-xs shadow-soft">
        <button
          type="button"
          onClick={() => setLibraryView('ncert')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold transition',
            libraryView === 'ncert'
              ? 'bg-forest text-white shadow-sm'
              : 'text-ink-secondary hover:text-ink'
          )}
        >
          <Globe className="h-3.5 w-3.5" /> Official NCERT (Class 1–12)
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
              libraryView === 'ncert' ? 'bg-white/20 text-white' : 'bg-white text-ink-muted'
            )}
          >
            {NCERT_TOTAL_BOOKS}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setLibraryView('indexed')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold transition',
            libraryView === 'indexed'
              ? 'bg-forest text-white shadow-sm'
              : 'text-ink-secondary hover:text-ink'
          )}
        >
          <Library className="h-3.5 w-3.5" /> Indexed &amp; Upload
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
              libraryView === 'indexed' ? 'bg-white/20 text-white' : 'bg-white text-ink-muted'
            )}
          >
            {stats.totalChapters}
          </span>
        </button>
      </div>

      {libraryView === 'ncert' ? (
        <NcertPortalBrowser
          initialStandard={user.standard}
          importedSourceUrls={importedSourceUrls}
          onImported={() => {
            fetchLibrary(filterStd, filterSubject, searchQuery);
          }}
        />
      ) : (
        <>
      {/* Upload & Index Form */}
      <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-tint text-forest">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Add Chapter</h2>
              <p className="text-xs text-ink-muted">
                Ready for questions, citations, and concept boards right away.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap rounded-xl border border-paper-strong bg-paper p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setInputTab('file');
                setUploadMsg(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition',
                inputTab === 'file' ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              <Upload className="h-3.5 w-3.5" /> Upload File
            </button>
            <button
              type="button"
              onClick={() => {
                setInputTab('url');
                setUploadMsg(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition',
                inputTab === 'url' ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              <Globe className="h-3.5 w-3.5" /> Import from URL
            </button>
            <button
              type="button"
              onClick={() => {
                setInputTab('paste');
                setUploadMsg(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition',
                inputTab === 'paste' ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              <FileText className="h-3.5 w-3.5" /> Paste Notes
            </button>
          </div>
        </div>

        <form onSubmit={handleUpload} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-ink">Chapter Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Ch. 5: Metals & Non-Metals"
                className="mt-1 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2 text-xs text-ink focus:border-forest focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Book / Source Name</label>
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="e.g. Telangana SCERT Science"
                className="mt-1 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2 text-xs text-ink focus:border-forest focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Subject</label>
              <select
                value={subjectSlug}
                onChange={(e) => setSubjectSlug(e.target.value as SubjectSlug)}
                className="mt-1 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2 text-xs text-ink focus:border-forest focus:bg-white focus:outline-none"
              >
                {ALL_SUBJECT_SLUGS.map((slug) => (
                  <option key={slug} value={slug}>
                    {getSubjectMeta(slug).name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Standard</label>
              <select
                value={standard}
                onChange={(e) => setStandard(parseInt(e.target.value, 10))}
                className="mt-1 w-full rounded-xl border border-paper-strong bg-paper px-3 py-2 text-xs text-ink focus:border-forest focus:bg-white focus:outline-none"
              >
                {ALL_STANDARDS.map((s) => (
                  <option key={s} value={s}>
                    {formatStandard(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {inputTab === 'file' ? (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setFile(dropped);
              }}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-7 text-center transition',
                dragOver
                  ? 'border-forest bg-forest-tint/50'
                  : 'border-paper-strong bg-paper hover:border-forest hover:bg-forest-tint/30'
              )}
            >
              <FileText className="h-7 w-7 text-forest" />
              {file ? (
                <p className="mt-2 text-xs font-semibold text-ink">
                  Selected: {file.name} ({formatBytes(file.size)})
                </p>
              ) : (
                <>
                  <p className="mt-2 text-xs font-semibold text-ink">
                    Click or drag & drop a textbook PDF, TXT, or Markdown file
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">Up to 12 MB · text-based PDFs</p>
                </>
              )}
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          ) : inputTab === 'url' ? (
            <div className="space-y-3 rounded-2xl border border-paper-strong bg-paper p-4">
              <label htmlFor="textbook-url" className="block text-xs font-semibold text-ink">
                Public Textbook PDF, Web Page, or Markdown URL
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="textbook-url"
                  type="url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://ncert.nic.in/textbook/pdf/jesc101.pdf  or  https://en.wikipedia.org/wiki/Photosynthesis"
                  className="w-full rounded-xl border border-paper-strong bg-white py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                <span>
                  Supports <strong className="text-ink-secondary">PDF</strong> (page-by-page),{' '}
                  <strong className="text-ink-secondary">HTML webpages</strong>,{' '}
                  <strong className="text-ink-secondary">Markdown</strong>, and{' '}
                  <strong className="text-ink-secondary">TXT</strong> up to 14 MB. Leave title blank
                  to auto-detect.
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setImportUrl(
                        'https://en.wikipedia.org/wiki/Photosynthesis'
                      );
                      if (!title) setTitle('Photosynthesis (Reference)');
                      setSubjectSlug('biology');
                    }}
                    className="rounded-lg border border-paper-strong bg-white px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-forest-tint"
                  >
                    Try Wikipedia link
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportUrl(
                        'https://ncert.nic.in/textbook/pdf/jesc101.pdf'
                      );
                      if (!title) setTitle('Chemical Reactions & Equations');
                      if (!bookTitle) setBookTitle('NCERT Class 10 Science');
                      setSubjectSlug('chemistry');
                      setStandard(10);
                    }}
                    className="rounded-lg border border-paper-strong bg-white px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-forest-tint"
                  >
                    Try NCERT PDF link
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <textarea
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={'Paste chapter content or class notes here…\nTip: Use # Heading lines and "Term: definition" lines for richer auto-generated flashcards and diagrams!'}
              className="w-full rounded-2xl border border-paper-strong bg-paper p-3.5 font-sans text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-forest focus:bg-white focus:outline-none"
            />
          )}

          {uploadMsg && (
            <div
              className={cn(
                'flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium',
                uploadMsg.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              )}
            >
              {uploadMsg.kind === 'ok' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              <span>{uploadMsg.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-xs font-semibold text-white shadow-soft transition hover:bg-forest-hover disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />{' '}
                  {inputTab === 'url' ? 'Fetching & Indexing URL…' : 'Extracting & Indexing…'}
                </>
              ) : inputTab === 'url' ? (
                <>
                  <Globe className="h-4 w-4" /> Fetch & Index from URL
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" /> Parse & Index Chapter
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Live RAG Search & Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search textbook passages (e.g. photosynthesis, Ohm’s law, fractions)…"
              className="w-full rounded-xl border border-paper-strong bg-white py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted shadow-soft focus:border-forest focus:outline-none"
            />
          </div>
          <select
            value={filterStd}
            onChange={(e) => setFilterStd(e.target.value)}
            className="rounded-xl border border-paper-strong bg-white px-3 py-2.5 text-xs font-semibold text-ink shadow-soft focus:border-forest focus:outline-none"
          >
            <option value="all">All Standards</option>
            {ALL_STANDARDS.map((s) => (
              <option key={s} value={String(s)}>
                {formatStandard(s)} {s === user.standard ? '(You)' : ''}
              </option>
            ))}
          </select>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="rounded-xl border border-paper-strong bg-white px-3 py-2.5 text-xs font-semibold text-ink shadow-soft focus:border-forest focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {ALL_SUBJECT_SLUGS.map((slug) => (
              <option key={slug} value={slug}>
                {getSubjectMeta(slug).name}
              </option>
            ))}
          </select>
        </div>

        {/* Live Retrieval Results */}
        {searchQuery.trim().length >= 2 && (
          <div className="rounded-2xl border border-forest-border bg-forest-tint/35 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-forest">
                {searching
                  ? 'Searching textbooks…'
                  : `Matching passages for “${searchQuery.trim()}” (${searchHits.length})`}
              </span>
            </div>
            {!searching && searchHits.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No matching textbook passages found. Try a broader term or upload the chapter above.
              </p>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {searchHits.map((hit) => (
                  <Link
                    key={hit.chunkId}
                    href={`/subjects/${hit.subjectSlug}/${hit.chapterId}#${hit.sectionId}`}
                    className="rounded-xl border border-paper-border bg-white p-3.5 transition hover:border-forest"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-forest">
                        Cl.{hit.standard} · {hit.chapterTitle} · p.{hit.page}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
                      {hit.excerpt}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Indexed Chapters Table / Cards */}
        <div className="grid gap-3 md:grid-cols-2">
          {chapters.map((ch) => {
            const meta = getSubjectMeta(ch.subjectSlug);
            return (
              <div
                key={ch.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-soft"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                      meta.badgeClass
                    )}
                  >
                    <SubjectIcon slug={ch.subjectSlug} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-paper-linen px-1.5 py-0.5 font-semibold text-ink-secondary">
                        Class {ch.standard}
                      </span>
                      <span className="text-ink-muted">{meta.shortName}</span>
                      {ch.source === 'uploaded' && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-ochre-tint px-1.5 py-0.5 font-bold uppercase text-ochre">
                          {ch.sourceKind === 'url' && <Globe className="h-2.5 w-2.5" />}
                          {ch.sourceKind === 'url'
                            ? 'From URL'
                            : ch.sourceKind === 'paste'
                              ? 'Pasted'
                              : 'My Upload'}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/subjects/${ch.subjectSlug}/${ch.id}`}
                      className="mt-1 block truncate text-sm font-semibold text-ink hover:text-forest"
                    >
                      {ch.title}
                    </Link>
                    <p className="truncate text-[11px] text-ink-muted">
                      {ch.bookTitle} · {ch.pageRange}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {ch.sourceUrl && /^https?:\/\//i.test(ch.sourceUrl) && (
                    <a
                      href={ch.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open original source URL"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-linen hover:text-ochre"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Link
                    href={`/subjects/${ch.subjectSlug}/${ch.id}`}
                    title="Open reader"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-linen hover:text-forest"
                  >
                    <BookOpen className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/tutor?subject=${ch.subjectSlug}&chapter=${ch.id}`}
                    title="Ask tutor about chapter"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-linen hover:text-forest"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  {ch.source === 'uploaded' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(ch.id)}
                      title="Delete uploaded chapter"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
