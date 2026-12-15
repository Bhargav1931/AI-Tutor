import { getCurrentUser } from '@/lib/auth';
import { getAllChaptersForUser, listConversations, listSavedNotes } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { DashboardClient } from '@/components/DashboardClient';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <DashboardClient chapters={[]} recentChats={[]} savedNoteCount={0} needsHydration />
    );
  }

  const [chapters, conversations, notes] = await Promise.all([
    getAllChaptersForUser(user.id),
    listConversations(user.id),
    listSavedNotes(user.id),
  ]);

  const enriched = chapters.map((ch) => ({
    id: ch.id,
    standard: ch.standard,
    subjectSlug: ch.subjectSlug,
    chapterNumber: ch.chapterNumber,
    title: ch.title,
    summary: ch.summary,
    pageRange: ch.pageRange,
    estimatedMinutes: ch.estimatedMinutes,
    source: ch.source,
    sourceKind: ch.sourceKind,
    chunkCount: chunkChapter(ch).length,
  }));

  const recentChats = conversations.slice(0, 6).map((c) => ({
    id: c.id,
    title: c.title,
    standard: c.standard,
    subjectSlug: c.subjectSlug,
    messageCount: c.messages.length,
    updatedAt: c.updatedAt,
  }));

  return (
    <DashboardClient
      chapters={enriched}
      recentChats={recentChats}
      savedNoteCount={notes.length}
    />
  );
}
