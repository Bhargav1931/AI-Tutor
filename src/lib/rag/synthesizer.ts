import type {
  AnalogyBlock,
  AnswerMode,
  AnswerSectionBlock,
  Citation,
  DiagramSpec,
  FlashcardItem,
  KeyTerm,
  MessageAttachment,
  QuizQuestion,
  StepBlock,
  StoryBlock,
  TextbookChapter,
  TextbookChunk,
  TutorAnswer,
} from '@/types';
import { formatStandard, getTierForStandard } from '@/lib/standards';
import type { RetrievalResult } from './retriever';

function extractSentences(text: string): string[] {
  return text
    .replace(/\bKey points:.*$/s, '')
    .replace(/\bWorked example\s*—.*$/s, '')
    .replace(/\s+/g, ' ')
    .trim()
    .match(/[^.!?]+[.!?]+/g)
    ?.map((s) => s.trim())
    .filter((s) => s.length >= 18) ?? [];
}

function adaptSentenceToStandard(sentence: string, standard: number): string {
  if (standard <= 3) {
    // Gently simplify parentheticals & dense clauses for young readers
    const noParens = sentence.replace(/\s*\([^)]*\)/g, '');
    return noParens.replace(/;/g, '.').replace(/—/g, ',');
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

function buildMediaNote(attachments: MessageAttachment[], isCloud: boolean): string | undefined {
  if (attachments.length === 0) return undefined;
  const parts: string[] = [];
  for (const att of attachments) {
    if (att.kind === 'image') {
      if (att.sampleTopicHint || att.caption) {
        parts.push(`image “${att.name}”${att.caption ? ` (${att.caption})` : ''}`);
      } else {
        parts.push(`image “${att.name}”`);
      }
    } else if (att.kind === 'video') {
      const frameInfo = att.keyframes?.length ? ` (${att.keyframes.length} keyframes extracted)` : '';
      parts.push(`video “${att.name}”${frameInfo}`);
    } else if (att.kind === 'audio') {
      parts.push(
        `voice clip “${att.name}”${att.transcript ? ' (transcribed into query)' : ''}`
      );
    }
  }
  if (isCloud) return `Analyzed your ${parts.join(', ')} alongside the retrieved textbook passages.`;
  const hasUnannotatedVisual = attachments.some(
    (a) => (a.kind === 'image' || a.kind === 'video') && !a.caption && !a.sampleTopicHint
  );
  if (hasUnannotatedVisual) {
    return `Attached ${parts.join(', ')}. Running in offline Local Textbook RAG mode — for direct pixel/video reading without a caption, add GEMINI_API_KEY or OPENAI_API_KEY in .env.local (or include a short caption describing the diagram).`;
  }
  return `Used context from your attached ${parts.join(', ')} to search the textbooks.`;
}

function buildDynamicDiagram(primary: TextbookChunk, keyPoints: string[], keyTerms: KeyTerm[]): DiagramSpec {
  if (primary.diagram) return primary.diagram;

  const isProcess = /step|first|then|next|process|cycle|flow|becomes|turns into|stage/i.test(primary.text);
  const items =
    keyTerms.length >= 3
      ? keyTerms.slice(0, 5).map((kt) => ({
          label: kt.term.slice(0, 26),
          sub: kt.definition.slice(0, 44) + (kt.definition.length > 44 ? '…' : ''),
        }))
      : keyPoints.slice(0, 4).map((kp, i) => {
          const split = kp.split(/[:—–-]/);
          const head = split[0]?.trim() || `Idea ${i + 1}`;
          const rest = split.slice(1).join(':').trim() || kp;
          return {
            label: head.length > 26 ? `Point ${i + 1}: ${head.slice(0, 17)}…` : head,
            sub: rest.slice(0, 46) + (rest.length > 46 ? '…' : ''),
          };
        });

  if (isProcess && items.length >= 3) {
    const nodes = items.slice(0, 4).map((it, idx) => ({
      id: `n${idx}`,
      label: it.label,
      sublabel: it.sub,
      role: (idx === 0 ? 'input' : idx === items.length - 1 ? 'outcome' : 'core') as
        | 'input'
        | 'outcome'
        | 'core',
    }));
    const edges = nodes.slice(0, -1).map((n, idx) => ({
      from: n.id,
      to: nodes[idx + 1].id,
      label: `step ${idx + 1}`,
    }));
    return {
      title: `Concept Flow: ${primary.sectionHeading}`,
      layout: 'flow',
      nodes,
      edges,
      caption: `Auto-generated visual flow built from ${primary.chapterTitle} (p. ${primary.page}).`,
    };
  }

  const coreLabel = primary.chapterTitle.length > 26 ? primary.chapterTitle.slice(0, 24) + '…' : primary.chapterTitle;
  const nodes: DiagramSpec['nodes'] = [
    { id: 'core', label: coreLabel, sublabel: `p. ${primary.page}`, role: 'core' },
    ...items.slice(0, 5).map((it, idx) => ({
      id: `s${idx}`,
      label: it.label,
      sublabel: it.sub,
      role: (idx % 2 === 0 ? 'primary' : 'secondary') as 'primary' | 'secondary',
    })),
  ];
  const edges = nodes.slice(1).map((n) => ({ from: 'core', to: n.id }));

  return {
    title: `Concept Map: ${primary.chapterTitle}`,
    layout: 'concept-map',
    nodes,
    edges,
    caption: `Key concepts and relationships mapped directly from ${primary.bookTitle}, p. ${primary.page}. Click or hover any node to inspect it.`,
  };
}

function buildStory(
  primary: TextbookChunk,
  keyPoints: string[],
  standard: number
): StoryBlock {
  const character =
    primary.storySeed?.character ??
    (standard <= 5 ? 'Tara the curious young explorer' : 'Aarav, zooming down to textbook scale');
  const setting =
    primary.storySeed?.setting ?? `the world inside “${primary.chapterTitle}”`;
  const sentences = extractSentences(primary.text).map((s) => adaptSentenceToStandard(s, standard));

  const openingLine =
    standard <= 5
      ? `One bright morning in ${setting}, ${character} noticed something amazing and shouted, “Wait — how does this actually work?!”`
      : standard <= 8
        ? `Imagine shrinking down and stepping right into ${setting} alongside ${character}. Almost immediately, a mystery unfolds.`
        : `Picture ${character} stepping into ${setting} to trace the real mechanism behind ${primary.sectionHeading}.`;

  const beat1Body = sentences[0] ?? keyPoints[0] ?? primary.text.slice(0, 200);
  const beat2Body = sentences[1] ?? keyPoints[1] ?? sentences[0] ?? primary.text.slice(0, 200);
  const beat3Body = sentences[2] ?? keyPoints[2] ?? keyPoints[0] ?? primary.text.slice(0, 200);

  return {
    title: `The Tale of ${primary.chapterTitle}`,
    setting,
    character,
    beats: [
      {
        heading: '1. The Spark of Curiosity',
        narrative: `${openingLine} Looking closely around ${setting}, ${character} discovered the very first clue: ${beat1Body}`,
        conceptLink: keyPoints[0] ?? primary.sectionHeading,
      },
      {
        heading: '2. Inside the Action',
        narrative:
          standard <= 5
            ? `Then the magic really began! ${character} watched closely as everything clicked into place: ${beat2Body}`
            : `Moving deeper, ${character} watched the exact cause-and-effect chain unfold in real time: ${beat2Body}`,
        conceptLink: keyPoints[1] ?? 'Core mechanism in the textbook',
      },
      {
        heading: '3. The Big Aha! Moment',
        narrative: `At last, the whole puzzle made sense! ${beat3Body} ${
          standard <= 5
            ? `${character} grinned from ear to ear — science and study secrets are everywhere!`
            : `By linking each piece together, ${character} could now predict what would happen next.`
        }`,
        conceptLink: keyPoints[2] ?? keyPoints[0] ?? 'Key outcome & conclusion',
      },
    ],
    takeaway:
      primary.analogyHint ??
      `Whenever you read “${primary.chapterTitle}”, remember ${character} in ${setting} — ${keyPoints[0] ?? primary.sectionHeading}.`,
  };
}

function buildSteps(
  primary: TextbookChunk,
  keyPoints: string[],
  standard: number
): StepBlock[] {
  if (primary.workedExample) {
    const we = primary.workedExample;
    const steps: StepBlock[] = [
      {
        stepNumber: 1,
        title: `Understand the Goal: ${we.title}`,
        detail: we.problem,
        formula: primary.formulas[0],
        tip: standard <= 5 ? 'Read carefully and underline the numbers given!' : 'List every known quantity with its units before computing.',
      },
      ...we.solutionSteps.map((s, idx) => ({
        stepNumber: idx + 2,
        title:
          idx === we.solutionSteps.length - 1
            ? 'Finish & Verify'
            : `Step ${idx + 1} of the Solution`,
        detail: adaptSentenceToStandard(s, standard),
        formula: idx === 0 && primary.formulas[1] ? primary.formulas[1] : undefined,
        tip: idx === we.solutionSteps.length - 1 ? `Final result: ${we.answer}` : undefined,
      })),
    ];
    return steps;
  }

  const sourceItems =
    keyPoints.length >= 3
      ? keyPoints.slice(0, 5)
      : extractSentences(primary.text).slice(0, 5);

  return sourceItems.map((item, idx) => {
    const colonIdx = item.indexOf(':');
    const hasShortHead = colonIdx > 3 && colonIdx < 38;
    return {
      stepNumber: idx + 1,
      title: hasShortHead ? item.slice(0, colonIdx).trim() : `Stage ${idx + 1}`,
      detail: adaptSentenceToStandard(hasShortHead ? item.slice(colonIdx + 1).trim() : item, standard),
      formula: idx === 0 && primary.formulas[0] ? primary.formulas[0] : undefined,
      tip:
        idx === sourceItems.length - 1
          ? `Pause and re-state this step in your own words to lock it in for ${formatStandard(standard)}!`
          : undefined,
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
      front: `What is meant by “${kt.term}”?`,
      back: kt.definition,
      hint: `From ${primary.chapterTitle} (p. ${primary.page})`,
    });
  }

  for (const formula of primary.formulas.slice(0, 2)) {
    const parts = formula.split('=');
    if (parts.length >= 2) {
      cards.push({
        id: `fc-fm-${cards.length + 1}`,
        front: `Recall the key formula for ${primary.sectionHeading}:`,
        back: formula,
        hint: `Left-hand side starts with: ${parts[0].trim()}`,
      });
    }
  }

  if (cards.length < 4) {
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
      front: `Summarize the core idea of ${primary.sectionHeading}`,
      back: keyPoints[0] ?? primary.text.slice(0, 220),
      hint: `${primary.bookTitle}, p. ${primary.page}`,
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

function buildQuiz(
  primary: TextbookChunk,
  keyTerms: KeyTerm[],
  keyPoints: string[],
  allChapters: TextbookChapter[]
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const otherTerms = allChapters
    .filter((c) => c.id !== primary.chapterId)
    .flatMap((c) => c.sections.flatMap((s) => s.keyTerms ?? []));

  // Term-definition MCQs
  for (let i = 0; i < Math.min(2, keyTerms.length); i++) {
    const target = keyTerms[i];
    const distractors = deterministicShuffle(
      [
        ...keyTerms.filter((k) => k.term !== target.term).map((k) => k.term),
        ...otherTerms
          .filter((k) => k.term.toLowerCase() !== target.term.toLowerCase())
          .map((k) => k.term),
      ],
      primary.page + i * 17
    )
      .filter((v, idx, self) => self.indexOf(v) === idx)
      .slice(0, 3);

    if (distractors.length === 3) {
      const options = deterministicShuffle([target.term, ...distractors], primary.page + i * 31);
      questions.push({
        id: `q-term-${i + 1}`,
        question: `Which term best matches this textbook definition: “${target.definition}”?`,
        options,
        correctIndex: options.indexOf(target.term),
        explanation: `${target.term}: ${target.definition} (${primary.chapterTitle}, p. ${primary.page}).`,
      });
    }
  }

  // Worked example MCQ if available
  if (primary.workedExample && questions.length < 3) {
    const ans = primary.workedExample.answer;
    const wrongPool = [
      'Half of that value',
      'Cannot be determined from the given values',
      'Zero (the quantities cancel out)',
    ];
    const options = deterministicShuffle([ans, ...wrongPool], primary.page + 73);
    questions.push({
      id: 'q-we-1',
      question: `Textbook Check — ${primary.workedExample.problem}`,
      options,
      correctIndex: options.indexOf(ans),
      explanation: `${primary.workedExample.solutionSteps.join(' ')} → ${ans}.`,
    });
  }

  // Myth-buster MCQ if available
  if (primary.myth && questions.length < 3) {
    const opts = deterministicShuffle(
      [
        primary.myth.truth,
        primary.myth.myth,
        `Neither applies — ${primary.chapterTitle} occurs only in a vacuum.`,
        'Both statements contradict the textbook’s observations equally.',
      ],
      primary.page + 91
    );
    questions.push({
      id: 'q-myth-1',
      question: `Spot the scientifically accurate statement about ${primary.sectionHeading}:`,
      options: opts,
      correctIndex: opts.indexOf(primary.myth.truth),
      explanation: `Common misconception: “${primary.myth.myth}” In fact: ${primary.myth.truth}`,
    });
  }

  // Key-point identification MCQ to reach 3 questions
  if (questions.length < 3 && keyPoints.length >= 1) {
    const correct = keyPoints[0];
    const otherPoints = allChapters
      .filter((c) => c.id !== primary.chapterId)
      .flatMap((c) => c.sections.flatMap((s) => s.keyPoints))
      .filter((kp) => kp.length > 20 && kp.length < 150);
    const distractors = deterministicShuffle(otherPoints, primary.page + 113).slice(0, 3);
    if (distractors.length === 3) {
      const options = deterministicShuffle([correct, ...distractors], primary.page + 127);
      questions.push({
        id: 'q-kp-1',
        question: `Which statement is directly taught in “${primary.chapterTitle}”?`,
        options,
        correctIndex: options.indexOf(correct),
        explanation: `Directly verified in ${primary.bookTitle}, p. ${primary.page}: ${correct}`,
      });
    }
  }

  return questions.slice(0, 4);
}

function buildAnalogies(
  primary: TextbookChunk,
  keyPoints: string[],
  standard: number
): AnalogyBlock {
  const analogies: AnalogyBlock['analogies'] = [];

  if (primary.analogyHint) {
    analogies.push({
      title: 'Signature Everyday Picture',
      everydayThing: 'Daily Life',
      mapping: primary.analogyHint,
    });
  }

  analogies.push({
    title: 'The Kitchen / Recipe Lens',
    everydayThing: 'Cooking at Home',
    mapping:
      standard <= 5
        ? `Think of ${primary.sectionHeading} like making a bowl of lemon juice: you gather the right ingredients, mix them in order, and get something tasty! In the textbook: ${keyPoints[0] ?? primary.sectionHeading}`
        : `Every system in ${primary.sectionHeading} behaves like a recipe with clear inputs, a governing step, and measurable outputs: ${keyPoints[0] ?? primary.sectionHeading}`,
  });

  analogies.push({
    title: 'The Cricket / Playground Lens',
    everydayThing: 'Sports & Play',
    mapping:
      standard <= 5
        ? `Just like every player on a cricket team has one special job (batting, bowling, keeping), every part in ${primary.chapterTitle} works together! ${keyPoints[1] ?? ''}`
        : `Think of rules in a game — change one variable and the whole play shifts predictably. In ${primary.chapterTitle}: ${keyPoints[1] ?? keyPoints[0] ?? primary.sectionHeading}`,
  });

  const miniActivity = primary.activity ?? {
    title: 'Teach-a-Friend 60-Second Sketch',
    time: '2 minutes',
    steps: [
      'Close your notes and grab a rough sheet of paper.',
      `Draw 3 quick boxes showing the main idea of “${primary.sectionHeading}”.`,
      `Explain it out loud as if teaching a ${Math.max(1, standard - 2)}th grader — wherever you pause is the exact part to re-read!`,
    ],
  };

  const mythBuster = primary.myth ?? {
    myth: `Memorizing the definition of ${primary.chapterTitle} word-for-word is enough.`,
    truth: `True mastery means spotting HOW it works in unfamiliar situations. Anchor on the core mechanism first: ${keyPoints[0] ?? primary.sectionHeading}`,
  };

  return { analogies: analogies.slice(0, 3), miniActivity, mythBuster };
}

function buildFollowUps(
  primary: TextbookChunk,
  chapter: TextbookChapter | undefined,
  mode: AnswerMode
): string[] {
  const list: string[] = [];
  if (mode !== 'quiz') list.push(`Quiz me on ${primary.chapterTitle}`);
  if (mode !== 'flashcards') list.push(`Make flashcards for ${primary.sectionHeading}`);
  if (primary.workedExample && mode !== 'steps') {
    list.push(`Walk me through the worked example: ${primary.workedExample.title}`);
  }
  const secondSection = chapter?.sections.find((s) => s.id !== primary.sectionId);
  if (secondSection) {
    list.push(`Explain “${secondSection.heading}” from the same chapter`);
  }
  if (mode !== 'analogy') list.push(`Give me a real-life analogy for ${primary.chapterTitle}`);
  return list.slice(0, 3);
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
  const { question, mode, standard, retrieval, chapters, attachments = [] } = input;
  const tier = getTierForStandard(standard);
  const standardLabel = formatStandard(standard);
  const standardTierLabel = `${standardLabel} · ${tier.name}`;
  const mediaNote = buildMediaNote(attachments, false);

  // Honest low-confidence / not found in indexed textbooks
  if (retrieval.ranked.length === 0 || retrieval.confidence === 'low') {
    const nearby = retrieval.citations[0];
    return {
      mode: 'explain',
      headline: 'Not found in your indexed textbooks yet',
      intro: `I searched ${retrieval.searchedChunks} indexed textbook passages (out of ${retrieval.totalIndexedChunks} total), and I couldn’t find a strong match for “${question || 'your query'}”. To stay strictly grounded and avoid making up facts, here’s how you can unlock an accurate answer:`,
      mediaNote,
      sections: [
        {
          heading: 'What to try next',
          body: [
            '1. **Upload the textbook chapter** (PDF, TXT, or pasted notes) in the **Textbooks** tab — it gets chunked and indexed instantly.',
            '2. **Switch subject scope to “All Subjects”** or turn on **Include revision from other classes** in the toolbar above.',
            '3. **If you attached an image or video**, add a brief caption naming the topic (or configure `GEMINI_API_KEY` / `OPENAI_API_KEY` in `.env.local` for direct visual reading).',
            nearby
              ? `4. Closest partial match found: **${nearby.chapterTitle}** (Class ${nearby.standard}, p. ${nearby.page}).`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
      keyTakeaways: [
        'Bookspark only cites real passages stored inside your indexed textbook library.',
        'Upload any chapter PDF or text file to expand your tutor’s knowledge immediately.',
      ],
      followUps: [
        'Explain photosynthesis and how leaves make food',
        'How does Ohm’s Law work in parallel circuits?',
        'Explain force, pressure, and P = F/A',
      ],
      engine: 'local-rag',
      engineLabel: 'Local Textbook RAG',
      confidence: 'low',
      grounded: false,
      standard,
      standardTierLabel,
      spokenSummary:
        'I could not find a strong match for that question in your currently indexed textbooks. Try uploading the relevant chapter PDF or switching to All Subjects.',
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
      ? ` *(Note: pulled from the closest indexed textbook — Class ${primary.standard}, ${primary.chapterTitle} — and adapted cleanly for ${standardLabel}!)*`
      : '';

  const introByTier = (() => {
    switch (tier.tier) {
      case 'tier1_3':
        return `${tier.encouragement} Let’s look inside **${primary.chapterTitle}** (p. ${primary.page}) in a super easy way!${crossNote}`;
      case 'tier4_5':
        return `${tier.encouragement} Using **${primary.chapterTitle}** (p. ${primary.page}) as our guide, here is the idea tailored for ${standardLabel}.${crossNote}`;
      case 'tier6_8':
        return `${tier.encouragement} Grounded in **${primary.bookTitle} — ${primary.chapterTitle}** (p. ${primary.page}), explained for ${standardLabel}.${crossNote}`;
      case 'tier9_10':
        return `${tier.encouragement} Grounded directly in **${primary.bookTitle}, ${primary.chapterTitle}** (p. ${primary.page}) for ${standardLabel} clarity.${crossNote}`;
      case 'tier11_12':
        return `${tier.encouragement} Synthesized from **${primary.bookTitle} — ${primary.chapterTitle}** (p. ${primary.page}) at ${standardLabel} depth.${crossNote}`;
    }
  })();

  const primarySentences = extractSentences(primary.text).map((s) =>
    adaptSentenceToStandard(s, standard)
  );
  const coreParagraph =
    primarySentences.slice(0, standard <= 3 ? 3 : 5).join(' ') || primary.text;

  const sections: AnswerSectionBlock[] = [
    {
      heading: standard <= 4 ? `The Big Idea: ${primary.sectionHeading}` : primary.sectionHeading,
      body: `${coreParagraph} [1]`,
      citationIndices: [1],
    },
  ];

  if (mode === 'explain') {
    if (primary.analogyHint) {
      sections.push({
        heading: standard <= 5 ? 'Imagine This!' : 'Intuitive Way to Picture It',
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
          heading: `Connected Idea: ${secondary.sectionHeading}`,
          body: `${secSentences} [2]`,
          citationIndices: [2],
        });
      }
    }
  }

  const headlineMap: Record<AnswerMode, string> = {
    explain: primary.sectionHeading,
    story: `Story: ${primary.chapterTitle}`,
    steps: `Step-by-Step: ${primary.sectionHeading}`,
    diagram: `Visual Map: ${primary.sectionHeading}`,
    flashcards: `Flashcards: ${primary.chapterTitle}`,
    quiz: `Quick Quiz: ${primary.chapterTitle}`,
    analogy: `Real-Life Lens: ${primary.chapterTitle}`,
  };

  const answer: TutorAnswer = {
    mode,
    headline: headlineMap[mode],
    intro: introByTier,
    mediaNote,
    sections: mode === 'explain' ? sections : sections.slice(0, 1),
    formulas: formulas.length > 0 ? formulas : undefined,
    workedExample: mode === 'explain' || mode === 'steps' ? workedExample : undefined,
    keyTakeaways: keyPoints.slice(0, 4).map((kp) => adaptSentenceToStandard(kp, standard)),
    examTip: standard >= 6 ? tier.examFraming : undefined,
    followUps: buildFollowUps(primary, primaryChapter, mode),
    engine: 'local-rag',
    engineLabel: 'Local Textbook RAG',
    confidence: retrieval.confidence,
    grounded: true,
    standard,
    standardTierLabel,
    spokenSummary: `${headlineMap[mode]}. ${primarySentences.slice(0, 3).join(' ')} Key takeaway: ${keyPoints[0] ?? ''}`
      .replace(/[*_`#[\]]/g, '')
      .slice(0, 900),
  };

  if (mode === 'story') answer.story = buildStory(primary, keyPoints, standard);
  if (mode === 'steps') answer.steps = buildSteps(primary, keyPoints, standard);
  if (mode === 'diagram') answer.diagram = buildDynamicDiagram(primary, keyPoints, keyTerms);
  if (mode === 'flashcards') answer.flashcards = buildFlashcards(primary, keyTerms, keyPoints);
  if (mode === 'quiz') answer.quiz = buildQuiz(primary, keyTerms, keyPoints, chapters);
  if (mode === 'analogy') answer.analogies = buildAnalogies(primary, keyPoints, standard);

  return answer;
}

export function extractQueryFromCitations(citations: Citation[]): string {
  return citations
    .slice(0, 2)
    .map((c) => `${c.chapterTitle} ${c.sectionHeading}`)
    .join(' ');
}
