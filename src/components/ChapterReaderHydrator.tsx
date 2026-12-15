'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import type { TextbookChapter } from '@/types';
import { ChapterReaderClient } from './ChapterReaderClient';

export function ChapterReaderHydrator({ chapterId }: { chapterId: string }) {
  const [chapter, setChapter] = useState<TextbookChapter | null>(null);
  const [chunkCount, setChunkCount] = useState(0);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/textbooks/${encodeURIComponent(chapterId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          setMissing(true);
          return;
        }
        const data = (await res.json()) as {
          chapter?: TextbookChapter & { chunkCount?: number };
        };
        if (data.chapter) {
          setChapter(data.chapter);
          setChunkCount(data.chapter.chunkCount ?? data.chapter.sections.length);
        } else {
          setMissing(true);
        }
      })
      .catch(() => setMissing(true));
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

  if (!chapter) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Opening chapter…
      </div>
    );
  }

  return <ChapterReaderClient chapter={chapter} chunkCount={chunkCount} />;
}
