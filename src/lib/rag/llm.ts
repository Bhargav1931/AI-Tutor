import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AIProviderId,
  AnswerMode,
  MessageAttachment,
  ModelSelectionId,
  TextbookChapter,
  TutorAnswer,
} from '@/types';
import type { CloudProviderKey, ResolvedApiKeys } from '@/lib/api-keys';
import { getOllamaBaseUrl, getOllamaChatModel, getOllamaEmbedModel } from '@/lib/env';
import { getModelMeta } from '@/lib/models';
import {
  formatStandard,
  getAnswerModeMeta,
  getTierForStandard,
  normalizeAnswerMode,
  type ActiveAnswerMode,
} from '@/lib/standards';
import { UPLOADS_DIR } from '@/lib/store';
import type { RetrievalResult } from './retriever';
import { synthesizeLocalAnswer } from './synthesizer';

interface BinaryMedia {
  data: string; // base64
  mimeType: string;
}

const DATA_URL_RE = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i;

function parseDataUrl(url?: string, maxBytes = 6 * 1024 * 1024): BinaryMedia | null {
  if (!url || !url.startsWith('data:')) return null;
  const m = url.match(DATA_URL_RE);
  if (!m) return null;
  const mimeType = m[1].toLowerCase();
  const data = m[2].replace(/\s+/g, '');
  if ((data.length * 3) / 4 > maxBytes) return null;
  return { data, mimeType };
}

async function loadMediaBinary(
  url: string,
  mimeType: string,
  inlineDataUrl?: string,
  maxBytes = 12 * 1024 * 1024
): Promise<BinaryMedia | null> {
  // Prefer compact inlineDataUrl when present (works across stateless Vercel lambdas & rasterized SVGs)
  const inline = parseDataUrl(inlineDataUrl, maxBytes);
  if (inline) return inline;

  if (url.startsWith('data:')) {
    return parseDataUrl(url, maxBytes);
  }

  try {
    if (url.startsWith('/api/uploads/')) {
      const filename = path.basename(url.replace('/api/uploads/', ''));
      const fullPath = path.join(UPLOADS_DIR, filename);
      const stat = await fs.stat(fullPath);
      if (stat.size > maxBytes) return null;
      const buf = await fs.readFile(fullPath);
      return { data: buf.toString('base64'), mimeType };
    }
    if (url.startsWith('/samples/')) {
      const filename = path.basename(url.replace('/samples/', ''));
      const fullPath = path.join(process.cwd(), 'public', 'samples', filename);
      const buf = await fs.readFile(fullPath);
      return { data: buf.toString('base64'), mimeType };
    }
  } catch {
    return null;
  }
  return null;
}

function isRasterImageMime(mime: string): boolean {
  return (
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    mime === 'image/webp' ||
    mime === 'image/gif'
  );
}

async function collectVisualFrames(attachments: MessageAttachment[]): Promise<BinaryMedia[]> {
  const frames: BinaryMedia[] = [];
  for (const att of attachments.slice(0, 4)) {
    if (frames.length >= 4) break;
    if (att.kind === 'image') {
      const media = await loadMediaBinary(att.url, att.mimeType, att.inlineDataUrl, 8 * 1024 * 1024);
      if (media && isRasterImageMime(media.mimeType)) {
        frames.push({
          data: media.data,
          mimeType: media.mimeType === 'image/jpg' ? 'image/jpeg' : media.mimeType,
        });
      }
    } else if (att.kind === 'video' && att.keyframes?.length) {
      for (const kf of att.keyframes.slice(0, 3)) {
        if (frames.length >= 4) break;
        const media = await loadMediaBinary(kf, 'image/jpeg', undefined, 2 * 1024 * 1024);
        if (media && isRasterImageMime(media.mimeType)) {
          frames.push({
            data: media.data,
            mimeType: media.mimeType === 'image/jpg' ? 'image/jpeg' : media.mimeType,
          });
        }
      }
    }
  }
  return frames;
}

function extractSvgLabels(rawSvg: string): string {
  const texts: string[] = [];
  const re = /<text[^>]*>([\s\S]*?)<\/text>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rawSvg)) !== null) {
    const clean = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean) texts.push(clean);
  }
  return texts.join(' · ').slice(0, 300);
}

function parseJsonSafe(raw: string): Partial<TutorAnswer> | null {
  try {
    return JSON.parse(raw) as Partial<TutorAnswer>;
  } catch {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim()) as Partial<TutorAnswer>;
      } catch {
        // continue
      }
    }
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as Partial<TutorAnswer>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

