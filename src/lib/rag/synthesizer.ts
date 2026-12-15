import type {
  AnswerMode,
  AnswerSectionBlock,
  Citation,
  DiagramSpec,
  FlashcardItem,
  KeyTerm,
  MessageAttachment,
  QuizQuestion,
  StepBlock,
  TextbookChapter,
  TextbookChunk,
  TutorAnswer,
} from '@/types';
import { formatStandard, normalizeAnswerMode } from '@/lib/standards';
import type { RetrievalResult } from './retriever';

function extractSentences(text: string): string[] {
  return (
    text
      .replace(/\bKey points:.*$/s, '')
      .replace(/\bWorked example\s*—.*$/s, '')
      .replace(/\s+/g, ' ')
      .trim()
      .match(/[^.!?]+[.!?]+/g)
      ?.map((s) => s.trim())
      .filter((s) => s.length >= 18) ?? []
  );
}

function adaptSentenceToStandard(sentence: string, standard: number): string {
  if (standard <= 3) {
    return sentence.replace(/\s*\([^)]*\)/g, '').replace(/;/g, '.').replace(/—/g, ',');
  }
  if (standard <= 5) {
    return sentence.replace(/;/g, '. ');
  }
  return sentence;
}

function collectKeyTerms(chunks: TextbookChunk[]): KeyTerm[] {
  const seen = new Set<string>();
  const out: KeyTerm[] = [];
  for (const c of chunks) {
    for (const kt of c.keyTerms) {
      const key = kt.term.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(kt);
      }
    }
  }
  return out;
}

function collectKeyPoints(chapter: TextbookChapter | undefined, chunks: TextbookChunk[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  if (chapter) {
    for (const sec of chapter.sections) {
      for (const kp of sec.keyPoints) {
        const clean = kp.trim();
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          out.push(clean);
        }
      }
    }
  }
  if (out.length === 0) {
    for (const c of chunks) {
      for (const s of extractSentences(c.text)) {
        if (!seen.has(s.toLowerCase())) {
          seen.add(s.toLowerCase());
          out.push(s);
        }
      }
    }
  }
  return out.slice(0, 6);
}

function buildMediaNote(attachments: MessageAttachment[]): string | undefined {
  if (attachments.length === 0) return undefined;
  const hasUnannotatedVisual = attachments.some(
    (a) => (a.kind === 'image' || a.kind === 'video') && !a.caption && !a.sampleTopicHint
  );
  if (hasUnannotatedVisual) {
    return 'Add a short note describing the image or connect an AI vision key in Profile for direct reading.';
  }
  return undefined;
}

/**
 * Uses the chapter's authored diagram when available.
 * Otherwise builds a flat hub-and-spoke concept map of verified terms —
 * never guessing sequential "step 1 -> step 2" arrows from prose keywords.
 */
function buildGroundedDiagram(
  primary: TextbookChunk,
  keyPoints: string[],
  keyTerms: KeyTerm[]
): DiagramSpec {
  if (primary.diagram) return primary.diagram;

  const items =
    keyTerms.length >= 2
      ? keyTerms.slice(0, 5).map((kt) => ({
          label: kt.term.slice(0, 26),
          sub: kt.definition.slice(0, 48) + (kt.definition.length > 48 ? '…' : ''),
        }))
      : keyPoints.slice(0, 4).map((kp, i) => {
          const split = kp.split(/[:—–-]/);
          const head = split[0]?.trim() || `Point ${i + 1}`;
          const rest = split.slice(1).join(':').trim() || kp;
          return {
            label: head.length > 26 ? `${head.slice(0, 24)}…` : head,
            sub: rest.slice(0, 48) + (rest.length > 48 ? '…' : ''),
          };
        });

  const coreLabel =
    primary.sectionHeading.length > 26
      ? primary.sectionHeading.slice(0, 24) + '…'
      : primary.sectionHeading;

  const nodes: DiagramSpec['nodes'] = [
    { id: 'core', label: coreLabel, sublabel: `p. ${primary.page}`, role: 'core' },
    ...items.map((it, idx) => ({
      id: `s${idx}`,
      label: it.label,
      sublabel: it.sub,
      role: (idx % 2 === 0 ? 'primary' : 'secondary') as 'primary' | 'secondary',
    })),
  ];

  return {
    title: primary.chapterTitle,
    layout: 'concept-map',
    nodes,
    edges: nodes.slice(1).map((n) => ({ from: 'core', to: n.id })),
    caption: `Key terms from ${primary.chapterTitle} (p. ${primary.page}).`,
  };
}

