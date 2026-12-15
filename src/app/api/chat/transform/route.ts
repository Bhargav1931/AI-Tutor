import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { MODEL_SELECTION_IDS } from '@/lib/models';
import { normalizeAnswerMode } from '@/lib/standards';
import { getAllChaptersForUser, getConversation, saveConversation } from '@/lib/store';
import { retrieveChunksHybrid } from '@/lib/rag/retriever';
import { generateTutorAnswer } from '@/lib/rag/llm';
import { extractQueryFromCitations } from '@/lib/rag/synthesizer';

const schema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
  mode: z.enum(['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy']),
  standardOverride: z.coerce.number().int().min(1).max(12).optional(),
  model: z.enum(MODEL_SELECTION_IDS).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid transform request.' }, { status: 400 });
    }

    const { conversationId, messageId, standardOverride, model } = parsed.data;
    const mode = normalizeAnswerMode(parsed.data.mode);
    const conversation = await getConversation(user.id, conversationId);
    if (!conversation) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });

    const msgIdx = conversation.messages.findIndex((m) => m.id === messageId && m.role === 'assistant');
    if (msgIdx < 0) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });

    const target = conversation.messages[msgIdx];
    const activeStandard = standardOverride ?? target.answer?.standard ?? user.standard;
    const selectedModel = model ?? user.preferredModel ?? 'auto';
    const { keys } = await resolveApiKeys(req);

    // Return cached variant when standard and explicit model haven't changed
    const cached = target.modeVariants?.[mode];
    const sameModel =
      !model ||
      model === 'auto' ||
      (model === 'local-rag' && cached?.engine === 'local-rag') ||
      cached?.modelUsed === model;

    if (cached && cached.standard === activeStandard && sameModel) {
      target.answer = cached;
      await saveConversation(conversation);
      return NextResponse.json({ answer: cached, message: target, cached: true });
    }

    const prevUserMsg = [...conversation.messages.slice(0, msgIdx)]
      .reverse()
      .find((m) => m.role === 'user');
    const question =
      prevUserMsg?.content ||
      target.retrievalQuery ||
      extractQueryFromCitations(target.citations ?? []);

    const chapters = await getAllChaptersForUser(user.id);
    const retrieval = await retrieveChunksHybrid({
      chapters,
      query: target.retrievalQuery || question,
      standard: activeStandard,
      subjectSlug: conversation.subjectSlug,
      chapterId: conversation.chapterId,
      includeOtherStandards: conversation.includeOtherStandards,
      userId: user.id,
      topK: 4,
    });

    const newAnswer = await generateTutorAnswer({
      question,
      mode,
      standard: activeStandard,
      retrieval,
      chapters,
      attachments: prevUserMsg?.attachments ?? [],
      modelSelection: selectedModel,
      keys,
    });

    target.answer = newAnswer;
    target.citations = retrieval.citations;
    target.modeVariants = { ...(target.modeVariants ?? {}), [mode]: newAnswer };
    await saveConversation(conversation);

    return NextResponse.json({ answer: newAnswer, message: target, cached: false });
  } catch {
    return NextResponse.json({ error: 'Failed to transform explanation.' }, { status: 500 });
  }
}
