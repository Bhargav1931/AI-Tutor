import crypto from 'node:crypto';
import type {
  BoardLayout,
  BoardStep,
  ConceptBoard,
  ModelSelectionId,
  SubjectSlug,
  TextbookChapter,
  TextbookChunk,
} from '@/types';
import { formatStandard } from '@/lib/standards';
import { getOllamaBaseUrl, getOllamaChatModel } from '@/lib/env';
import { getSubjectMeta } from '@/lib/subjects';
import {
  findMatchingNcertChapter,
  getBookChapters,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import type { RetrievalResult } from '@/lib/rag/retriever';
import type { ResolvedApiKeys } from '@/lib/api-keys';
import {
  adaptEdgesForLayout,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  compileBoardLayout,
  type ConceptEdgeInput,
  type ConceptNodeInput,
} from './layout';

export interface GenerateBoardParams {
  topic: string;
  standard: number;
  subjectSlug: SubjectSlug | 'all';
  layoutHint?: BoardLayout | 'auto';
  retrieval: RetrievalResult;
  chapters: TextbookChapter[];
  keys?: ResolvedApiKeys;
  preferredModel?: ModelSelectionId;
}

function cleanText(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/\*\*/g, '').trim();
}

function clip(s: string, max: number): string {
  const c = cleanText(s);
  return c.length <= max ? c : `${c.slice(0, max - 1).trimEnd()}…`;
}

function firstSentence(text: string): string {
  const stripped = text
    .replace(/\bKey points:.*$/s, '')
    .replace(/\bWorked example\s*—.*$/s, '')
    .replace(/\s+/g, ' ')
    .trim();
  const match = stripped.match(/[^.!?]+[.!?]/);
  return (match ? match[0] : stripped).trim();
}

function mapDiagramLayout(raw?: string): BoardLayout {
  if (raw === 'flow') return 'flow';
  if (raw === 'cycle') return 'cycle';
  if (raw === 'hierarchy') return 'breakdown';
  return 'big-picture';
}

function inferLayoutFromChunk(primary: TextbookChunk): BoardLayout {
  if (primary.diagram?.layout) return mapDiagramLayout(primary.diagram.layout);
  // Without an authored diagram, always use a neutral hub-and-spoke map
  // so we never invent sequential "flow" or repeating "cycle" arrows.
  return 'big-picture';
}