function buildSteps(
  primary: TextbookChunk,
  keyPoints: string[],
  standard: number
): StepBlock[] {
  if (primary.workedExample) {
    const we = primary.workedExample;
    return [
      {
        stepNumber: 1,
        title: we.title,
        detail: we.problem,
        formula: primary.formulas[0],
      },
      ...we.solutionSteps.map((s, idx) => ({
        stepNumber: idx + 2,
        title: idx === we.solutionSteps.length - 1 ? 'Result' : `Step ${idx + 1}`,
        detail: adaptSentenceToStandard(s, standard),
        formula: idx === 0 && primary.formulas[1] ? primary.formulas[1] : undefined,
        tip: idx === we.solutionSteps.length - 1 ? `Answer: ${we.answer}` : undefined,
      })),
    ];
  }

  const sourceItems =
    keyPoints.length >= 2 ? keyPoints.slice(0, 5) : extractSentences(primary.text).slice(0, 5);

  return sourceItems.map((item, idx) => {
    const colonIdx = item.indexOf(':');
    const hasShortHead = colonIdx > 3 && colonIdx < 38;
    return {
      stepNumber: idx + 1,
      title: hasShortHead ? item.slice(0, colonIdx).trim() : `Point ${idx + 1}`,
      detail: adaptSentenceToStandard(hasShortHead ? item.slice(colonIdx + 1).trim() : item, standard),
      formula: idx === 0 && primary.formulas[0] ? primary.formulas[0] : undefined,
    };
  });
}

