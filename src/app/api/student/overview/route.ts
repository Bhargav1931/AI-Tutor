import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import {
  getAllChaptersForUser,
  listConversations,
  listSavedNotes,
} from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [allChapters, conversations, notes] = await Promise.all([
    getAllChaptersForUser(user.id),
    listConversations(user.id),
    listSavedNotes(user.id),
  ]);

  const uploadedChapters = allChapters
    .filter((c) => c.source === 'uploaded')
    .map((c) => ({
      id: c.id,
      title: c.title,
      bookTitle: c.bookTitle,
      subjectSlug: c.subjectSlug,
      standard: c.standard,
      sourceKind: c.sourceKind ?? 'file',
      sourceUrl: c.sourceUrl,
      pageRange: c.pageRange,
      chunkCount: chunkChapter(c).length,
      createdAt: c.createdAt,
    }));

  const myStdChapters = allChapters.filter((c) => c.standard === user.standard);
  const subjectSlugs = Array.from(
    new Set([...getSubjectsForStandard(user.standard), ...myStdChapters.map((c) => c.subjectSlug)])
  );

  const subjectProgress = subjectSlugs.map((slug) => {
    const meta = getSubjectMeta(slug);
    const list = myStdChapters.filter((c) => c.subjectSlug === slug);
    const completed = list.filter((c) => user.completedChapterIds.includes(c.id)).length;
    return {
      slug,
      name: meta.name,
      shortName: meta.shortName,
      accent: meta.accent,
      total: list.length,
      completed,
      percent: list.length > 0 ? Math.round((completed / list.length) * 100) : 0,
    };
  });

  const conversationRows = conversations.map((c) => ({
    id: c.id,
    title: c.title,
    standard: c.standard,
    subjectSlug: c.subjectSlug,
    chapterTitle: c.chapterTitle,
    messageCount: c.messages.length,
    updatedAt: c.updatedAt,
    createdAt: c.createdAt,
  }));

  const noteRows = notes.map((n) => ({
    id: n.id,
    title: n.title,
    subjectSlug: n.subjectSlug,
    standard: n.standard,
    mode: n.mode,
    flashcardCount: n.flashcards?.length ?? 0,
    createdAt: n.createdAt,
  }));

  const completedChapters = allChapters
    .filter((c) => user.completedChapterIds.includes(c.id))
    .map((c) => ({
      id: c.id,
      title: c.title,
      standard: c.standard,
      subjectSlug: c.subjectSlug,
      pageRange: c.pageRange,
    }));

  return NextResponse.json(
    {
      student: user,
      summary: {
        totalChapters: allChapters.length,
        completedCount: completedChapters.length,
        uploadedCount: uploadedChapters.length,
        conversationCount: conversationRows.length,
        noteCount: noteRows.length,
      },
      subjectProgress,
      completedChapters,
      uploadedChapters,
      conversations: conversationRows,
      notes: noteRows,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