function buildGroundedLocalBoard(params: GenerateBoardParams): ConceptBoard {
  const { topic, standard, retrieval, chapters, layoutHint } = params;
  const top = retrieval.ranked[0];
  const primary = top.chunk;
  const secondary = retrieval.ranked[1]?.chunk;
  const chapter = chapters.find((c) => c.id === primary.chapterId);
  const subjectMeta = getSubjectMeta(primary.subjectSlug);
  const inferredLayout = inferLayoutFromChunk(primary);
  const layout: BoardLayout =
    layoutHint && layoutHint !== 'auto' ? layoutHint : inferredLayout;

  // Collect key terms & key points across top chunks
  const keyTerms: Array<{ term: string; def: string }> = [];
  const seen = new Set<string>();
  for (const r of retrieval.ranked.slice(0, 3)) {
    for (const kt of r.chunk.keyTerms) {
      const k = kt.term.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        keyTerms.push({ term: kt.term, def: kt.definition });
      }
    }
  }

  const keyPoints: string[] = [];
  if (chapter) {
    for (const sec of chapter.sections) {
      for (const kp of sec.keyPoints) {
        if (kp.trim()) keyPoints.push(kp.trim());
      }
    }
  }

  const nodes: ConceptNodeInput[] = [];
  const edges: ConceptEdgeInput[] = [];

  if (primary.diagram && primary.diagram.nodes.length >= 2) {
    primary.diagram.nodes.slice(0, 6).forEach((dn) => {
      nodes.push({
        id: dn.id,
        label: clip(dn.label, 30),
        sublabel: dn.sublabel ? clip(dn.sublabel, 48) : undefined,
        detail: dn.sublabel
          ? `${dn.label} — ${dn.sublabel} (${primary.chapterTitle}, p. ${primary.page})`
          : `${dn.label} (${primary.chapterTitle}, p. ${primary.page}).`,
        role: dn.role ?? 'primary',
        citationIndex: 1,
      });
    });
    primary.diagram.edges.forEach((de) => {
      edges.push({
        from: de.from,
        to: de.to,
        label: de.label ? clip(de.label, 18) : undefined,
      });
    });
  } else {
    // Build strictly verified nodes from key terms, chapter sections, or key points
    const items: Array<{ label: string; sub: string; detail: string }> =
      keyTerms.length >= 2
        ? keyTerms.slice(0, 5).map((kt) => ({
            label: clip(kt.term, 26),
            sub: clip(kt.def, 48),
            detail: `${kt.term}: ${kt.def}`,
          }))
        : (chapter?.sections.length ?? 0) >= 2
          ? chapter!.sections.slice(0, 5).map((sec) => ({
              label: clip(sec.heading, 26),
              sub: clip(firstSentence(sec.content), 48),
              detail: firstSentence(sec.content),
            }))
          : keyPoints.slice(0, 4).map((kp, i) => {
              const [head, ...rest] = kp.split(/[:—–-]/);
              const body = rest.join(':').trim() || kp;
              return {
                label: head && head.trim().length <= 28 ? clip(head, 26) : `Point ${i + 1}`,
                sub: clip(body, 48),
                detail: kp,
              };
            });

    const coreTitle = clip(primary.sectionHeading || primary.chapterTitle, 28);

    nodes.push({
      id: 'core',
      label: coreTitle,
      sublabel: `Class ${primary.standard} · p. ${primary.page}`,
      detail: `${primary.chapterTitle} — ${chapter?.summary || firstSentence(primary.text)}`,
      role: 'core',
      citationIndex: 1,
    });
    items.slice(0, 5).forEach((it, i) => {
      nodes.push({
        id: `s${i}`,
        label: it.label,
        sublabel: it.sub,
        detail: it.detail,
        role: i === 0 ? 'input' : i === 1 ? 'outcome' : i % 2 === 0 ? 'primary' : 'secondary',
        citationIndex: 1,
      });
      edges.push({ from: 'core', to: `s${i}` });
    });
  }

  const title = clip(
    primary.sectionHeading.length <= 42 &&
      primary.sectionHeading.toLowerCase().includes(topic.trim().toLowerCase().slice(0, 5))
      ? primary.sectionHeading
      : primary.chapterTitle,
    46
  );

  const oneLinerRaw = chapter?.summary || firstSentence(primary.text);
  const oneLiner = clip(oneLinerRaw, 108);
  const formula = primary.formulas[0] || secondary?.formulas[0];
  // Only include an analogy when the textbook actually provides one
  const roughAnalogy = primary.analogyHint ? clip(primary.analogyHint, 155) : undefined;
  const commonMistake = primary.myth || secondary?.myth;
  const hasRightRail = Boolean(roughAnalogy || commonMistake);
  const bottomLine = clip(
    keyPoints[0] || firstSentence(primary.text),
    formula ? 120 : 190
  );

  const step2Names = nodes
    .filter((nd) => nd.role !== 'core')
    .slice(0, 2)
    .map((nd) => nd.label)
    .join(' and ');
  const step3Names = nodes
    .filter((nd) => nd.role !== 'core')
    .slice(2, 5)
    .map((nd) => nd.label)
    .join(', ');
  const workedExampleText = primary.workedExample
    ? ` Worked example: ${clip(primary.workedExample.problem, 110)} Answer: ${clip(primary.workedExample.answer, 80)}`
    : '';
  const finalEdges = adaptEdgesForLayout(nodes, edges, layout, inferredLayout);

  const layoutPhrase =
    layout === 'flow'
      ? 'step-by-step flow'
      : layout === 'cycle'
        ? 'repeating cycle'
        : layout === 'breakdown'
          ? 'concept breakdown'
          : 'concept map';

  const steps: BoardStep[] = [
    {
      step: 1,
      title: '1. The Big Idea',
      shortTitle: 'Big Idea',
      narration: `Start here with ${title}. ${oneLiner} Follow the ${layoutPhrase} to see how each part connects.`,
      takeaway: oneLiner,
    },
    {
      step: 2,
      title: '2. Core Building Blocks',
      shortTitle: 'Key Parts',
      narration: step2Names
        ? `Notice the highlighted blocks: ${step2Names}. Hover any box to trace its arrows, or click it to read the full textbook definition.`
        : `These are the main building blocks of ${title} from your textbook.`,
      takeaway: clip(keyPoints[0] || firstSentence(primary.text), 110),
    },
    {
      step: 3,
      title: hasRightRail ? '3. How It Connects' : '3. Connections & Takeaway',
      shortTitle: hasRightRail ? 'Connections' : 'Takeaway',
      narration:
        `${step3Names ? `Now trace how ${step3Names} fit into the picture.` : ''}${
          formula ? ` Key formula to remember: ${formula}.` : ''
        }${workedExampleText}${!hasRightRail ? ` Key takeaway: ${bottomLine}` : ''}`.trim() ||
        bottomLine,
      takeaway: formula ? formula : clip(keyPoints[1] || bottomLine, 110),
    },
  ];

  if (hasRightRail) {
    steps.push({
      step: 4,
      title: '4. Intuition & Watch-Outs',
      shortTitle: 'Intuition',
      narration: [
        roughAnalogy ? `Think of it like this: ${roughAnalogy}` : '',
        commonMistake ? `Watch out for a common mistake — ${commonMistake.truth}` : '',
      ]
        .filter(Boolean)
        .join(' '),
      takeaway: bottomLine,
    });
  }

  const elements = compileBoardLayout({
    title,
    oneLiner,
    badgeText: `${formatStandard(standard)} · ${subjectMeta.shortName}`,
    layout,
    nodes,
    edges: finalEdges,
    roughAnalogy,
    formula,
    commonMistake,
    bottomLine,
    coreCitationIndex: 1,
  });

  const followUps: string[] = [];
  const sameStdOther = chapters.find(
    (c) => c.standard === standard && c.id !== primary.chapterId
  );
  if (sameStdOther) followUps.push(sameStdOther.title);

  return {
    id: `brd_${crypto.randomUUID()}`,
    topic: topic.trim(),
    title,
    oneLiner,
    standard,
    standardTierLabel: formatStandard(standard),
    subjectSlug: primary.subjectSlug,
    subjectName: subjectMeta.name,
    layout,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    steps,
    elements,
    roughAnalogy,
    formula,
    commonMistake,
    bottomLine,
    citations: retrieval.citations.slice(0, 4),
    grounded: true,
    engineLabel: 'Textbook',
    followUps: followUps.slice(0, 2),
    createdAt: new Date().toISOString(),
  };
}