interface CandidateTarget {
  provider: CloudProviderKey | 'ollama';
  apiModel: string;
  label: string;
  apiKey: string;
  baseUrl?: string;
}

function buildProviderCandidates(
  selection: ModelSelectionId | undefined,
  keys: ResolvedApiKeys
): { candidates: CandidateTarget[]; missingRequestedLabel?: string } {
  const requested = selection ?? 'auto';
  if (requested === 'local-rag') return { candidates: [] };

  const orModel = keys.openrouterModel || 'google/gemini-2.0-flash-001';
  const ollamaUrl = keys.ollamaBaseUrl || getOllamaBaseUrl();
  const ollamaDefault = keys.ollamaChatModel || getOllamaChatModel();
  const all: Record<Exclude<ModelSelectionId, 'auto' | 'local-rag'>, CandidateTarget | null> = {
    'groq-llama-3.3-70b': keys.groq
      ? { provider: 'groq', apiModel: 'llama-3.3-70b-versatile', label: 'Groq Llama 3.3 70B', apiKey: keys.groq }
      : null,
    'groq-llama-3.1-8b': keys.groq
      ? { provider: 'groq', apiModel: 'llama-3.1-8b-instant', label: 'Groq Llama 3.1 8B', apiKey: keys.groq }
      : null,
    'gemini-2.5-flash': keys.gemini
      ? { provider: 'gemini', apiModel: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', apiKey: keys.gemini }
      : null,
    'gemini-2.5-pro': keys.gemini
      ? { provider: 'gemini', apiModel: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', apiKey: keys.gemini }
      : null,
    'gpt-4o-mini': keys.openai
      ? { provider: 'openai', apiModel: 'gpt-4o-mini', label: 'GPT-4o mini', apiKey: keys.openai }
      : null,
    'gpt-4o': keys.openai
      ? { provider: 'openai', apiModel: 'gpt-4o', label: 'GPT-4o', apiKey: keys.openai }
      : null,
    'claude-sonnet-4-5': keys.anthropic
      ? { provider: 'anthropic', apiModel: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', apiKey: keys.anthropic }
      : null,
    'openrouter-auto': keys.openrouter
      ? { provider: 'openrouter', apiModel: orModel, label: `OpenRouter (${orModel.split('/').pop()})`, apiKey: keys.openrouter }
      : null,
    'ollama-auto': ollamaUrl
      ? { provider: 'ollama', apiModel: ollamaDefault, label: `Ollama (${ollamaDefault})`, apiKey: '', baseUrl: ollamaUrl }
      : null,
    'ollama-llama3.2': ollamaUrl
      ? { provider: 'ollama', apiModel: 'llama3.2:3b', label: 'Llama 3.2 3B (Ollama)', apiKey: '', baseUrl: ollamaUrl }
      : null,
    'ollama-qwen2.5': ollamaUrl
      ? { provider: 'ollama', apiModel: 'qwen2.5:3b', label: 'Qwen 2.5 3B (Ollama)', apiKey: '', baseUrl: ollamaUrl }
      : null,
  };

  const orderedAuto = [
    all['gemini-2.5-flash'],
    all['groq-llama-3.3-70b'],
    all['gpt-4o-mini'],
    all['claude-sonnet-4-5'],
    all['openrouter-auto'],
    all['ollama-auto'],
  ].filter((c): c is CandidateTarget => Boolean(c));

  if (requested === 'auto') {
    return { candidates: orderedAuto };
  }

  const chosen = all[requested];
  if (!chosen) {
    return {
      candidates: orderedAuto,
      missingRequestedLabel: getModelMeta(requested).label,
    };
  }

  return {
    candidates: [chosen, ...orderedAuto.filter((c) => c.provider !== chosen.provider)],
  };
}

// ============================================================================
// STAGE 1: MULTIMODAL PRE-RETRIEVAL ENRICHMENT (Audio Whisper/Gemini + Vision)
// ============================================================================

async function transcribeAudioWithOpenAI(media: BinaryMedia, apiKey: string): Promise<string | null> {
  try {
    const ext = media.mimeType.includes('wav')
      ? 'wav'
      : media.mimeType.includes('mpeg') || media.mimeType.includes('mp3')
        ? 'mp3'
        : media.mimeType.includes('ogg')
          ? 'ogg'
          : media.mimeType.includes('mp4') || media.mimeType.includes('m4a')
            ? 'm4a'
            : 'webm';
    const bytes = Buffer.from(media.data, 'base64');
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: media.mimeType }), `voice.${ext}`);
    form.append('model', 'whisper-1');
    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { text?: string };
    return data.text?.trim() || null;
  } catch {
    return null;
  }
}

