import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getAllChaptersForUser } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { retrieveChunksHybrid } from '@/lib/rag/retriever';
import type { SubjectSlug } from '@/types';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const stdParam = url.searchParams.get('standard');
  const subjectParam = url.searchParams.get('subject') ?? 'all';
  const query = (url.searchParams.get('q') ?? '').trim();

  const allChapters = await getAllChaptersForUser(user.id);
  const totalChunks = allChapters.reduce((sum, ch) => sum + chunkChapter(ch).length, 0);

  let filtered = allChapters;
  if (stdParam && stdParam !== 'all') {
    const std = parseInt(stdParam, 10);
    if (!Number.isNaN(std)) filtered = filtered.filter((c) => c.standard === std);
  }
  if (subjectParam !== 'all') {
    filtered = filtered.filter((c) => c.subjectSlug === subjectParam);
  }

  filtered.sort((a, b) => a.standard - b.standard || a.chapterNumber - b.chapterNumber);

  const enriched = filtered.map((ch) => ({
    ...ch,
    chunkCount: chunkChapter(ch).length,
    completed: user.completedChapterIds.includes(ch.id),
  }));

  let searchHits: Awaited<ReturnType<typeof retrieveChunksHybrid>>['citations'] = [];
  if (query.length >= 2) {
    const std = stdParam && stdParam !== 'all' ? parseInt(stdParam, 10) : user.standard;
    const retrieval = await retrieveChunksHybrid({
      chapters: allChapters,
      query,
      standard: Number.isNaN(std) ? user.standard : std,
      subjectSlug: (subjectParam === 'all' ? 'all' : subjectParam) as SubjectSlug | 'all',
      includeOtherStandards: stdParam === 'all' || !stdParam,
      userId: user.id,
      topK: 8,
    });
    searchHits = retrieval.citations;
  }

  return NextResponse.json({
    chapters: enriched,
    searchHits,
    stats: {
      totalChapters: allChapters.length,
      uploadedChapters: allChapters.filter((c) => c.source === 'uploaded').length,
      totalChunks,
    },
  });
}
