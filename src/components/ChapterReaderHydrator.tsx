'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import type { ChapterStudyPack, TextbookChapter } from '@/types';
import { ChapterReaderClient } from './ChapterReaderClient';

export function ChapterReaderHydrator({
  chapterId,
  initialTab,
}: {
  chapterId: string;
  initialTab?: string;
}) {
  const [chapter, setChapter] = useState<TextbookChapter | null>(null);
  const [pack, setPack] = useState<ChapterStudyPack | null>(null);
  const [chunkCount, setChunkCount] = useState(0);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/textbooks/${encodeURIComponent(chapterId)}`, { cache: 'no-store' }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch(`/api/textbooks/${encodeURIComponent(chapterId)}/study-pack`, {
        cache: 'no-store',
      }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([chData, packData]) => {
        if (!active) return;
        const ch = (chData as { chapter?: TextbookChapter & { chunkCount?: number } } | null)
          ?.chapter;
        const sp = (packData as { pack?: ChapterStudyPack } | null)?.pack;
        if (ch && sp) {
          setChapter(ch);
          setPack(sp);
          setChunkCount(ch.chunkCount ?? ch.sections.length);
        } else {
          setMissing(true);
        }
      })
      .catch(() => {
        if (active) setMissing(true);
      });
    return () => {
      active = false;
    };
  }, [chapterId]);

  if (missing) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center">
        <h2 className="font-serif text-2xl font-semibold text-ink">Chapter not found</h2>
        <p className="mt-2 text-sm text-ink-secondary">
          This chapter may have been removed or belongs to another account.
        </p>
        <Link
          href="/subjects"
          className="mt-4 inline-flex rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Subjects
        </Link>
      </div>
    );
  }

  if (!chapter || !pack) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Opening interactive chapter…
      </div>
    );
  }

  return (
    <ChapterReaderClient
      key={chapter.id}
      chapter={chapter}
      chunkCount={chunkCount}
      initialPack={pack}
      initialTab={initialTab}
    />
  );
}