function buildNcertSyllabusBoard(
  params: GenerateBoardParams,
  ch: NcertChapterEntry
): ConceptBoard {
  const { layoutHint } = params;
  const bookChapters = getBookChapters(ch.bookCode);
  const idx = bookChapters.findIndex((c) => c.id === ch.id);
  const prevCh = idx > 0 ? bookChapters[idx - 1] : null;
  const nextCh = idx >= 0 && idx < bookChapters.length - 1 ? bookChapters[idx + 1] : null;
  const subjectMeta = getSubjectMeta(ch.subjectSlug);
  const inferredLayout: BoardLayout = 'flow';
  const layout: BoardLayout =
    layoutHint && layoutHint !== 'auto' ? layoutHint : inferredLayout;

  const title = clip(ch.title, 46);
  const oneLiner = clip(
    `Official NCERT ${formatStandard(ch.standard)} ${ch.bookTitle} · ${ch.labelKind} ${ch.chapterNumber} of ${bookChapters.length}${ch.unit ? ` (${ch.unit})` : ''}.`,
    112
  );

  const nodes: ConceptNodeInput[] = [];
  const rawEdges: ConceptEdgeInput[] = [];

  if (prevCh && prevCh.isTitled) {
    nodes.push({
      id: 'prev',
      label: clip(prevCh.title, 26),
      sublabel: `Before: ${prevCh.labelKind} ${prevCh.chapterNumber}`,
      detail: `Review ${prevCh.labelKind} ${prevCh.chapterNumber} (“${prevCh.title}”) first — it sets up the context in ${ch.bookTitle}.`,
      role: 'input',
    });
  } else {
    nodes.push({
      id: 'book',
      label: clip(ch.bookTitle, 26),
      sublabel: `NCERT ${ch.edition} · Cl. ${ch.standard}`,
      detail: `Part of the official NCERT ${formatStandard(ch.standard)} ${ch.ncertSubject} textbook (${ch.bookCode}).`,
      role: 'input',
    });
  }

  nodes.push({
    id: 'core',
    label: clip(ch.title, 28),
    sublabel: `${ch.labelKind} ${ch.chapterNumber} · ${ch.ncertSubject}`,
    detail: `Official chapter from ${ch.bookTitle} (NCERT ${formatStandard(ch.standard)}). Click “Import Official PDF” above to fetch ${ch.bookCode}${String(ch.fileIndex).padStart(2, '0')}.pdf and unlock exact page-cited concepts, formulas, and definitions.`,
    role: 'core',
  });

  if (ch.unit) {
    nodes.push({
      id: 'unit',
      label: clip(ch.unit.replace(/^(Unit|Theme)\s+[A-Z0-9]+\s*·\s*/i, ''), 26),
      sublabel: clip(ch.unit.split('·')[0]?.trim() || 'Syllabus Theme', 40),
      detail: `This chapter belongs to ${ch.unit} in ${ch.bookTitle}.`,
      role: 'primary',
    });
  } else {
    nodes.push({
      id: 'read-pdf',
      label: 'Read Official PDF',
      sublabel: `${ch.bookCode}${String(ch.fileIndex).padStart(2, '0')}.pdf on ncert.nic.in`,
      detail: `Open or import the official NCERT PDF directly from ${ch.pdfUrl}. Once imported, re-sketch this board for full definitions and worked examples.`,
      role: 'primary',
    });
  }

  nodes.push({
    id: 'practice',
    label: 'Import & Study',
    sublabel: 'Unlock formulas, terms & quiz',
    detail: `Use “Import Official PDF” above to index this chapter into your personal library — then ask AI Tutor, flip flashcards, and regenerate this concept board with exact textbook citations.`,
    role: 'secondary',
  });

  if (nextCh && nextCh.isTitled) {
    nodes.push({
      id: 'next',
      label: clip(nextCh.title, 26),
      sublabel: `Up next: ${nextCh.labelKind} ${nextCh.chapterNumber}`,
      detail: `After mastering ${ch.title}, continue to ${nextCh.labelKind} ${nextCh.chapterNumber}: “${nextCh.title}”.`,
      role: 'outcome',
    });
  }

  for (let i = 0; i < nodes.length - 1; i++) {
    rawEdges.push({
      from: nodes[i].id,
      to: nodes[i + 1].id,
      label: i === 0 ? 'leads into' : i === nodes.length - 2 ? 'next' : 'then',
    });
  }
  const finalEdges = adaptEdgesForLayout(nodes, rawEdges, layout, inferredLayout);

  const bottomLine = `Syllabus roadmap only — click “Import Official PDF” above to load ${ch.labelKind} ${ch.chapterNumber} from ncert.nic.in for full textbook citations.`;

  const steps: BoardStep[] = [
    {
      step: 1,
      title: '1. Chapter Position',
      shortTitle: 'Position',
      narration: `${ch.title} is ${ch.labelKind} ${ch.chapterNumber} of ${ch.bookTitle} for ${formatStandard(ch.standard)}.`,
      takeaway: oneLiner,
    },
    {
      step: 2,
      title: '2. Prerequisite & Focus',
      shortTitle: 'Context',
      narration: prevCh?.isTitled
        ? `It follows “${prevCh.title}”. Start by connecting ideas from that chapter before diving in.`
        : `This opens the textbook journey in ${ch.bookTitle}.`,
      takeaway: ch.unit ? `Theme: ${ch.unit}` : `Textbook: ${ch.bookTitle}`,
    },
    {
      step: 3,
      title: '3. Full PDF & Next Step',
      shortTitle: 'Next Step',
      narration: nextCh?.isTitled
        ? `Import the official NCERT PDF in one click to fill this board with exact definitions and citations, then move on to “${nextCh.title}”.`
        : `Import the official NCERT PDF in one click to fill this board with exact definitions, formulas, and page citations.`,
      takeaway: clip(bottomLine, 120),
    },
  ];

  const followUps: string[] = [];
  if (nextCh?.isTitled) followUps.push(nextCh.title);
  if (prevCh?.isTitled) followUps.push(prevCh.title);

  return {
    id: `brd_${crypto.randomUUID()}`,
    topic: params.topic.trim(),
    title,
    oneLiner,
    standard: ch.standard,
    standardTierLabel: formatStandard(ch.standard),
    subjectSlug: ch.subjectSlug,
    subjectName: subjectMeta.name,
    layout,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    steps,
    elements: compileBoardLayout({
      title,
      oneLiner,
      badgeText: `${formatStandard(ch.standard)} · ${subjectMeta.shortName}`,
      layout,
      nodes,
      edges: finalEdges,
      bottomLine,
    }),
    bottomLine,
    citations: [],
    grounded: true,
    isSyllabusMap: true,
    ncertSource: {
      bookCode: ch.bookCode,
      bookTitle: ch.bookTitle,
      chapterNumber: ch.chapterNumber,
      pdfUrl: ch.pdfUrl,
      portalUrl: ch.portalUrl,
    },
    engineLabel: 'NCERT Syllabus',
    followUps: followUps.slice(0, 2),
    createdAt: new Date().toISOString(),
  };
}

