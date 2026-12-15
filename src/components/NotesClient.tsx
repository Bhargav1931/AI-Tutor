'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookOpen, Loader2, Trash2 } from 'lucide-react';
import type { SavedNote } from '@/types';
import { getSubjectMeta } from '@/lib/subjects';
import { cn, formatRelativeTime } from '@/lib/utils';
import { FlashcardDeck } from './tutor/FlashcardDeck';

export function NotesClient({
  initialNotes,
  needsHydration = false,
}: {
  initialNotes: SavedNote[];
  needsHydration?: boolean;
}) {
  const [notes, setNotes] = useState<SavedNote[]>(initialNotes);
  const [loading, setLoading] = useState(needsHydration);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!needsHydration) return;
    fetch('/api/notes', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.notes) setNotes(data.notes);
      })
      .finally(() => setLoading(false));
  }, [needsHydration]);

  async function removeNote(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-forest">
          Personal Revision Deck
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Saved Notes & Flashcards
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Bookmark any explanation or flashcard set inside AI Tutor to review right before tests.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Loading saved notes…
        </div>
      ) : notes.length === 0 ? (
        <div className="rounded-3xl border border-paper-border bg-white p-12 text-center shadow-soft">
          <Bookmark className="mx-auto h-9 w-9 text-ink-muted opacity-40" />
          <h2 className="mt-3 font-serif text-xl font-semibold text-ink">No saved notes yet</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Click the <strong>Save</strong> button on any AI Tutor answer to pin it here.
          </p>
          <Link
            href="/tutor"
            className="mt-4 inline-flex rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white hover:bg-forest-hover"
          >
            Open AI Tutor
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((note) => {
            const meta = getSubjectMeta(note.subjectSlug === 'all' ? 'science' : note.subjectSlug);
            const hasCards = Boolean(note.flashcards && note.flashcards.length > 0);
            const showCards = Boolean(expandedCards[note.id]);

            return (
              <article
                key={note.id}
                className="rounded-2xl border border-paper-border bg-white p-5 shadow-soft sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={cn('rounded-full border px-2.5 py-0.5 font-semibold', meta.badgeClass)}>
                        {meta.shortName}
                      </span>
                      <span className="rounded-full bg-paper-linen px-2 py-0.5 font-medium text-ink-secondary">
                        Class {note.standard}
                      </span>
                      <span className="capitalize text-ink-muted">{note.mode}</span>
                      <span className="text-ink-muted">· {formatRelativeTime(note.createdAt)}</span>
                    </div>
                    <h2 className="mt-2 font-serif text-xl font-semibold text-ink">{note.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeNote(note.id)}
                    aria-label="Delete saved note"
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                  {note.content}
                </p>

                {note.keyTakeaways.length > 0 && (
                  <ul className="mt-3 space-y-1 rounded-xl border border-paper-border bg-paper p-3.5 text-xs text-ink-secondary">
                    {note.keyTakeaways.map((kt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />
                        <span>{kt}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                  {note.chapterId && note.subjectSlug !== 'all' && (
                    <Link
                      href={`/subjects/${note.subjectSlug}/${note.chapterId}`}
                      className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {note.chapterTitle || 'Open source chapter'}
                    </Link>
                  )}
                  {hasCards && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCards((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
                      }
                      className="rounded-lg border border-forest-border bg-forest-tint px-3 py-1 font-semibold text-forest hover:bg-forest hover:text-white"
                    >
                      {showCards ? 'Hide flashcards' : `Practice ${note.flashcards!.length} flashcards`}
                    </button>
                  )}
                </div>

                {hasCards && showCards && (
                  <div className="mt-4">
                    <FlashcardDeck cards={note.flashcards!} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
