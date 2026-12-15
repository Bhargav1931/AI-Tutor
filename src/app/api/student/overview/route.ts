import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getEngineStatus } from '@/lib/env';
import {
  getAllChaptersForUser,
  listConversations,
  listSavedNotes,
  probeSupabaseConnection,
} from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import { getSubjectMeta, getSubjectsForStandard } from '@/lib/subjects';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const forceProbe = url.searchParams.get('probe') === '1';

  const [dbProbe, allChapters, conversations, notes] = await Promise.all([
    probeSupabaseConnection(forceProbe),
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

  const engine = getEngineStatus();

  return NextResponse.json(
    {
      student: user,
      backend: {
        storageProvider: engine.storageProvider,
        storageLabel: engine.storageLabel,
        supabaseConfigured: dbProbe.configured,
        supabaseLive: dbProbe.live,
        supabaseProjectRef: dbProbe.projectRef,
        supabaseError: dbProbe.error,
        tables: [
          { name: 'students', label: 'Your Profile Record', count: 1 },
          { name: 'curated_chapters', label: 'Built-in Textbook Chapters', count: CURATED_CHAPTERS.length },
          { name: 'student_chapters', label: 'Your Uploaded / URL Chapters', count: uploadedChapters.length },
          { name: 'student_conversations', label: 'Your Tutor Chats', count: conversationRows.length },
          { name: 'student_notes', label: 'Your Saved Notes', count: noteRows.length },
        ],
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
