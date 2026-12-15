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
import { formatStandard, getTierForStandard } from '@/lib/standards';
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

function inferLayoutFromChunk(primary: TextbookChunk, hint?: BoardLayout | 'auto'): BoardLayout {
  if (hint && hint !== 'auto') return hint;
  if (primary.diagram?.layout) return mapDiagramLayout(primary.diagram.layout);
  if (/cycle|repeats|water cycle|rock cycle|season|orbit|loop|stage/i.test(`${primary.chapterTitle} ${primary.sectionHeading} ${primary.text}`)) {
    return 'cycle';
  }
  if (/step|first|then|next|process|becomes|turns into|input|output|reaction|digest/i.test(primary.text)) {
    return 'flow';
  }
  if (/types of|kinds of|parts of|classif|layers|branches|states of/i.test(`${primary.chapterTitle} ${primary.sectionHeading}`)) {
    return 'breakdown';
  }
  return 'big-picture';
}

function defaultAnalogyForChunk(primary: TextbookChunk, standard: number): string {
  if (primary.analogyHint) return clip(primary.analogyHint, 155);
  const t = primary.chapterTitle;
  if (standard <= 5) {
    return `Think of “${clip(t, 28)}” like a busy little kitchen — each part has one simple job so the whole thing works together!`;
  }
  if (standard <= 8) {
    return `Imagine “${clip(t, 28)}” as a team relay: one piece sets up the next, and every box on the board plays a clear role.`;
  }
  return `Model “${clip(t, 28)}” as a connected system: identify the core driver first, then trace what changes when each link shifts.`;
}

