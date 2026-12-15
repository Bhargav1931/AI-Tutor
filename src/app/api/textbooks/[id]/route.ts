import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { deleteUploadedChapter, getChapterById } from '@/lib/store';
import { chunkChapter } from '@/lib/rag/chunker';
import { deleteChapterVectors } from '@/lib/rag/vector-store';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const chapter = await getChapterById(user.id, id);
  if (!chapter) return NextResponse.json({ error: 'Chapter not found.' }, { status: 404 });

  return NextResponse.json({
    chapter: {
      ...chapter,
      chunkCount: chunkChapter(chapter).length,
      completed: user.completedChapterIds.includes(chapter.id),
    },
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const deleted = await deleteUploadedChapter(user.id, id);
  if (!deleted) {
    return NextResponse.json(
      { error: 'Uploaded chapter not found (built-in textbook chapters cannot be deleted).' },
      { status: 404 }
    );
  }
  await deleteChapterVectors(id);
  return NextResponse.json({ ok: true });
}
