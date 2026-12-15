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
import type { RetrievalResult } from '@/lib/rag/retriever';
import type { ResolvedApiKeys } from '@/lib/api-keys';
import {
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
  const { topic, standard, retrieval, chapters } = params;
  const top = retrieval.ranked[0];
  const primary = top.chunk;
  const secondary = retrieval.ranked[1]?.chunk;
  const chapter = chapters.find((c) => c.id === primary.chapterId);
  const subjectMeta = getSubjectMeta(primary.subjectSlug);
  const layout = inferLayoutFromChunk(primary);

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

  const steps: BoardStep[] = [
    {
      step: 1,
      title: '1. Overview',
      shortTitle: 'Overview',
      narration: oneLiner,
      takeaway: oneLiner,
    },
    {
      step: 2,
      title: '2. Key Concepts',
      shortTitle: 'Key Terms',
      narration: step2Names
        ? `Core ideas: ${step2Names}. Select any box to read its textbook definition.`
        : `Key parts of ${title}.`,
      takeaway: clip(keyPoints[0] || firstSentence(primary.text), 110),
    },
    {
      step: 3,
      title: hasRightRail ? '3. Connections' : '3. Full Picture & Takeaway',
      shortTitle: hasRightRail ? 'Connections' : 'Takeaway',
      narration: `${
        step3Names ? `Related elements: ${step3Names}.` : ''
      }${formula ? ` Formula: ${formula}.` : ''}${!hasRightRail ? ` ${bottomLine}` : ''}`.trim() || bottomLine,
      takeaway: formula ? formula : clip(keyPoints[1] || bottomLine, 110),
    },
  ];

  if (hasRightRail) {
    steps.push({
      step: 4,
      title: '4. Notes & Common Mistakes',
      shortTitle: 'Notes',
      narration: [
        roughAnalogy ? roughAnalogy : '',
        commonMistake ? `Watch out: ${commonMistake.truth}` : '',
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
    edges,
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
      const chosenLayout: BoardLayout =
        layoutHint && layoutHint !== 'auto'
          ? layoutHint
          : parsed.layout && validLayouts.includes(parsed.layout)
            ? parsed.layout
            : fallback.layout;

      const title = clip(parsed.title || fallback.title, 46);
      const oneLiner = clip(parsed.oneLiner || fallback.oneLiner, 108);
      const { roughAnalogy, commonMistake } = fallback;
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
          edges,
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
  if (!hasGoodMatch) {
    // Strict grounding: never call a cloud LLM to fabricate a board when no textbook matches
    return buildNotInTextbookBoard(params);
  }
  const local = buildGroundedLocalBoard(params);
  return tryCloudBoardEnrichment(params, local);
}
