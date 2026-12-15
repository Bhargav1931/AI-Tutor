import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { MODEL_SELECTION_IDS } from '@/lib/models';
import { normalizeAnswerMode } from '@/lib/standards';
import {
  createConversation,
  getAllChaptersForUser,
  getConversation,
  incrementQuestionsAsked,
  saveConversation,
} from '@/lib/store';
import { retrieveChunksHybrid } from '@/lib/rag/retriever';
import { enrichAttachmentsBeforeRetrieval, generateTutorAnswer } from '@/lib/rag/llm';
import type { ChatMessage, MessageAttachment, SubjectSlug } from '@/types';
import { truncate } from '@/lib/utils';

const SAFE_MEDIA_DATA_URL_RE =
  /^data:(?:image\/(?:png|jpeg|jpg|webp|gif)|audio\/(?:webm|ogg|mpeg|mp3|wav|mp4|x-wav|x-m4a));base64,[a-z0-9+/=\s]+$/i;
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[a-z0-9+/=\s]+$/i;

const attachmentSchema = z.object({
  id: z.string(),
  kind: z.enum(['image', 'video', 'audio']),
  name: z.string().max(200),
  mimeType: z.string().max(100),
  size: z.number().nonnegative(),
  url: z
    .string()
    .refine(
      (u) =>
        u.startsWith('/api/uploads/') ||
        u.startsWith('/samples/') ||
        (u.length < 3_400_000 && SAFE_MEDIA_DATA_URL_RE.test(u)),
      'Invalid attachment URL'
    ),
  durationSec: z.number().nonnegative().optional(),
  width: z.number().nonnegative().optional(),
  height: z.number().nonnegative().optional(),
  caption: z.string().max(600).optional(),
  transcript: z.string().max(2000).optional(),
  keyframes: z
    .array(
      z
        .string()
        .refine(
          (k) =>
            k.startsWith('/api/uploads/') ||
            (k.length < 600_000 && SAFE_IMAGE_DATA_URL_RE.test(k)),
          'Invalid keyframe URL'
        )
    )
    .max(6)
    .optional(),
  inlineDataUrl: z
    .string()
    .max(3_400_000)
    .refine((d) => SAFE_MEDIA_DATA_URL_RE.test(d), 'Invalid inline media payload')
    .optional(),
  sampleTopicHint: z.string().max(400).optional(),
});

