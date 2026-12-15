import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getChapterById } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { ChapterReaderClient } from '@/components/ChapterReaderClient';
import { ChapterReaderHydrator } from '@/components/ChapterReaderHydrator';

export default async function ChapterReaderPage({
  params,
}: {
  params: Promise<{ slug: string; chapterId: string }>;
}) {
  const { chapterId } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return <ChapterReaderHydrator chapterId={chapterId} />;
  }

  const chapter = await getChapterById(user.id, chapterId);
  if (!chapter) notFound();

  const chunkCount = chunkChapter(chapter).length;
  return <ChapterReaderClient chapter={chapter} chunkCount={chunkCount} />;
}
