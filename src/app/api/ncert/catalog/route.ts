import { NextResponse } from 'next/server';
import {
  getNcertBooksWithChapters,
  NCERT_TITLED_CHAPTERS,
  NCERT_TOTAL_BOOKS,
  NCERT_TOTAL_CHAPTERS,
} from '@/data/ncert-chapters';
import type { NcertBookEntry } from '@/data/ncert-catalog';
import { ensureCatalogSeeded } from '@/lib/store';
import type { SubjectSlug } from '@/types';

export const dynamic = 'force-dynamic';

const VALID_SUBJECTS = new Set<string>([
  'mathematics',
  'science',
  'english',
  'social-studies',
  'physics',
  'chemistry',
  'biology',
  'computer-science',
]);
const VALID_MEDIUMS = new Set<string>(['English', 'Hindi', 'Sanskrit']);
const VALID_STREAMS = new Set<string>(['Core', 'Science', 'Commerce', 'Humanities']);

export async function GET(req: Request) {
  await ensureCatalogSeeded().catch(() => {});
  const { searchParams } = new URL(req.url);
  const stdParam = searchParams.get('standard');
  const subjectParam = searchParams.get('subject') ?? 'all';
  const mediumParam = searchParams.get('medium') ?? 'all';
  const streamParam = searchParams.get('stream') ?? 'all';
  const query = (searchParams.get('q') ?? '').trim().slice(0, 120);

  let standard: number | 'all' = 'all';
  if (stdParam && stdParam !== 'all') {
    const parsed = parseInt(stdParam, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 12) {
      standard = parsed;
    }
  }

  const subjectSlug: SubjectSlug | 'all' = VALID_SUBJECTS.has(subjectParam)
    ? (subjectParam as SubjectSlug)
    : 'all';
  const medium: NcertBookEntry['medium'] | 'all' = VALID_MEDIUMS.has(mediumParam)
    ? (mediumParam as NcertBookEntry['medium'])
    : 'all';
  const stream: NcertBookEntry['stream'] | 'all' = VALID_STREAMS.has(streamParam)
    ? (streamParam as NcertBookEntry['stream'])
    : 'all';

  const books = getNcertBooksWithChapters({
    standard,
    subjectSlug,
    medium,
    stream,
    query,
  });

  const matchedChapters = books.reduce((sum, b) => sum + b.chapters.length, 0);

  return NextResponse.json(
    {
      books,
      summary: {
        totalBooks: NCERT_TOTAL_BOOKS,
        totalChapters: NCERT_TOTAL_CHAPTERS,
        titledChapters: NCERT_TITLED_CHAPTERS,
        matchedBooks: books.length,
        matchedChapters,
      },
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    }
  );
}
