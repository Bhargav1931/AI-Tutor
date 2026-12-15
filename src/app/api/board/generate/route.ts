import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { MODEL_SELECTION_IDS } from '@/lib/models';
import { getAllChaptersForUser, incrementQuestionsAsked } from '@/lib/store';
import { retrieveChunksHybrid } from '@/lib/rag/retriever';
import { generateConceptBoard } from '@/lib/board/generator';
import type { SubjectSlug } from '@/types';

export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  topic: z.string().trim().min(2, 'Enter a concept or topic to sketch.').max(200),
  standardOverride: z.coerce.number().int().min(1).max(12).optional(),
  subjectSlug: z.string().default('all'),
  chapterId: z.string().max(120).optional(),
  includeOtherStandards: z.boolean().default(true),
  layoutHint: z.enum(['auto', 'big-picture', 'flow', 'cycle', 'breakdown']).default('auto'),
  model: z.enum(MODEL_SELECTION_IDS).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid board request.' },
        { status: 400 }
      );
    }

    const { topic, standardOverride, subjectSlug, chapterId, includeOtherStandards, layoutHint, model } =
      parsed.data;
    const targetStandard = standardOverride ?? user.standard;
    const validSubject = (subjectSlug || 'all') as SubjectSlug | 'all';

    const [chapters, { keys }] = await Promise.all([
      getAllChaptersForUser(user.id),
      resolveApiKeys(req),
    ]);

    const retrieval = await retrieveChunksHybrid({
      chapters,
      query: topic,
      standard: targetStandard,
      subjectSlug: validSubject,
      chapterId: chapterId || undefined,
      includeOtherStandards,
      userId: user.id,
      topK: 4,
    });

    const board = await generateConceptBoard({
      topic,
      standard: targetStandard,
      subjectSlug: validSubject,
      layoutHint,
      retrieval,
      chapters,
      keys,
      preferredModel: model ?? user.preferredModel ?? 'auto',
    });

    await incrementQuestionsAsked(user.id).catch(() => undefined);

    return NextResponse.json({ board }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Board generation error:', err);
    return NextResponse.json(
      { error: 'Could not sketch the AI board right now. Please try again.' },
      { status: 500 }
    );
  }
}