function buildNotInTextbookBoard(params: GenerateBoardParams): ConceptBoard {
  const { topic, standard, chapters } = params;
  const suggestions = chapters.filter((c) => c.standard === standard).slice(0, 4);

  return {
    id: `brd_${crypto.randomUUID()}`,
    topic: topic.trim(),
    title: clip(topic.trim(), 46),
    oneLiner: `Not found in your loaded textbooks yet.`,
    standard,
    standardTierLabel: formatStandard(standard),
    subjectSlug: params.subjectSlug,
    subjectName: params.subjectSlug === 'all' ? 'General' : getSubjectMeta(params.subjectSlug).name,
    layout: 'big-picture',
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    steps: [],
    elements: [],
    bottomLine: '',
    citations: [],
    grounded: false,
    engineLabel: 'Not found',
    followUps: suggestions.map((s) => s.title),
    createdAt: new Date().toISOString(),
  };
}

interface LlmBoardPayload {
  title?: string;
  oneLiner?: string;
  layout?: BoardLayout;
  nodes?: Array<{
    id?: string;
    label?: string;
    sublabel?: string;
    detail?: string;
    role?: ConceptNodeInput['role'];
  }>;
  edges?: Array<{ from?: string; to?: string; label?: string }>;
  roughAnalogy?: string;
  formula?: string;
  commonMistake?: { myth?: string; truth?: string };
  bottomLine?: string;
  steps?: Array<{ title?: string; shortTitle?: string; narration?: string; takeaway?: string }>;
  followUps?: string[];
}

