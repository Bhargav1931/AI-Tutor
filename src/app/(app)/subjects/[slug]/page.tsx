import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getAllChaptersForUser } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { ALL_SUBJECT_SLUGS } from '@/lib/subjects';
import { SubjectDetailClient } from '@/components/SubjectDetailClient';
import type { SubjectSlug } from '@/types';

export default async function SubjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ standard?: string }>;
}) {
  const { slug } = await params;
  if (!ALL_SUBJECT_SLUGS.includes(slug as SubjectSlug)) notFound();
  const sp = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    return (
      <SubjectDetailClient
        slug={slug as SubjectSlug}
        initialChapters={[]}
        stdParam={sp.standard}
        needsHydration
      />
    );
  }

  const allChapters = (await getAllChaptersForUser(user.id))
    .filter((c) => c.subjectSlug === slug)
    .map((ch) => ({
      id: ch.id,
      standard: ch.standard,
      subjectSlug: ch.subjectSlug,
      chapterNumber: ch.chapterNumber,
      bookTitle: ch.bookTitle,
      title: ch.title,
      summary: ch.summary,
      pageRange: ch.pageRange,
      estimatedMinutes: ch.estimatedMinutes,
      tags: ch.tags,
      source: ch.source,
      sourceKind: ch.sourceKind,
      sourceUrl: ch.sourceUrl,
      chunkCount: chunkChapter(ch).length,
    }));

  return (
    <SubjectDetailClient
      slug={slug as SubjectSlug}
      initialChapters={allChapters}
      stdParam={sp.standard}
    />
  );
}
