import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { normalizeAnswerMode } from '@/lib/standards';
import { createSavedNote, listSavedNotes } from '@/lib/store';
import type { Citation, FlashcardItem, SubjectSlug } from '@/types';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const notes = await listSavedNotes(user.id);
  return NextResponse.json({ notes });
}

const createSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subjectSlug: z.string().default('all'),
  standard: z.coerce.number().int().min(1).max(12),
  chapterId: z.string().optional(),
  chapterTitle: z.string().optional(),
  mode: z.enum(['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy']).default('explain'),
  content: z.string().trim().min(5).max(8000),
  keyTakeaways: z.array(z.string().max(400)).max(10).default([]),
  flashcards: z.array(z.any()).max(12).optional(),
  citations: z.array(z.any()).max(6).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid note data.' }, { status: 400 });
    }
    const note = await createSavedNote({
      userId: user.id,
      title: parsed.data.title,
      subjectSlug: parsed.data.subjectSlug as SubjectSlug | 'all',
      standard: parsed.data.standard,
      chapterId: parsed.data.chapterId,
      chapterTitle: parsed.data.chapterTitle,
      mode: normalizeAnswerMode(parsed.data.mode),
      content: parsed.data.content,
      keyTakeaways: parsed.data.keyTakeaways,
      flashcards: parsed.data.flashcards as FlashcardItem[] | undefined,
      citations: parsed.data.citations as Citation[] | undefined,
    });
    return NextResponse.json({ note }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not save note.' }, { status: 500 });
  }
}
