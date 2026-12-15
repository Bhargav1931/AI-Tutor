import { getCurrentUser } from '@/lib/auth';
import { getAllChaptersForUser } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { LibraryClient } from '@/components/LibraryClient';

export default async function LibraryPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <LibraryClient
        initialChapters={[]}
        initialStats={{ totalChapters: 0, uploadedChapters: 0, totalChunks: 0 }}
      />
    );
  }

  const all = (await getAllChaptersForUser(user.id)).sort(
    (a, b) => a.standard - b.standard || a.chapterNumber - b.chapterNumber
  );
  const enriched = all.map((ch) => ({
    ...ch,
    chunkCount: chunkChapter(ch).length,
    completed: user.completedChapterIds.includes(ch.id),
  }));
  const totalChunks = enriched.reduce((sum, c) => sum + c.chunkCount, 0);

  return (
    <LibraryClient
      initialChapters={enriched}
      initialStats={{
        totalChapters: enriched.length,
        uploadedChapters: enriched.filter((c) => c.source === 'uploaded').length,
        totalChunks,
      }}
    />
  );
}
