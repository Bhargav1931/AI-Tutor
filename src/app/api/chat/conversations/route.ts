import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { createConversation, getChapterById, listConversations } from '@/lib/store';
import type { SubjectSlug } from '@/types';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const conversations = await listConversations(user.id);
  const summaries = conversations.map((c) => ({
    id: c.id,
    title: c.title,
    standard: c.standard,
    subjectSlug: c.subjectSlug,
    chapterId: c.chapterId,
    chapterTitle: c.chapterTitle,
    includeOtherStandards: c.includeOtherStandards,
    messageCount: c.messages.length,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    lastPreview:
      c.messages[c.messages.length - 1]?.answer?.headline ??
      c.messages[c.messages.length - 1]?.content?.slice(0, 90) ??
      'Empty study chat',
  }));
  return NextResponse.json({ conversations: summaries });
}

const createSchema = z.object({
  title: z.string().trim().max(120).optional(),
  subjectSlug: z.string().default('all'),
  chapterId: z.string().optional(),
  includeOtherStandards: z.boolean().default(false),
  standard: z.coerce.number().int().min(1).max(12).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid conversation options.' }, { status: 400 });
    }
    let chapterTitle: string | undefined;
    let subjectSlug = parsed.data.subjectSlug as SubjectSlug | 'all';
    if (parsed.data.chapterId) {
      const ch = await getChapterById(user.id, parsed.data.chapterId);
      if (ch) {
        chapterTitle = ch.title;
        subjectSlug = ch.subjectSlug;
      }
    }
    const conversation = await createConversation({
      userId: user.id,
      title: parsed.data.title || (chapterTitle ? `Study: ${chapterTitle}` : 'New study chat'),
      standard: parsed.data.standard ?? user.standard,
      subjectSlug,
      chapterId: parsed.data.chapterId,
      chapterTitle,
      includeOtherStandards: parsed.data.includeOtherStandards,
    });
    return NextResponse.json({ conversation }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create chat.' }, { status: 500 });
  }
}
