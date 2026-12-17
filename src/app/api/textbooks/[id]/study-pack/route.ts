import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import {
  getChapterById,
  getChapterStudyPack,
  saveChapterStudyPack,
} from '@/lib/store';
import { buildInstantStudyPack, generateAiStudyPack } from '@/lib/study-pack';
import type { ModelSelectionId } from '@/types';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { id } = await context.params;
  const chapter = await getChapterById(user.id, id);
  if (!chapter) {
    return NextResponse.json({ error: 'Chapter not found' }, { status: 404 });
  }

  // Prefer cached AI pack if present (for catalog chapters or enhanced cards/quiz)
  const cached = await getChapterStudyPack(id);
  if (cached && cached.source === 'ai') {
    return NextResponse.json({ pack: cached, cached: true });
  }

  const instant = buildInstantStudyPack(chapter);
  return NextResponse.json({ pack: instant, cached: false });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { id } = await context.params;
  const chapter = await getChapterById(user.id, id);
  if (!chapter) {
    return NextResponse.json({ error: 'Chapter not found' }, { status: 404 });
  }

  let body: { force?: boolean; model?: ModelSelectionId } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    body = {};
  }

  if (!body.force) {
    const cached = await getChapterStudyPack(id);
    if (cached && cached.source === 'ai') {
      return NextResponse.json({ pack: cached, generated: false, cached: true });
    }
  }

  const { keys } = await resolveApiKeys(req);
  const aiPack = await generateAiStudyPack({
    chapter,
    keys,
    preferredModel: body.model ?? user.preferredModel,
  });

  if (!aiPack) {
    const fallback = buildInstantStudyPack(chapter);
    return NextResponse.json(
      {
        pack: fallback,
        generated: false,
        error:
          'No reachable AI provider key is configured yet (or this chapter needs its official PDF imported first). Add a free Gemini or Groq key in AI Keys to generate full AI lessons & quizzes.',
      },
      { status: 200 }
    );
  }

  await saveChapterStudyPack(id, aiPack);
  return NextResponse.json({ pack: aiPack, generated: true, cached: false });
}
