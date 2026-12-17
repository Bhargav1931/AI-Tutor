import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getChapterById, getChapterStudyPack } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { buildInstantStudyPack } from '@/lib/study-pack';
import { ChapterReaderClient } from '@/components/ChapterReaderClient';
import { ChapterReaderHydrator } from '@/components/ChapterReaderHydrator';

export default async function ChapterReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; chapterId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ chapterId }, { tab }] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  if (!user) {
    return <ChapterReaderHydrator chapterId={chapterId} initialTab={tab} />;
  }

  const chapter = await getChapterById(user.id, chapterId);
  if (!chapter) notFound();

  const [cachedPack] = await Promise.all([getChapterStudyPack(chapterId)]);
  const initialPack =
    cachedPack && cachedPack.source === 'ai'
      ? cachedPack
      : buildInstantStudyPack(chapter);
  const chunkCount = chunkChapter(chapter).length;

  return (
    <ChapterReaderClient
      key={chapter.id}
      chapter={chapter}
      chunkCount={chunkCount}
      initialPack={initialPack}
      initialTab={tab}
    />
  );
}