const messageSchema = z.object({
  conversationId: z.string().optional(),
  content: z.string().max(4000).default(''),
  mode: z
    .enum(['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy'])
    .default('explain'),
  model: z.enum(MODEL_SELECTION_IDS).optional(),
  subjectSlug: z.string().default('all'),
  chapterId: z.string().optional(),
  includeOtherStandards: z.boolean().default(false),
  standardOverride: z.coerce.number().int().min(1).max(12).optional(),
  attachments: z.array(attachmentSchema).max(4).default([]),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid prompt payload.' },
        { status: 400 }
      );
    }

    const {
      conversationId,
      content,
      mode: rawMode,
      model,
      subjectSlug,
      chapterId,
      includeOtherStandards,
      standardOverride,
      attachments: rawAttachments,
    } = parsed.data;
    const mode = normalizeAnswerMode(rawMode);

    const trimmedContent = content.trim();
    if (!trimmedContent && rawAttachments.length === 0) {
      return NextResponse.json(
        { error: 'Please type a question or attach an image, video, or voice note.' },
        { status: 400 }
      );
    }

    const activeStandard = standardOverride ?? user.standard;
    const selectedModel = model ?? user.preferredModel ?? 'auto';
    const { keys } = await resolveApiKeys(req);
    const chapters = await getAllChaptersForUser(user.id);
    const pinnedChapter = chapterId ? chapters.find((c) => c.id === chapterId) : undefined;

    // Stage 1: Multimodal enrichment (Whisper/Gemini audio transcription + vision topic/OCR extraction)
    const {
      attachments: enrichedAttachments,
      extraSearchTerms,
      enrichmentNotes,
    } = await enrichAttachmentsBeforeRetrieval({
      question: trimmedContent,
      attachments: rawAttachments as MessageAttachment[],
      modelSelection: selectedModel,
      keys,
    });

    let conversation = conversationId ? await getConversation(user.id, conversationId) : null;
    if (!conversation) {
      const initialTitle = trimmedContent
        ? truncate(trimmedContent, 48)
        : enrichedAttachments[0]?.transcript
          ? truncate(enrichedAttachments[0].transcript, 48)
          : enrichedAttachments[0]?.caption
            ? truncate(enrichedAttachments[0].caption, 48)
            : `${enrichedAttachments[0]?.kind ?? 'Media'} question`;
      conversation = await createConversation({
        userId: user.id,
        title: initialTitle,
        standard: activeStandard,
        subjectSlug: (pinnedChapter?.subjectSlug ?? subjectSlug) as SubjectSlug | 'all',
        chapterId: pinnedChapter?.id,
        chapterTitle: pinnedChapter?.title,
        includeOtherStandards,
      });
    } else {
      conversation.standard = activeStandard;
      conversation.subjectSlug = (pinnedChapter?.subjectSlug ?? subjectSlug) as SubjectSlug | 'all';
      conversation.chapterId = pinnedChapter?.id;
      conversation.chapterTitle = pinnedChapter?.title;
      conversation.includeOtherStandards = includeOtherStandards;
      if (conversation.messages.length === 0 && trimmedContent) {
        conversation.title = truncate(trimmedContent, 48);
      }
    }

    // Build combined multimodal retrieval query
    const mediaQueryBits = enrichedAttachments
      .flatMap((a) => [a.transcript, a.caption, a.sampleTopicHint])
      .filter((s): s is string => Boolean(s && s.trim()))
      .join(' ');
    const filenameHints = enrichedAttachments
      .map((a) => a.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '))
      .filter(
        (n) =>
          !/^(image|img|photo|video|vid|audio|voice|recording|capture|upload|blob|pasted)\b/i.test(
            n.trim()
          )
      )
      .join(' ');
    const retrievalQuery = [trimmedContent, mediaQueryBits, ...extraSearchTerms, filenameHints]
      .filter(Boolean)
      .join(' ')
      .trim();

    const retrieval = await retrieveChunksHybrid({
      chapters,
      query: retrievalQuery || pinnedChapter?.title || 'summary',
      standard: activeStandard,
      subjectSlug: conversation.subjectSlug,
      chapterId: pinnedChapter?.id,
      includeOtherStandards,
      userId: user.id,
      topK: 4,
    });

    // Stage 2: Grounded multi-model generation
    const answer = await generateTutorAnswer({
      question:
        trimmedContent ||
        mediaQueryBits ||
        `Explain the attached ${enrichedAttachments[0]?.kind ?? 'file'}`,
      mode,
      standard: activeStandard,
      retrieval,
      chapters,
      attachments: enrichedAttachments,
      modelSelection: selectedModel,
      keys,
      enrichmentNotes,
    });

    // Avoid bloating JSON store with huge base64 blobs while preserving uploaded URLs & tiny thumbnails
    const storedAttachments: MessageAttachment[] = enrichedAttachments.map((a) => {
      const copy = { ...a };
      if (copy.inlineDataUrl && copy.inlineDataUrl.length > 220_000) {
        delete copy.inlineDataUrl;
      }
      if (copy.url.startsWith('data:') && copy.url.length > 450_000 && a.kind === 'audio') {
        copy.url = '';
      }
      return copy;
    });

    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 12)}`,
      role: 'user',
      content: trimmedContent,
      createdAt: now,
      attachments: storedAttachments.length > 0 ? storedAttachments : undefined,
      requestedMode: mode,
    };

    const assistantMessage: ChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 12)}`,
      role: 'assistant',
      content: answer.headline,
      createdAt: new Date(Date.now() + 5).toISOString(),
      answer,
      modeVariants: { [mode]: answer },
      citations: retrieval.citations,
      retrievalQuery,
    };

    conversation.messages.push(userMessage, assistantMessage);
    await saveConversation(conversation);
    await incrementQuestionsAsked(user.id);

    return NextResponse.json({
      conversation,
      userMessage,
      assistantMessage,
      retrievalMeta: {
        confidence: retrieval.confidence,
        crossStandardFallback: retrieval.crossStandardFallback,
        crossSubjectFallback: retrieval.crossSubjectFallback,
        searchedChunks: retrieval.searchedChunks,
        totalIndexedChunks: retrieval.totalIndexedChunks,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Something went wrong generating the answer. Please try again.' },
      { status: 500 }
    );
  }
}