function buildFlashcards(
  primary: TextbookChunk,
  keyTerms: KeyTerm[],
  keyPoints: string[]
): FlashcardItem[] {
  const cards: FlashcardItem[] = [];

  for (const kt of keyTerms.slice(0, 4)) {
    cards.push({
      id: `fc-kt-${cards.length + 1}`,
      front: `What is ${kt.term}?`,
      back: kt.definition,
      hint: `${primary.chapterTitle}, p. ${primary.page}`,
    });
  }

  for (const formula of primary.formulas.slice(0, 2)) {
    const parts = formula.split('=');
    if (parts.length >= 2) {
      cards.push({
        id: `fc-fm-${cards.length + 1}`,
        front: `Formula for ${parts[0].trim()}`,
        back: formula,
        hint: primary.sectionHeading,
      });
    }
  }

  if (cards.length < 3) {
    for (const kp of keyPoints) {
      if (cards.length >= 5) break;
      const split = kp.split(':');
      if (split.length >= 2 && split[0].length < 45) {
        cards.push({
          id: `fc-kp-${cards.length + 1}`,
          front: `Explain: ${split[0].trim()}`,
          back: split.slice(1).join(':').trim(),
          hint: primary.sectionHeading,
        });
      }
    }
  }

  if (cards.length === 0) {
    cards.push({
      id: 'fc-main-1',
      front: `Summarize ${primary.sectionHeading}`,
      back: keyPoints[0] ?? primary.text.slice(0, 220),
      hint: `${primary.chapterTitle}, p. ${primary.page}`,
    });
  }

  return cards.slice(0, 6);
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = Math.abs(seed) + 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds quizzes strictly from verified chapter terms, same-subject nearby-class distractors,
 * and authored misconception pairs — never fabricating silly wrong answers.
 */
function buildQuiz(
  primary: TextbookChunk,
  keyTerms: KeyTerm[],
  keyPoints: string[],
  allChapters: TextbookChapter[]
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const sameSubjectChapters = allChapters.filter(
    (c) => c.id !== primary.chapterId && c.subjectSlug === primary.subjectSlug
  );
  const nearbyTerms = sameSubjectChapters
    .filter((c) => Math.abs(c.standard - primary.standard) <= 3)
    .flatMap((c) => c.sections.flatMap((s) => s.keyTerms ?? []));
  const fallbackTerms = sameSubjectChapters.flatMap((c) =>
    c.sections.flatMap((s) => s.keyTerms ?? [])
  );

  for (let i = 0; i < Math.min(3, keyTerms.length); i++) {
    const target = keyTerms[i];
    const targetLow = target.term.toLowerCase();
    const pool = [
      ...keyTerms.filter((k) => k.term.toLowerCase() !== targetLow).map((k) => k.term),
      ...nearbyTerms.filter((k) => k.term.toLowerCase() !== targetLow).map((k) => k.term),
      ...fallbackTerms.filter((k) => k.term.toLowerCase() !== targetLow).map((k) => k.term),
    ];
    const uniqueDistractors = deterministicShuffle(
      Array.from(new Set(pool)),
      primary.page + i * 17
    ).slice(0, 3);

    if (uniqueDistractors.length === 3) {
      const options = deterministicShuffle(
        [target.term, ...uniqueDistractors],
        primary.page + i * 31
      );
      questions.push({
        id: `q-term-${i + 1}`,
        question: `Which term matches this definition: “${target.definition}”?`,
        options,
        correctIndex: options.indexOf(target.term),
        explanation: `${target.term}: ${target.definition} (${primary.chapterTitle}, p. ${primary.page}).`,
      });
    }
  }

  // Only emit a 2-option statement check when an authored myth pair actually exists
  if (primary.myth && questions.length < 3) {
    const opts = deterministicShuffle([primary.myth.truth, primary.myth.myth], primary.page + 91);
    questions.push({
      id: 'q-myth-1',
      question: `Which statement is accurate according to ${primary.chapterTitle}?`,
      options: opts,
      correctIndex: opts.indexOf(primary.myth.truth),
      explanation: `${primary.myth.truth} (${primary.chapterTitle}, p. ${primary.page}).`,
    });
  }

  // Same-subject key-point identification if still fewer than 2 questions
  if (questions.length < 2 && keyPoints.length >= 1) {
    const correct = keyPoints[0];
    const otherPoints = sameSubjectChapters
      .flatMap((c) => c.sections.flatMap((s) => s.keyPoints))
      .filter((kp) => kp.length > 20 && kp.length < 150 && kp !== correct);
    const distractors = deterministicShuffle(Array.from(new Set(otherPoints)), primary.page + 113).slice(0, 3);
    if (distractors.length === 3) {
      const options = deterministicShuffle([correct, ...distractors], primary.page + 127);
      questions.push({
        id: 'q-kp-1',
        question: `Which statement is taught in “${primary.chapterTitle}”?`,
        options,
        correctIndex: options.indexOf(correct),
        explanation: `${primary.chapterTitle}, p. ${primary.page}: ${correct}`,
      });
    }
  }

  return questions.slice(0, 4);
}

function buildFollowUps(
  primary: TextbookChunk,
  chapter: TextbookChapter | undefined,
  mode: AnswerMode
): string[] {
  const list: string[] = [];
  if (primary.workedExample && mode !== 'steps') {
    list.push(`Walk through: ${primary.workedExample.title}`);
  }
  const secondSection = chapter?.sections.find((s) => s.id !== primary.sectionId);
  if (secondSection) {
    list.push(`Explain ${secondSection.heading}`);
  }
  if (mode !== 'quiz') list.push(`Quiz me on ${primary.chapterTitle}`);
  return list.slice(0, 2);
}

export function synthesizeLocalAnswer(input: {
  question: string;
  mode: AnswerMode;
  standard: number;
  retrieval: RetrievalResult;
  chapters: TextbookChapter[];
  attachments?: MessageAttachment[];
  engineOverride?: 'local-rag' | 'gemini' | 'openai';
}): TutorAnswer {
  const { question, standard, retrieval, chapters, attachments = [] } = input;
  const mode = normalizeAnswerMode(input.mode);
  const standardLabel = formatStandard(standard);
  const mediaNote = buildMediaNote(attachments);

  // Strict grounding: refuse cleanly when no textbook passage matches
  if (retrieval.ranked.length === 0 || retrieval.confidence === 'low') {
    const myClassSuggestions = chapters
      .filter((c) => c.standard === standard)
      .slice(0, 3)
      .map((c) => `Explain ${c.title}`);

    return {
      mode: 'explain',
      headline: 'Not in your loaded textbooks',
      intro: `No textbook passage matched “${question || 'your question'}”. Upload the chapter in Textbooks or enable All classes to check other standards.`,
      mediaNote,
      sections: [],
      keyTakeaways: [],
      followUps: myClassSuggestions,
      engine: 'local-rag',
      engineLabel: 'Textbook',
      confidence: 'low',
      grounded: false,
      standard,
      standardTierLabel: standardLabel,
      spokenSummary:
        'That topic was not found in your loaded textbooks. Try uploading the chapter or enabling all classes.',
    };
  }

  const primary = retrieval.ranked[0].chunk;
  const secondary = retrieval.ranked[1]?.chunk;
  const primaryChapter = chapters.find((c) => c.id === primary.chapterId);
  const keyTerms = collectKeyTerms(retrieval.ranked.map((r) => r.chunk));
  const keyPoints = collectKeyPoints(primaryChapter, retrieval.ranked.map((r) => r.chunk));
  const formulas = Array.from(new Set(retrieval.ranked.flatMap((r) => r.chunk.formulas))).slice(0, 5);
  const workedExample = retrieval.ranked.find((r) => r.chunk.workedExample)?.chunk.workedExample;

  const crossNote =
    retrieval.crossStandardFallback && primary.standard !== standard
      ? ` (from Class ${primary.standard})`
      : '';

  const intro = `From **${primary.chapterTitle}** · p. ${primary.page}${crossNote}.`;

  const primarySentences = extractSentences(primary.text).map((s) =>
    adaptSentenceToStandard(s, standard)
  );
  const coreParagraph =
    primarySentences.slice(0, standard <= 3 ? 3 : 5).join(' ') || primary.text;

  const sections: AnswerSectionBlock[] = [
    {
      heading: primary.sectionHeading,
      body: `${coreParagraph} [1]`,
      citationIndices: [1],
    },
  ];

  if (mode === 'explain') {
    if (primary.analogyHint) {
      sections.push({
        heading: 'In Everyday Terms',
        body: primary.analogyHint,
      });
    }
    if (secondary && secondary.sectionId !== primary.sectionId) {
      const secSentences = extractSentences(secondary.text)
        .map((s) => adaptSentenceToStandard(s, standard))
        .slice(0, 3)
        .join(' ');
      if (secSentences) {
        sections.push({
          heading: secondary.sectionHeading,
          body: `${secSentences} [2]`,
          citationIndices: [2],
        });
      }
    }
  }

  const headlineMap: Record<typeof mode, string> = {
    explain: primary.sectionHeading,
    steps: primary.sectionHeading,
    diagram: primary.sectionHeading,
    flashcards: `${primary.chapterTitle} — Flashcards`,
    quiz: `${primary.chapterTitle} — Quiz`,
  };

  const answer: TutorAnswer = {
    mode,
    headline: headlineMap[mode],
    intro,
    mediaNote,
    sections: mode === 'explain' ? sections : [],
    formulas: formulas.length > 0 ? formulas : undefined,
    workedExample: mode === 'explain' || mode === 'steps' ? workedExample : undefined,
    keyTakeaways:
      mode === 'explain'
        ? keyPoints.slice(0, 4).map((kp) => adaptSentenceToStandard(kp, standard))
        : [],
    followUps: buildFollowUps(primary, primaryChapter, mode),
    engine: 'local-rag',
    engineLabel: 'Textbook',
    confidence: retrieval.confidence,
    grounded: true,
    standard,
    standardTierLabel: standardLabel,
    spokenSummary: `${headlineMap[mode]}. ${primarySentences.slice(0, 3).join(' ')}`
      .replace(/[*_`#[\]]/g, '')
      .slice(0, 900),
  };

  if (mode === 'steps') answer.steps = buildSteps(primary, keyPoints, standard);
  if (mode === 'diagram') answer.diagram = buildGroundedDiagram(primary, keyPoints, keyTerms);
  if (mode === 'flashcards') answer.flashcards = buildFlashcards(primary, keyTerms, keyPoints);
  if (mode === 'quiz') answer.quiz = buildQuiz(primary, keyTerms, keyPoints, chapters);

  return answer;
}

export function extractQueryFromCitations(citations: Citation[]): string {
  return citations
    .slice(0, 2)
    .map((c) => `${c.chapterTitle} ${c.sectionHeading}`)
    .join(' ');
}