async function quickGeminiDescribe(parts: Array<Record<string, unknown>>, apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 160 },
        }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}

async function quickOpenAIVisionDescribe(
  frames: BinaryMedia[],
  apiKey: string,
  baseUrl = 'https://api.openai.com/v1/chat/completions',
  model = 'gpt-4o-mini',
  extraHeaders?: Record<string, string>
): Promise<string | null> {
  try {
    const content: Array<Record<string, unknown>> = [
      {
        type: 'text',
        text: 'Briefly extract any printed/handwritten text, equations, diagram labels, and the exact school textbook topic shown here in 1-2 short plain sentences.',
      },
      ...frames.slice(0, 2).map((f) => ({
        type: 'image_url',
        image_url: { url: `data:${f.mimeType};base64,${f.data}` },
      })),
    ];
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(extraHeaders ?? {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 160,
        messages: [{ role: 'user', content }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return json.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function quickAnthropicVisionDescribe(frames: BinaryMedia[], apiKey: string): Promise<string | null> {
  try {
    const content: Array<Record<string, unknown>> = [
      ...frames.slice(0, 2).map((f) => ({
        type: 'image',
        source: { type: 'base64', media_type: f.mimeType, data: f.data },
      })),
      {
        type: 'text',
        text: 'Briefly extract any printed/handwritten text, equations, diagram labels, and the exact school textbook topic shown here in 1-2 short plain sentences.',
      },
    ];
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5',
        max_tokens: 160,
        messages: [{ role: 'user', content }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    return json.content?.find((b) => b.type === 'text')?.text?.trim() || null;
  } catch {
    return null;
  }
}

export async function enrichAttachmentsBeforeRetrieval(input: {
  question: string;
  attachments: MessageAttachment[];
  modelSelection?: ModelSelectionId;
  keys: ResolvedApiKeys;
}): Promise<{
  attachments: MessageAttachment[];
  extraSearchTerms: string[];
  enrichmentNotes: string[];
}> {
  const { question, modelSelection, keys } = input;
  const attachments = input.attachments.map((a) => ({ ...a }));
  const extraSearchTerms: string[] = [];
  const enrichmentNotes: string[] = [];

  if (attachments.length === 0) {
    return { attachments, extraSearchTerms, enrichmentNotes };
  }

  // 1. Extract embedded text labels from SVG diagrams even offline!
  for (const att of attachments) {
    if (att.kind === 'image' && att.mimeType === 'image/svg+xml' && !att.caption && !att.sampleTopicHint) {
      const loaded = await loadMediaBinary(att.url, att.mimeType, undefined, 1024 * 1024);
      if (loaded) {
        const labels = extractSvgLabels(Buffer.from(loaded.data, 'base64').toString('utf8'));
        if (labels) {
          att.caption = labels;
          extraSearchTerms.push(labels);
        }
      }
    }
  }

  if (modelSelection === 'local-rag') {
    return { attachments, extraSearchTerms, enrichmentNotes };
  }

  // 2. Transcribe un-transcribed voice notes using Gemini or OpenAI Whisper
  for (const att of attachments) {
    if (att.kind === 'audio' && !att.transcript?.trim()) {
      const media = await loadMediaBinary(att.url, att.mimeType, att.inlineDataUrl, 8 * 1024 * 1024);
      if (!media) continue;
      let transcript: string | null = null;
      let via = '';
      if (keys.gemini) {
        transcript = await quickGeminiDescribe(
          [
            { text: 'Transcribe this student voice question verbatim as plain text. Return only the spoken words.' },
            { inline_data: { mime_type: media.mimeType, data: media.data } },
          ],
          keys.gemini
        );
        via = 'Gemini audio';
      }
      if (!transcript && keys.openai) {
        transcript = await transcribeAudioWithOpenAI(media, keys.openai);
        via = 'OpenAI Whisper';
      }
      if (transcript) {
        att.transcript = transcript;
        extraSearchTerms.push(transcript);
        enrichmentNotes.push(`Voice transcribed via ${via}: “${transcript.slice(0, 140)}”`);
      }
    }
  }

  // 3. When a student sends an image/video with minimal text, extract its topic/OCR first so RAG finds the right chapter
  const hasRichQuery = question.trim().split(/\s+/).filter(Boolean).length >= 5;
  const needsVisionHint = attachments.some(
    (a) =>
      (a.kind === 'image' || a.kind === 'video') &&
      !a.caption?.trim() &&
      !a.sampleTopicHint?.trim()
  );

  if (needsVisionHint && !hasRichQuery && (keys.gemini || keys.openai || keys.anthropic || keys.openrouter)) {
    const frames = await collectVisualFrames(attachments);
    if (frames.length > 0) {
      let summary: string | null = null;
      if (keys.gemini) {
        summary = await quickGeminiDescribe(
          [
            {
              text: 'Briefly extract any printed/handwritten text, equations, diagram labels, and the exact school textbook topic shown here in 1-2 short plain sentences.',
            },
            ...frames.slice(0, 2).map((f) => ({ inline_data: { mime_type: f.mimeType, data: f.data } })),
          ],
          keys.gemini
        );
      } else if (keys.openai) {
        summary = await quickOpenAIVisionDescribe(frames, keys.openai);
      } else if (keys.anthropic) {
        summary = await quickAnthropicVisionDescribe(frames, keys.anthropic);
      } else if (keys.openrouter) {
        summary = await quickOpenAIVisionDescribe(
          frames,
          keys.openrouter,
          'https://openrouter.ai/api/v1/chat/completions',
          keys.openrouterModel || 'google/gemini-2.0-flash-001',
          { 'HTTP-Referer': 'https://bookspark.vercel.app', 'X-Title': 'Bookspark AI Tutor' }
        );
      }
      if (summary) {
        extraSearchTerms.push(summary);
        const firstVisual = attachments.find((a) => (a.kind === 'image' || a.kind === 'video') && !a.caption);
        if (firstVisual) firstVisual.caption = summary;
        enrichmentNotes.push(`Detected from visual input: ${summary}`);
      }
    }
  }

  return { attachments, extraSearchTerms, enrichmentNotes };
}

// ============================================================================
// STAGE 2: GROUNDED MULTI-MODEL ANSWER GENERATION
// ============================================================================

function modeSchemaHint(mode: ActiveAnswerMode): string {
  switch (mode) {
    case 'steps':
      return `"steps": [{ "stepNumber": number, "title": string, "detail": string, "formula"?: string, "tip"?: string }]`;
    case 'diagram':
      return `"diagram": { "title": string, "layout": "cycle" | "flow" | "hierarchy" | "concept-map", "caption": string, "nodes": [{ "id": string, "label": string, "sublabel"?: string, "role"?: "core" | "primary" | "secondary" | "input" | "outcome" }], "edges": [{ "from": string, "to": string, "label"?: string }] }`;
    case 'flashcards':
      return `"flashcards": [{ "id": string, "front": string, "back": string, "hint"?: string }] (4-6 cards from textbook facts only)`;
    case 'quiz':
      return `"quiz": [{ "id": string, "question": string, "options": string[] (2-4 items), "correctIndex": number, "explanation": string }] (2-4 factual questions)`;
    default:
      return `"sections": 1-3 concise sections using only textbook facts with inline citations [1], [2].`;
  }
}

function buildSystemPrompt(standard: number, mode: ActiveAnswerMode): string {
  const tier = getTierForStandard(standard);
  const modeMeta = getAnswerModeMeta(mode);
  return [
    `You are Bookspark, a textbook-grounded tutor teaching a ${formatStandard(standard)} student.`,
    `Guidance: ${tier.systemGuidance}`,
    `Output mode: "${mode}" (${modeMeta.label}).`,
    `STRICT GROUNDING: Use ONLY facts explicitly present in TEXTBOOK CONTEXT. Never invent extra facts, stories, analogies, page numbers, formulas, or flow steps not supported by the excerpts. Cite inline as [1], [2].`,
    `If the student attached an image, video, or audio clip, relate it directly to the provided textbook excerpts.`,
    `Return ONLY valid JSON (no markdown fences):`,
    `{ "headline": string, "intro": string, "sections": [{"heading": string, "body": string, "citationIndices"?: number[]}], "keyTakeaways": string[], "followUps": string[], "formulas"?: string[], "spokenSummary": string, "grounded": boolean }`,
    `Mode-specific field for "${mode}": ${modeSchemaHint(mode)}`,
  ].join('\n');
}

function buildContextPrompt(
  question: string,
  retrieval: RetrievalResult,
  attachments: MessageAttachment[]
): string {
  const ctx = retrieval.citations
    .map(
      (c, i) =>
        `[${i + 1}] ${c.bookTitle} | ${c.chapterTitle} — ${c.sectionHeading} (Class ${c.standard}, p. ${c.page}):\n${retrieval.ranked[i]?.chunk.text ?? c.excerpt}`
    )
    .join('\n\n');

  const attSummary = attachments
    .map(
      (a) =>
        `- ${a.kind}: ${a.name}${a.caption ? ` | note/OCR: ${a.caption}` : ''}${a.transcript ? ` | voice transcript: ${a.transcript}` : ''}${a.sampleTopicHint ? ` | sample topic: ${a.sampleTopicHint}` : ''}`
    )
    .join('\n');

  return [
    `TEXTBOOK CONTEXT:\n${ctx || '(No matching textbook passages found.)'}`,
    attSummary ? `\nATTACHMENTS:\n${attSummary}` : '',
    `\nSTUDENT QUESTION:\n${question || '(See attached media)'}`,
  ].join('\n');
}

function isValidSteps(steps: unknown): steps is NonNullable<TutorAnswer['steps']> {
  return (
    Array.isArray(steps) &&
    steps.length > 0 &&
    steps.every(
      (s) =>
        s &&
        typeof s === 'object' &&
        typeof (s as Record<string, unknown>).title === 'string' &&
        typeof (s as Record<string, unknown>).detail === 'string'
    )
  );
}

function isValidDiagram(d: unknown): d is NonNullable<TutorAnswer['diagram']> {
  if (!d || typeof d !== 'object') return false;
  const obj = d as Record<string, unknown>;
  const validLayouts = new Set(['flow', 'cycle', 'concept-map', 'hierarchy']);
  if (typeof obj.title !== 'string' || !validLayouts.has(String(obj.layout))) return false;
  if (!Array.isArray(obj.nodes) || obj.nodes.length < 2) return false;
  const ids = new Set<string>();
  for (const n of obj.nodes) {
    if (!n || typeof n !== 'object') return false;
    const id = (n as Record<string, unknown>).id;
    const label = (n as Record<string, unknown>).label;
    if (typeof id !== 'string' || typeof label !== 'string') return false;
    ids.add(id);
  }
  if (!Array.isArray(obj.edges)) return false;
  return obj.edges.every(
    (e) =>
      e &&
      typeof e === 'object' &&
      ids.has(String((e as Record<string, unknown>).from)) &&
      ids.has(String((e as Record<string, unknown>).to))
  );
}

function isValidFlashcards(cards: unknown): cards is NonNullable<TutorAnswer['flashcards']> {
  return (
    Array.isArray(cards) &&
    cards.length > 0 &&
    cards.every(
      (c) =>
        c &&
        typeof c === 'object' &&
        typeof (c as Record<string, unknown>).front === 'string' &&
        typeof (c as Record<string, unknown>).back === 'string'
    )
  );
}

function isValidQuiz(quiz: unknown): quiz is NonNullable<TutorAnswer['quiz']> {
  return (
    Array.isArray(quiz) &&
    quiz.length > 0 &&
    quiz.every((q) => {
      if (!q || typeof q !== 'object') return false;
      const obj = q as Record<string, unknown>;
      return (
        typeof obj.question === 'string' &&
        Array.isArray(obj.options) &&
        obj.options.length >= 2 &&
        obj.options.every((o) => typeof o === 'string') &&
        typeof obj.correctIndex === 'number' &&
        obj.correctIndex >= 0 &&
        obj.correctIndex < obj.options.length &&
        typeof obj.explanation === 'string'
      );
    })
  );
}

function mergeWithFallback(
  parsed: Partial<TutorAnswer>,
  fallback: TutorAnswer,
  engine: AIProviderId,
  engineLabel: string,
  modelUsed: string,
  extraNotes: string[]
): TutorAnswer {
  const noteParts = [parsed.mediaNote, ...extraNotes].filter(Boolean);
  return {
    ...fallback,
    headline: typeof parsed.headline === 'string' && parsed.headline.trim() ? parsed.headline.trim() : fallback.headline,
    intro: typeof parsed.intro === 'string' && parsed.intro.trim() ? parsed.intro.trim() : fallback.intro,
    grounded: fallback.grounded,
    mode: fallback.mode,
    standard: fallback.standard,
    standardTierLabel: fallback.standardTierLabel,
    engine,
    engineLabel,
    modelUsed,
    mediaNote: noteParts.length > 0 ? noteParts.join(' · ') : fallback.mediaNote,
    sections:
      fallback.mode === 'explain' &&
      Array.isArray(parsed.sections) &&
      parsed.sections.length > 0 &&
      parsed.sections.every((s) => s && typeof s.heading === 'string' && typeof s.body === 'string')
        ? parsed.sections
        : fallback.sections,
    steps: fallback.mode === 'steps' && isValidSteps(parsed.steps) ? parsed.steps : fallback.steps,
    diagram: fallback.mode === 'diagram' && isValidDiagram(parsed.diagram) ? parsed.diagram : fallback.diagram,
    flashcards:
      fallback.mode === 'flashcards' && isValidFlashcards(parsed.flashcards)
        ? parsed.flashcards
        : fallback.flashcards,
    quiz: fallback.mode === 'quiz' && isValidQuiz(parsed.quiz) ? parsed.quiz : fallback.quiz,
    formulas:
      Array.isArray(parsed.formulas) && parsed.formulas.every((f) => typeof f === 'string')
        ? parsed.formulas.slice(0, 5)
        : fallback.formulas,
    keyTakeaways:
      fallback.mode === 'explain' && Array.isArray(parsed.keyTakeaways) && parsed.keyTakeaways.length > 0
        ? parsed.keyTakeaways.filter((k): k is string => typeof k === 'string').slice(0, 4)
        : fallback.keyTakeaways,
    followUps:
      Array.isArray(parsed.followUps) && parsed.followUps.length > 0
        ? parsed.followUps.filter((f): f is string => typeof f === 'string').slice(0, 2)
        : fallback.followUps,
    spokenSummary: typeof parsed.spokenSummary === 'string' && parsed.spokenSummary ? parsed.spokenSummary : fallback.spokenSummary,
  };
}

async function callGemini(
  target: CandidateTarget,
  systemPrompt: string,
  contextPrompt: string,
  attachments: MessageAttachment[]
): Promise<Partial<TutorAnswer> | null> {
  const parts: Array<Record<string, unknown>> = [{ text: contextPrompt }];
  for (const att of attachments.slice(0, 3)) {
    const loaded = await loadMediaBinary(att.url, att.mimeType, att.inlineDataUrl, 12 * 1024 * 1024);
    if (loaded && loaded.mimeType !== 'image/svg+xml') {
      parts.push({ inline_data: { mime_type: loaded.mimeType, data: loaded.data } });
    } else if (att.kind === 'video' && att.keyframes?.length) {
      for (const kf of att.keyframes.slice(0, 3)) {
        const frame = await loadMediaBinary(kf, 'image/jpeg', undefined, 2 * 1024 * 1024);
        if (frame) parts.push({ inline_data: { mime_type: frame.mimeType, data: frame.data } });
      }
    }
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(target.apiModel)}:generateContent?key=${encodeURIComponent(target.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(24_000),
    }
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
  return raw ? parseJsonSafe(raw) : null;
}

async function callOpenAICompat(
  target: CandidateTarget,
  endpoint: string,
  systemPrompt: string,
  contextPrompt: string,
  frames: BinaryMedia[],
  extraHeaders?: Record<string, string>,
  useJsonFormat = true
): Promise<Partial<TutorAnswer> | null> {
  const userContent: Array<Record<string, unknown>> = [{ type: 'text', text: contextPrompt }];
  for (const frame of frames) {
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${frame.mimeType};base64,${frame.data}` },
    });
  }
  const body: Record<string, unknown> = {
    model: target.apiModel,
    temperature: 0.2,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
  if (useJsonFormat) body.response_format = { type: 'json_object' };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${target.apiKey}`,
      ...(extraHeaders ?? {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(24_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = json.choices?.[0]?.message?.content;
  return raw ? parseJsonSafe(raw) : null;
}

async function callAnthropic(
  target: CandidateTarget,
  systemPrompt: string,
  contextPrompt: string,
  frames: BinaryMedia[]
): Promise<Partial<TutorAnswer> | null> {
  const content: Array<Record<string, unknown>> = [
    ...frames.map((f) => ({
      type: 'image',
      source: { type: 'base64', media_type: f.mimeType, data: f.data },
    })),
    { type: 'text', text: contextPrompt },
  ];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': target.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: target.apiModel,
      max_tokens: 2400,
      temperature: 0.2,
      system: systemPrompt,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(24_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
  const raw = json.content?.find((b) => b.type === 'text')?.text;
  return raw ? parseJsonSafe(raw) : null;
}

async function callOllama(
  target: CandidateTarget,
  systemPrompt: string,
  contextPrompt: string,
  frames: BinaryMedia[]
): Promise<Partial<TutorAnswer> | null> {
  const baseUrl = target.baseUrl || getOllamaBaseUrl();
  if (!baseUrl) return null;
  const isVisionModel = /vision|llava|bakllava|moondream|qwen2\.?5-?vl|minicpm-v|gemma3/i.test(
    target.apiModel
  );
  const userMessage: Record<string, unknown> = {
    role: 'user',
    content: contextPrompt,
  };
  if (isVisionModel && frames.length > 0) {
    userMessage.images = frames.slice(0, 2).map((f) => f.data);
  }
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: target.apiModel,
      stream: false,
      format: 'json',
      options: { temperature: 0.2 },
      messages: [
        { role: 'system', content: systemPrompt },
        userMessage,
      ],
    }),
    signal: AbortSignal.timeout(45_000),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { message?: { content?: string } };
  const raw = json.message?.content;
  return raw ? parseJsonSafe(raw) : null;
}

export interface OllamaStatus {
  configured: boolean;
  live: boolean;
  baseUrl?: string;
  chatModel: string;
  embedModel: string;
  installedModels: string[];
  chatModelInstalled: boolean;
  embedModelInstalled: boolean;
  latencyMs?: number;
  error?: string;
}

export async function probeOllama(
  customBaseUrl?: string,
  customChatModel?: string
): Promise<OllamaStatus> {
  const baseUrl = (customBaseUrl?.trim() || getOllamaBaseUrl() || '').replace(/\/+$/, '');
  const chatModel = customChatModel?.trim() || getOllamaChatModel();
  const embedModel = getOllamaEmbedModel();
  if (!baseUrl) {
    return {
      configured: false,
      live: false,
      chatModel,
      embedModel,
      installedModels: [],
      chatModelInstalled: false,
      embedModelInstalled: false,
    };
  }
  const started = performance.now();
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });
    const latencyMs = Math.round((performance.now() - started) * 10) / 10;
    if (!res.ok) {
      return {
        configured: true,
        live: false,
        baseUrl,
        chatModel,
        embedModel,
        installedModels: [],
        chatModelInstalled: false,
        embedModelInstalled: false,
        latencyMs,
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as { models?: Array<{ name?: string }> };
    const installedModels = (json.models ?? [])
      .map((m) => m.name?.trim() || '')
      .filter(Boolean);
    const matchesModel = (want: string) =>
      installedModels.some(
        (m) => m === want || m === `${want}:latest` || m.startsWith(`${want.split(':')[0]}:`)
      );
    return {
      configured: true,
      live: true,
      baseUrl,
      chatModel,
      embedModel,
      installedModels,
      chatModelInstalled: matchesModel(chatModel),
      embedModelInstalled: matchesModel(embedModel),
      latencyMs,
    };
  } catch (err) {
    const cause =
      err && typeof err === 'object' && 'cause' in err
        ? (err as { cause?: { code?: string } }).cause?.code
        : undefined;
    return {
      configured: true,
      live: false,
      baseUrl,
      chatModel,
      embedModel,
      installedModels: [],
      chatModelInstalled: false,
      embedModelInstalled: false,
      latencyMs: Math.round((performance.now() - started) * 10) / 10,
      error: cause || (err instanceof Error ? err.message : 'Unreachable'),
    };
  }
}

export async function generateTutorAnswer(input: {
  question: string;
  mode: AnswerMode;
  standard: number;
  retrieval: RetrievalResult;
  chapters: TextbookChapter[];
  attachments?: MessageAttachment[];
  modelSelection?: ModelSelectionId;
  keys?: ResolvedApiKeys;
  enrichmentNotes?: string[];
}): Promise<TutorAnswer> {
  const attachments = input.attachments ?? [];
  const enrichmentNotes = input.enrichmentNotes ?? [];
  const keys = input.keys ?? {};
  const mode = normalizeAnswerMode(input.mode);
  const fallback = synthesizeLocalAnswer({ ...input, mode });

  // Strict grounding: never call a cloud LLM to invent answers when no textbook passage matched
  if (!fallback.grounded) {
    return fallback;
  }

  const { candidates, missingRequestedLabel } = buildProviderCandidates(input.modelSelection, keys);

  if (candidates.length === 0) {
    return fallback;
  }

  const systemPrompt = buildSystemPrompt(input.standard, mode);
  const contextPrompt = buildContextPrompt(input.question, input.retrieval, attachments);
  const frames = await collectVisualFrames(attachments);
  const failedLabels: string[] = [];

  for (const target of candidates) {
    try {
      let parsed: Partial<TutorAnswer> | null = null;
      if (target.provider === 'gemini') {
        parsed = await callGemini(target, systemPrompt, contextPrompt, attachments);
      } else if (target.provider === 'groq') {
        parsed = await callOpenAICompat(
          target,
          'https://api.groq.com/openai/v1/chat/completions',
          systemPrompt,
          contextPrompt,
          [],
          undefined,
          true
        );
      } else if (target.provider === 'openai') {
        parsed = await callOpenAICompat(
          target,
          'https://api.openai.com/v1/chat/completions',
          systemPrompt,
          contextPrompt,
          frames
        );
      } else if (target.provider === 'anthropic') {
        parsed = await callAnthropic(target, systemPrompt, contextPrompt, frames);
      } else if (target.provider === 'openrouter') {
        parsed = await callOpenAICompat(
          target,
          'https://openrouter.ai/api/v1/chat/completions',
          systemPrompt,
          contextPrompt,
          frames,
          { 'HTTP-Referer': 'https://bookspark.vercel.app', 'X-Title': 'Bookspark AI Tutor' },
          false
        );
      } else if (target.provider === 'ollama') {
        parsed = await callOllama(target, systemPrompt, contextPrompt, frames);
      }

      if (parsed) {
        const notes = [...enrichmentNotes];
        if (missingRequestedLabel) {
          notes.unshift(`${missingRequestedLabel} had no key; used ${target.label} instead.`);
        } else if (failedLabels.length > 0) {
          notes.unshift(`${failedLabels.join(', ')} unavailable; used ${target.label}.`);
        }
        return mergeWithFallback(parsed, fallback, target.provider, target.label, target.apiModel, notes);
      }
      failedLabels.push(target.label);
    } catch {
      failedLabels.push(target.label);
    }
  }

  const onlyOllamaFailedInAuto =
    (!input.modelSelection || input.modelSelection === 'auto') &&
    candidates.length > 0 &&
    candidates.every((c) => c.provider === 'ollama');

  if (onlyOllamaFailedInAuto) {
    return fallback;
  }

  return {
    ...fallback,
    mediaNote: [
      `Could not reach ${failedLabels.join(', ')} (check connection or settings). Answered directly from your textbooks instead.`,
      fallback.mediaNote,
    ]
      .filter(Boolean)
      .join(' '),
  };
}

export async function testProviderConnection(
  provider: CloudProviderKey,
  apiKey: string,
  openrouterModel = 'google/gemini-2.0-flash-001'
): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) return { ok: false, message: 'No API key provided.' };

  try {
    if (provider === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { ok: true, message: 'Connected to Groq (Llama 3.3 70B & Llama 3.1 8B ready).' };
      return { ok: false, message: `Groq rejected the key (HTTP ${res.status}).` };
    }
    if (provider === 'gemini') {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash?key=${encodeURIComponent(key)}`,
        { signal: AbortSignal.timeout(10_000) }
      );
      if (res.ok) return { ok: true, message: 'Connected to Google Gemini (gemini-2.5-flash).' };
      return { ok: false, message: `Gemini rejected the key (HTTP ${res.status}).` };
    }
    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/models/gpt-4o-mini', {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { ok: true, message: 'Connected to OpenAI (gpt-4o-mini & Whisper ready).' };
      return { ok: false, message: `OpenAI rejected the key (HTTP ${res.status}).` };
    }
    if (provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { ok: true, message: 'Connected to Anthropic Claude.' };
      return { ok: false, message: `Anthropic rejected the key (HTTP ${res.status}).` };
    }
    const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true, message: `Connected to OpenRouter (${openrouterModel}).` };
    return { ok: false, message: `OpenRouter rejected the key (HTTP ${res.status}).` };
  } catch {
    return {
      ok: false,
      message:
        'Could not reach provider host from this server. (In sandboxed previews, external AI APIs are blocked until deployed to Vercel or run locally.)',
    };
  }
}