function buildGroundedLocalBoard(params: GenerateBoardParams): ConceptBoard {
  const { topic, standard, retrieval, chapters, layoutHint } = params;
  const tier = getTierForStandard(standard);
  const top = retrieval.ranked[0];
  const primary = top.chunk;
  const secondary = retrieval.ranked[1]?.chunk;
  const chapter = chapters.find((c) => c.id === primary.chapterId);
  const subjectMeta = getSubjectMeta(primary.subjectSlug);
  const layout = inferLayoutFromChunk(primary, layoutHint);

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

  if (primary.diagram && primary.diagram.nodes.length >= 3 && (!layoutHint || layoutHint === 'auto')) {
    primary.diagram.nodes.slice(0, 6).forEach((dn) => {
      nodes.push({
        id: dn.id,
        label: clip(dn.label, 30),
        sublabel: dn.sublabel ? clip(dn.sublabel, 48) : undefined,
        detail: dn.sublabel
          ? `${dn.label} — ${dn.sublabel} (from ${primary.chapterTitle}, p. ${primary.page})`
          : `${dn.label} is a key part of ${primary.chapterTitle} (p. ${primary.page}).`,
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
    // Build crisp nodes from key terms / chapter sections / key points
    const items: Array<{ label: string; sub: string; detail: string }> =
      keyTerms.length >= 3
        ? keyTerms.slice(0, 5).map((kt) => ({
            label: clip(kt.term, 26),
            sub: clip(kt.def, 48),
            detail: `${kt.term}: ${kt.def}`,
          }))
        : (chapter?.sections.length ?? 0) >= 3
          ? chapter!.sections.slice(0, 5).map((sec) => ({
              label: clip(sec.heading, 26),
              sub: clip(firstSentence(sec.content), 48),
              detail: firstSentence(sec.content),
            }))
          : keyPoints.slice(0, 4).map((kp, i) => {
              const [head, ...rest] = kp.split(/[:—–-]/);
              const body = rest.join(':').trim() || kp;
              return {
                label: head && head.trim().length <= 28 ? clip(head, 26) : `Key Idea ${i + 1}`,
                sub: clip(body, 48),
                detail: kp,
              };
            });

    if (items.length < 3) {
      items.push(
        {
          label: 'Core Definition',
          sub: clip(firstSentence(primary.text), 48),
          detail: firstSentence(primary.text),
        },
        {
          label: secondary ? clip(secondary.sectionHeading, 26) : 'Why It Matters',
          sub: clip(secondary ? firstSentence(secondary.text) : chapter?.summary || primary.text, 48),
          detail: secondary ? firstSentence(secondary.text) : chapter?.summary || firstSentence(primary.text),
        }
      );
    }

    const coreTitle = clip(primary.sectionHeading || primary.chapterTitle, 28);

    if (layout === 'flow') {
      items.slice(0, 4).forEach((it, i, arr) => {
        nodes.push({
          id: `f${i}`,
          label: it.label,
          sublabel: it.sub,
          detail: it.detail,
          role: i === 0 ? 'input' : i === arr.length - 1 ? 'outcome' : i === 1 ? 'core' : 'primary',
          citationIndex: 1,
        });
      });
      for (let i = 0; i < nodes.length - 1; i++) {
        edges.push({ from: nodes[i].id, to: nodes[i + 1].id, label: `then` });
      }
    } else if (layout === 'cycle') {
      items.slice(0, 5).forEach((it, i) => {
        nodes.push({
          id: `c${i}`,
          label: it.label,
          sublabel: it.sub,
          detail: it.detail,
          role: i === 0 ? 'core' : i % 2 === 1 ? 'input' : 'outcome',
          citationIndex: 1,
        });
      });
      for (let i = 0; i < nodes.length; i++) {
        edges.push({
          from: nodes[i].id,
          to: nodes[(i + 1) % nodes.length].id,
        });
      }
    } else {
      // 'big-picture' or 'breakdown'
      nodes.push({
        id: 'core',
        label: coreTitle,
        sublabel: `Class ${primary.standard} · p. ${primary.page}`,
        detail: `${primary.chapterTitle} — ${chapter?.summary || firstSentence(primary.text)}`,
        role: 'core',
        citationIndex: 1,
      });
      items.slice(0, layout === 'breakdown' ? 4 : 5).forEach((it, i) => {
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
  const roughAnalogy = defaultAnalogyForChunk(primary, standard);
  const commonMistake = primary.myth || secondary?.myth;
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
    .slice(2, 4)
    .map((nd) => nd.label)
    .join(' and ');

  const tonePrefix =
    standard <= 5
      ? 'Start simple!'
      : standard <= 8
        ? 'Here is the rough picture:'
        : 'Start with the core mechanism:';

  const steps: BoardStep[] = [
    {
      step: 1,
      title: '1. The Big Picture',
      shortTitle: 'Big Picture',
      narration: `${tonePrefix} ${oneLiner} Everything else we draw on this board connects right back to “${title}”.`,
      takeaway: oneLiner,
    },
    {
      step: 2,
      title: '2. Main Building Blocks',
      shortTitle: 'Key Pieces',
      narration: step2Names
        ? `Next, look at the first key pieces: ${step2Names}. Click any box on the board to inspect its textbook note.`
        : `Next, notice the main ingredients that kick off ${title}.`,
      takeaway: clip(keyPoints[0] || firstSentence(primary.text), 110),
    },
    {
      step: 3,
      title: '3. How It Connects & Works',
      shortTitle: 'How It Works',
      narration: `${
        step3Names
          ? `Follow the arrows to ${step3Names} to see how the pieces link together.`
          : `Follow the arrows to see the cause-and-effect flow.`
      }${formula ? ` Keep an eye on the key rule at the bottom: ${formula}.` : ''}`,
      takeaway: formula
        ? `Key rule: ${formula}`
        : clip(keyPoints[1] || firstSentence(secondary?.text || primary.text), 110),
    },
    {
      step: 4,
      title: '4. Easy Way to Remember',
      shortTitle: 'Intuition',
      narration: `Finally, glance at the sticky note on the right: ${roughAnalogy}${
        commonMistake ? ` Watch out for the common mix-up: ${commonMistake.truth}` : ''
      }`,
      takeaway: bottomLine,
    },
  ];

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
  if (chapter) {
    for (const sec of chapter.sections) {
      if (sec.heading !== primary.sectionHeading && followUps.length < 2) {
        followUps.push(sec.heading);
      }
    }
  }
  const sameStdOther = chapters.find(
    (c) => c.standard === standard && c.id !== primary.chapterId
  );
  if (sameStdOther && followUps.length < 3) followUps.push(sameStdOther.title);

  return {
    id: `brd_${crypto.randomUUID()}`,
    topic: topic.trim(),
    title,
    oneLiner,
    standard,
    standardTierLabel: `${formatStandard(standard)} · ${tier.name}`,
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
    engineLabel: 'Local Textbook RAG Board',
    followUps: followUps.slice(0, 3),
    createdAt: new Date().toISOString(),
  };
}

function buildNotInTextbookBoard(params: GenerateBoardParams): ConceptBoard {
  const { topic, standard, chapters } = params;
  const tier = getTierForStandard(standard);
  const cleanTopic = clip(topic.trim(), 42);
  const suggestions = chapters.filter((c) => c.standard === standard).slice(0, 3);
  const title = `“${cleanTopic}” — Rough Outline`;
  const oneLiner = `Not found in your loaded textbooks yet — here’s a starter template to map it or upload a chapter.`;

  const nodes: ConceptNodeInput[] = [
    {
      id: 'core',
      label: cleanTopic,
      sublabel: 'Your topic',
      detail: `Bookspark could not find a matching passage for “${topic}” in your current library.`,
      role: 'core',
    },
    {
      id: 'n1',
      label: '1. What is it?',
      sublabel: 'Core definition in your own words',
      detail: 'Try switching on “Search all classes” or adding a chapter/URL on this topic in Textbooks.',
      role: 'input',
    },
    {
      id: 'n2',
      label: '2. How does it work?',
      sublabel: 'Main cause, parts, or steps',
      detail: 'Use the Draw tool on this board to sketch your own rough notes, or ask with a cloud AI key connected.',
      role: 'primary',
    },
    {
      id: 'n3',
      label: '3. Real-life example',
      sublabel: 'Where do you see it daily?',
      detail: 'Connecting a new term to something everyday is the fastest way to remember it.',
      role: 'outcome',
    },
  ];

  const edges: ConceptEdgeInput[] = [
    { from: 'core', to: 'n1', dashed: true },
    { from: 'core', to: 'n2', dashed: true },
    { from: 'core', to: 'n3', dashed: true },
  ];

  const roughAnalogy =
    'Upload a PDF, paste notes, or import a URL for this topic in Textbooks — then hit Sketch Board again for a cited rough diagram!';
  const bottomLine =
    'Tip: You can also pick any suggested Class chapter below, or toggle “All Classes” to check other standards.';

  return {
    id: `brd_${crypto.randomUUID()}`,
    topic: topic.trim(),
    title,
    oneLiner,
    standard,
    standardTierLabel: `${formatStandard(standard)} · ${tier.name}`,
    subjectSlug: params.subjectSlug,
    subjectName: params.subjectSlug === 'all' ? 'General' : getSubjectMeta(params.subjectSlug).name,
    layout: 'big-picture',
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    steps: [
      {
        step: 1,
        title: '1. Topic Not Yet in Library',
        shortTitle: 'Starter',
        narration: `I couldn’t find “${topic}” inside your loaded ${formatStandard(standard)} chapters, so I won’t invent textbook facts. Here’s a blank rough-idea map you can sketch on right away!`,
        takeaway: oneLiner,
      },
      {
        step: 2,
        title: '2. Add or Switch Scope',
        shortTitle: 'Next Step',
        narration:
          'Turn on “All Classes” above, click one of your class’s chapters below, or upload a PDF/URL in the Textbooks tab — or connect Gemini/OpenAI in Profile → AI Models.',
        takeaway: bottomLine,
      },
    ],
    elements: compileBoardLayout({
      title,
      oneLiner,
      badgeText: `${formatStandard(standard)} · Starter`,
      layout: 'big-picture',
      nodes,
      edges,
      roughAnalogy,
      bottomLine,
    }).map((el) => ({ ...el, step: el.step <= 1 ? 1 : 2 })),
    roughAnalogy,
    bottomLine,
    citations: [],
    grounded: false,
    engineLabel: 'Starter Canvas (No textbook match)',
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
  if (!keys || preferredModel === 'local-rag') return fallback;

  const hasGemini = Boolean(keys.gemini);
  const hasOpenAI = Boolean(keys.openai);
  const hasAnthropic = Boolean(keys.anthropic);
  const hasOpenRouter = Boolean(keys.openrouter);
  if (!hasGemini && !hasOpenAI && !hasAnthropic && !hasOpenRouter) return fallback;

  const passages = retrieval.ranked
    .slice(0, 3)
    .map(
      (r, i) =>
        `[${i + 1}] ${r.chunk.chapterTitle} (Class ${r.chunk.standard}, p.${r.chunk.page}): ${r.chunk.text.slice(0, 650)}`
    )
    .join('\n\n');

  const systemPrompt = `You are a warm, crystal-clear school teacher sketching the rough idea of a concept on a classroom whiteboard for a Class ${standard} student.
Return ONLY valid JSON matching:
{
  "title": "short catchy title (<= 44 chars)",
  "oneLiner": "plain-English 1-sentence rough idea (<= 105 chars)",
  "layout": "big-picture" | "flow" | "cycle" | "breakdown",
  "nodes": [4 to 6 items: {"id":"n1","label":"<= 26 chars","sublabel":"<= 46 chars","detail":"1-2 simple sentences","role":"core"|"input"|"primary"|"outcome"|"secondary"}],
  "edges": [{"from":"n1","to":"n2","label":"optional 1-2 word verb"}],
  "roughAnalogy": "everyday 'think of it like...' intuition (<= 150 chars)",
  "formula": "optional short formula/rule or null",
  "commonMistake": {"myth":"short misconception","truth":"short correction"} or null,
  "bottomLine": "one punchy line to remember (<= 150 chars)",
  "steps": [4 progressive teacher beats matching: 1 Big Picture, 2 Key Pieces, 3 How It Works, 4 Easy Way to Remember; each has {"title":"...","shortTitle":"<=14 chars","narration":"2 friendly spoken sentences","takeaway":"1 short line"}],
  "followUps": ["3 related concept titles"]
}
Keep labels super punchy and scannable (this is a rough whiteboard sketch, not an essay).`;

  const userPrompt = `Concept to sketch: "${topic}"
Student level: ${formatStandard(standard)}
Preferred layout: ${layoutHint && layoutHint !== 'auto' ? layoutHint : 'choose the best fit'}
${passages ? `Textbook excerpts to stay faithful to:\n${passages}` : 'No textbook excerpt matched — provide a simple, accurate rough conceptual sketch appropriate for this class.'}`;

  const candidates: Array<{ label: string; run: () => Promise<string | null> }> = [];
  if (hasGemini) {
    candidates.push({
      label: 'Gemini 2.5 Flash · AI Board',
      run: async () => {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keys.gemini!)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.45 },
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
            Authorization: `Bearer ${keys.openai!}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.45,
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
            'x-api-key': keys.anthropic!,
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
            Authorization: `Bearer ${keys.openrouter!}`,
            'HTTP-Referer': 'https://bookspark.vercel.app',
            'X-Title': 'Bookspark AI Tutor',
          },
          body: JSON.stringify({
            model: keys.openrouterModel || 'google/gemini-2.0-flash-001',
            temperature: 0.45,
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
      const roughAnalogy = parsed.roughAnalogy
        ? clip(parsed.roughAnalogy, 160)
        : fallback.roughAnalogy;
      const formula = parsed.formula ? clip(parsed.formula, 72) : fallback.formula;
      const commonMistake =
        parsed.commonMistake?.myth && parsed.commonMistake?.truth
          ? {
              myth: clip(parsed.commonMistake.myth, 78),
              truth: clip(parsed.commonMistake.truth, 110),
            }
          : fallback.commonMistake;
      const bottomLine = clip(parsed.bottomLine || fallback.bottomLine, formula ? 120 : 190);

      const steps: BoardStep[] =
        Array.isArray(parsed.steps) && parsed.steps.length >= 3
          ? parsed.steps.slice(0, 4).map((st, i) => ({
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
  const local = hasGoodMatch
    ? buildGroundedLocalBoard(params)
    : buildNotInTextbookBoard(params);
  return tryCloudBoardEnrichment(params, local);
}
