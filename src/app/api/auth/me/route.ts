import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSessionToken, getRequestUser, setSessionCookie, toSafeUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus } from '@/lib/env';
import { MODEL_SELECTION_IDS } from '@/lib/models';
import { normalizeAnswerMode } from '@/lib/standards';
import { recordQuizResult, toggleChapterCompleted, updateUserProfile } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  const { keys, sources } = await resolveApiKeys(req);
  const engine = buildEngineStatus(keys, sources);
  if (!user) {
    return NextResponse.json(
      { user: null, engine },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return NextResponse.json({ user, engine }, { headers: { 'Cache-Control': 'no-store' } });
}

const patchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  standard: z.coerce.number().int().min(1).max(12).optional(),
  board: z.enum(['CBSE / NCERT', 'ICSE', 'State Board', 'General K-12']).optional(),
  preferredMode: z
    .enum(['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy'])
    .optional(),
  preferredModel: z.enum(MODEL_SELECTION_IDS).optional(),
  toggleChapterId: z.string().min(1).max(120).optional(),
  quizResult: z
    .object({
      score: z.number().int().min(0).max(50),
      total: z.number().int().min(1).max(50),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' },
        { status: 400 }
      );
    }

    let updated = null;
    if (parsed.data.toggleChapterId) {
      updated = await toggleChapterCompleted(user.id, parsed.data.toggleChapterId);
    }
    if (parsed.data.quizResult) {
      updated = await recordQuizResult(
        user.id,
        parsed.data.quizResult.score,
        parsed.data.quizResult.total
      );
    }
    if (
      parsed.data.name !== undefined ||
      parsed.data.standard !== undefined ||
      parsed.data.board !== undefined ||
      parsed.data.preferredMode !== undefined ||
      parsed.data.preferredModel !== undefined
    ) {
      updated = await updateUserProfile(user.id, {
        name: parsed.data.name,
        standard: parsed.data.standard,
        board: parsed.data.board,
        preferredMode:
          parsed.data.preferredMode !== undefined
            ? normalizeAnswerMode(parsed.data.preferredMode)
            : undefined,
        preferredModel: parsed.data.preferredModel,
      });
    }

    if (!updated) {
      return NextResponse.json({ user });
    }

    const token = await createSessionToken(updated);
    const res = NextResponse.json({ user: toSafeUser(updated), token });
    setSessionCookie(res, token, req);
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}
