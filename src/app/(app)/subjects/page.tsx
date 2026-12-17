import { getCurrentUser } from '@/lib/auth';
import { getAllChaptersForUser } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { SubjectsClient } from '@/components/SubjectsClient';

export default async function SubjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ standard?: string }>;
}) {
  const params = await searchParams;
  const parsedStd = params.standard ? parseInt(params.standard, 10) : undefined;
  const requestedStandard =
    parsedStd && !Number.isNaN(parsedStd) && parsedStd >= 1 && parsedStd <= 12
      ? parsedStd
      : undefined;

  const user = await getCurrentUser();
  if (!user) {
    return (
      <SubjectsClient
        initialChapters={[]}
        requestedStandard={requestedStandard}
        needsHydration
      />
    );
  }

  const allChapters = (await getAllChaptersForUser(user.id)).map((ch) => ({
    id: ch.id,
    standard: ch.standard,
    subjectSlug: ch.subjectSlug,
    chapterNumber: ch.chapterNumber,
    bookTitle: ch.bookTitle,
    title: ch.title,
    pageRange: ch.pageRange,
    source: ch.source,
    sourceKind: ch.sourceKind,
    sourceUrl: ch.sourceUrl,
    chunkCount: chunkChapter(ch).length,
  }));

  return <SubjectsClient initialChapters={allChapters} requestedStandard={requestedStandard} />;
}