function parseJsonObject(raw: string): LlmBoardPayload | null {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned) as LlmBoardPayload;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as LlmBoardPayload;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function tryCloudBoardEnrichment(
  params: GenerateBoardParams,
  fallback: ConceptBoard
): Promise<ConceptBoard> {
  const { keys, preferredModel, topic, standard, retrieval, layoutHint } = params;
  if (preferredModel === 'local-rag') return fallback;

  const ollamaUrl = keys?.ollamaBaseUrl || getOllamaBaseUrl();
  const ollamaModel =
    preferredModel === 'ollama-llama3.2'
      ? 'llama3.2:3b'
      : preferredModel === 'ollama-qwen2.5'
        ? 'qwen2.5:3b'
        : keys?.ollamaChatModel || getOllamaChatModel();
  const hasGemini = Boolean(keys?.gemini);
  const hasOpenAI = Boolean(keys?.openai);
  const hasAnthropic = Boolean(keys?.anthropic);
  const hasGroq = Boolean(keys?.groq);
  const hasOpenRouter = Boolean(keys?.openrouter);
  const hasOllama = Boolean(ollamaUrl);
  if (!hasGemini && !hasOpenAI && !hasAnthropic && !hasOpenRouter && !hasOllama) return fallback;

  const passages = retrieval.ranked
    .slice(0, 3)
    .map(
      (r, i) =>
        `[${i + 1}] ${r.chunk.chapterTitle} (Class ${r.chunk.standard}, p.${r.chunk.page}): ${r.chunk.text.slice(0, 650)}`
    )
    .join('\n\n');

  const systemPrompt = `You are a school teacher creating a concise concept board for a Class ${standard} student using ONLY the provided textbook excerpts.
Return ONLY valid JSON matching:
{
  "title": "short title (<= 44 chars)",
  "oneLiner": "plain 1-sentence summary (<= 105 chars)",
  "layout": "big-picture" | "flow" | "cycle" | "breakdown",
  "nodes": [3 to 6 items: {"id":"n1","label":"<= 26 chars","sublabel":"<= 46 chars","detail":"1-2 sentences from the text","role":"core"|"input"|"primary"|"outcome"|"secondary"}],
  "edges": [{"from":"n1","to":"n2","label":"optional 1-2 word verb"}],
  "roughAnalogy": "only if present in the excerpt, else null",
  "formula": "only if present in the excerpt, else null",
  "commonMistake": {"myth":"short misconception","truth":"short correction"} or null,
  "bottomLine": "one concise takeaway (<= 150 chars)",
  "steps": [3 or 4 progressive beats: {"title":"...","shortTitle":"<=14 chars","narration":"1-2 factual sentences","takeaway":"1 short line"}]
}
STRICT GROUNDING: Never invent facts, formulas, analogies, or sequential steps not explicitly in the textbook excerpts. Use "big-picture" unless the excerpt clearly describes a sequence or cycle.`;

  const userPrompt = `Concept: "${topic}"
Student level: ${formatStandard(standard)}
Textbook excerpts (use ONLY these facts):
${passages}`;

  const candidates: Array<{ label: string; run: () => Promise<string | null> }> = [];
  if (hasGemini) {
    candidates.push({
      label: 'Gemini 2.5 Flash · AI Board',
      run: async () => {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keys!.gemini!)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
            }),
            signal: AbortSignal.timeout(12_000),
          }
        );
        if (!res.ok) return null;
        const j = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        return j.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      },
    });
  }
  if (hasOpenAI) {
    candidates.push({
      label: 'OpenAI GPT-4o mini · AI Board',
      run: async () => {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${keys!.openai!}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return j.choices?.[0]?.message?.content ?? null;
      },
    });
  }
  if (hasAnthropic) {
    candidates.push({
      label: 'Claude Sonnet · AI Board',
      run: async () => {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': keys!.anthropic!,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 1400,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: AbortSignal.timeout(14_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { content?: Array<{ text?: string }> };
        return j.content?.[0]?.text ?? null;
      },
    });
  }
  if (hasOpenRouter) {
    candidates.push({
      label: 'OpenRouter · AI Board',
      run: async () => {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${keys!.openrouter!}`,
            'HTTP-Referer': 'https://bookspark.vercel.app',
            'X-Title': 'Bookspark AI Tutor',
          },
          body: JSON.stringify({
            model: keys!.openrouterModel || 'google/gemini-2.0-flash-001',
            temperature: 0.2,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(14_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return j.choices?.[0]?.message?.content ?? null;
      },
    });
  }
  if (hasGroq) {
    const groqModel =
      preferredModel === 'groq-llama-3.1-8b' ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile';
    candidates.push({
      label: `Groq (${groqModel}) · AI Board`,
      run: async () => {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${keys!.groq!}`,
          },
          body: JSON.stringify({
            model: groqModel,
            temperature: 0.35,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(18_000),
        });
        if (!res.ok) return null;
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return json.choices?.[0]?.message?.content ?? null;
      },
    });
  }

  if (hasOllama && ollamaUrl) {
    const ollamaCandidate = {
      label: `Ollama (${ollamaModel}) · AI Board`,
      run: async () => {
        const res = await fetch(`${ollamaUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            format: 'json',
            options: { temperature: 0.2 },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(35_000),
          cache: 'no-store',
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { message?: { content?: string } };
        return j.message?.content ?? null;
      },
    };
    if (preferredModel?.startsWith('ollama-')) {
      candidates.unshift(ollamaCandidate);
    } else {
      candidates.push(ollamaCandidate);
    }
  }

  for (const cand of candidates) {
    try {
      const raw = await cand.run();
      if (!raw) continue;
      const parsed = parseJsonObject(raw);
      if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length < 3) continue;

      const validRoles = new Set(['core', 'input', 'primary', 'outcome', 'secondary']);
      const nodes: ConceptNodeInput[] = parsed.nodes.slice(0, 6).map((nd, i) => ({
        id: nd.id?.trim() || `n${i + 1}`,
        label: clip(nd.label || `Idea ${i + 1}`, 28),
        sublabel: nd.sublabel ? clip(nd.sublabel, 48) : undefined,
        detail: nd.detail ? cleanText(nd.detail) : undefined,
        role: nd.role && validRoles.has(nd.role) ? nd.role : i === 0 ? 'core' : 'primary',
        citationIndex: fallback.citations.length > 0 ? 1 : undefined,
      }));
      const idSet = new Set(nodes.map((n) => n.id));
      const edges: ConceptEdgeInput[] = (parsed.edges ?? [])
        .filter((e) => e.from && e.to && idSet.has(e.from) && idSet.has(e.to))
        .slice(0, 8)
        .map((e) => ({
          from: e.from!,
          to: e.to!,
          label: e.label ? clip(e.label, 18) : undefined,
        }));

      const validLayouts: BoardLayout[] = ['big-picture', 'flow', 'cycle', 'breakdown'];
      const parsedLayout: BoardLayout =
        parsed.layout && validLayouts.includes(parsed.layout) ? parsed.layout : fallback.layout;
      const chosenLayout: BoardLayout =
        layoutHint && layoutHint !== 'auto' ? layoutHint : parsedLayout;
      const finalEdges = adaptEdgesForLayout(nodes, edges, chosenLayout, parsedLayout);

      const title = clip(parsed.title || fallback.title, 46);
      const oneLiner = clip(parsed.oneLiner || fallback.oneLiner, 108);
      const roughAnalogy =
        fallback.roughAnalogy ||
        (parsed.roughAnalogy && parsed.roughAnalogy.trim().length >= 12
          ? clip(parsed.roughAnalogy, 155)
          : undefined);
      const commonMistake =
        fallback.commonMistake ||
        (parsed.commonMistake?.myth && parsed.commonMistake?.truth
          ? {
              myth: clip(parsed.commonMistake.myth, 72),
              truth: clip(parsed.commonMistake.truth, 110),
            }
          : undefined);
      const formula = parsed.formula ? clip(parsed.formula, 72) : fallback.formula;
      const bottomLine = clip(parsed.bottomLine || fallback.bottomLine, formula ? 120 : 190);

      const hasRightRail = Boolean(roughAnalogy || commonMistake);
      const targetStepCount = hasRightRail ? 4 : 3;
      const steps: BoardStep[] =
        Array.isArray(parsed.steps) && parsed.steps.length >= targetStepCount
          ? parsed.steps.slice(0, targetStepCount).map((st, i) => ({
              step: i + 1,
              title: cleanText(st.title || `${i + 1}. Step ${i + 1}`),
              shortTitle: clip(st.shortTitle || `Step ${i + 1}`, 14),
              narration: cleanText(st.narration || oneLiner),
              takeaway: clip(st.takeaway || bottomLine, 120),
            }))
          : fallback.steps;

      return {
        ...fallback,
        title,
        oneLiner,
        layout: chosenLayout,
        roughAnalogy,
        formula,
        commonMistake,
        bottomLine,
        steps,
        elements: compileBoardLayout({
          title,
          oneLiner,
          badgeText: `${formatStandard(standard)} · ${fallback.subjectName}`,
          layout: chosenLayout,
          nodes,
          edges: finalEdges,
          roughAnalogy,
          formula,
          commonMistake,
          bottomLine,
          coreCitationIndex: fallback.citations.length > 0 ? 1 : undefined,
        }),
        engineLabel: cand.label,
        followUps:
          Array.isArray(parsed.followUps) && parsed.followUps.length > 0
            ? parsed.followUps.slice(0, 3).map((f) => clip(String(f), 36))
            : fallback.followUps,
      };
    } catch {
      continue;
    }
  }

  return fallback;
}

export async function generateConceptBoard(params: GenerateBoardParams): Promise<ConceptBoard> {
  const hasGoodMatch =
    params.retrieval.ranked.length > 0 && params.retrieval.confidence !== 'low';
  const ncertMatch = findMatchingNcertChapter(
    params.topic,
    params.standard,
    params.subjectSlug
  );

  if (hasGoodMatch && ncertMatch) {
    // Guard against fuzzy single-word overlap (e.g. picking Ch. 1 "Electric Charges and Fields"
    // accidentally matching Ch. 3 "Current Electricity" when Ch. 1 hasn't been imported yet).
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const topicNorm = norm(params.topic);
    const ncertNorm = norm(ncertMatch.title);
    const topChunk = params.retrieval.ranked[0].chunk;
    const topTitleNorm = norm(topChunk.chapterTitle);
    const isExactNcertPick =
      topicNorm === ncertNorm || (ncertNorm.length >= 8 && topicNorm.includes(ncertNorm));
    const topMatchesChapter =
      topChunk.chapterId === ncertMatch.curatedChapterId ||
      topTitleNorm.includes(ncertNorm) ||
      ncertNorm.includes(topTitleNorm.split(':')[0]?.trim() || '__none__');

    if (isExactNcertPick && !topMatchesChapter && topChunk.source !== 'uploaded') {
      return buildNcertSyllabusBoard(params, ncertMatch);
    }
  }

  if (!hasGoodMatch) {
    // Check official NCERT Class 1–12 chapter index for an honest syllabus roadmap
    // (no fabricated facts or citations — offers 1-click official PDF import).
    if (ncertMatch) {
      return buildNcertSyllabusBoard(params, ncertMatch);
    }
    return buildNotInTextbookBoard(params);
  }
  const local = buildGroundedLocalBoard(params);
  return tryCloudBoardEnrichment(params, local);
}
