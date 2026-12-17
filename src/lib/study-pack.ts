import type {
  ChapterCheckPrompt,
  ChapterSection,
  ChapterStudyPack,
  DiagramSpec,
  FlashcardItem,
  KeyTerm,
  ModelSelectionId,
  QuizQuestion,
  StepBlock,
  SubjectSlug,
  TextbookChapter,
} from '@/types';
import type { ResolvedApiKeys } from './api-keys';
import { getOllamaBaseUrl, getOllamaChatModel } from './env';
import { formatStandard } from './standards';
import { getSubjectMeta } from './subjects';
import {
  getBookChapters,
  getNcertChapterByCuratedId,
  getNcertChapterById,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import { getNcertStudySeed, type StudySeed } from '@/data/ncert-study-seeds';
import { CURATED_CHAPTERS } from '@/data/textbooks';

function clip(s: string, max: number): string {
  const c = s.replace(/\s+/g, ' ').trim();
  return c.length <= max ? c : `${c.slice(0, max - 1).trimEnd()}…`;
}

function firstSentence(s: string): string {
  const cleaned = s.replace(/\s+/g, ' ').trim();
  const m = cleaned.match(/[^.!?]+[.!?]/);
  return (m ? m[0] : cleaned).trim();
}

function buildRoadmapDiagram(chapter: TextbookChapter, entry: NcertChapterEntry | null): DiagramSpec {
  const siblings = entry ? getBookChapters(entry.bookCode) : [];
  const idx = entry ? siblings.findIndex((s) => s.dbId === entry.dbId) : -1;
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const meta = getSubjectMeta(chapter.subjectSlug);

  const nodes: DiagramSpec['nodes'] = [];
  const edges: DiagramSpec['edges'] = [];

  if (prev && prev.isTitled) {
    nodes.push({
      id: 'prev',
      label: clip(prev.title, 26),
      sublabel: `Before · ${prev.labelKind} ${prev.chapterNumber}`,
      role: 'input',
    });
  } else if (entry?.unit) {
    nodes.push({
      id: 'unit',
      label: clip(entry.unit.replace(/^(Unit|Theme)\s+[A-Z0-9]+\s*·\s*/i, ''), 26),
      sublabel: clip(entry.unit.split('·')[0]?.trim() || 'Theme', 28),
      role: 'input',
    });
  }

  nodes.push({
    id: 'core',
    label: clip(chapter.title, 26),
    sublabel: `${entry ? entry.labelKind : 'Ch.'} ${chapter.chapterNumber} · ${formatStandard(chapter.standard)}`,
    role: 'core',
  });

  nodes.push({
    id: 'concepts',
    label: 'Core Ideas & Terms',
    sublabel: `${meta.shortName} fundamentals`,
    role: 'primary',
  });

  nodes.push({
    id: 'practice',
    label: 'Flashcards & Quiz',
    sublabel: 'Active recall check',
    role: 'secondary',
  });

  if (next && next.isTitled) {
    nodes.push({
      id: 'next',
      label: clip(next.title, 26),
      sublabel: `Next · ${next.labelKind} ${next.chapterNumber}`,
      role: 'outcome',
    });
  } else {
    nodes.push({
      id: 'mastery',
      label: 'Chapter Mastery',
      sublabel: 'Notes & NCERT exercise',
      role: 'outcome',
    });
  }

  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push({
      from: nodes[i].id,
      to: nodes[i + 1].id,
      label: i === 0 && nodes[0].id === 'prev' ? 'builds into' : 'next',
    });
  }

  return {
    title: `${chapter.bookTitle} — Learning Map`,
    layout: 'flow',
    nodes,
    edges,
    caption: `Where ${entry ? entry.labelKind : 'Ch.'} ${chapter.chapterNumber} sits inside ${chapter.bookTitle} (NCERT ${formatStandard(chapter.standard)}).`,
  };
}

/** Deterministic, grounded pack built directly from a chapter's own sections (curated / imported / ingested). */
function buildPackFromSections(chapter: TextbookChapter, entry: NcertChapterEntry | null): ChapterStudyPack {
  const keyTerms: KeyTerm[] = [];
  const seenTerms = new Set<string>();
  const formulas: string[] = [];
  const keyPoints: string[] = [];

  for (const sec of chapter.sections) {
    for (const kt of sec.keyTerms ?? []) {
      const k = kt.term.toLowerCase().trim();
      if (!k || seenTerms.has(k)) continue;
      seenTerms.add(k);
      keyTerms.push(kt);
    }
    for (const f of sec.formulas ?? []) {
      if (f && !formulas.includes(f)) formulas.push(f);
    }
    for (const kp of sec.keyPoints ?? []) {
      if (kp) keyPoints.push(kp);
    }
  }

  // Fallback synthetic terms from section headings if none explicitly listed
  const flashcards: FlashcardItem[] = [];
  keyTerms.slice(0, 6).forEach((kt, i) => {
    flashcards.push({
      id: `${chapter.id}-fc-t${i + 1}`,
      front: `What is ${kt.term}?`,
      back: kt.definition,
      hint: `From ${chapter.title}`,
    });
  });

  if (flashcards.length < 6) {
    for (let i = 0; i < formulas.length && flashcards.length < 6; i++) {
      const f = formulas[i];
      const parts = f.split(/=|→/);
      if (parts.length >= 2) {
        flashcards.push({
          id: `${chapter.id}-fc-f${i + 1}`,
          front: `Recall the key relation starting with: ${parts[0].trim()}`,
          back: f,
          hint: 'Formula / equation from this chapter',
        });
      }
    }
  }

  if (flashcards.length < 6) {
    for (let i = 0; i < chapter.sections.length && flashcards.length < 6; i++) {
      const sec = chapter.sections[i];
      flashcards.push({
        id: `${chapter.id}-fc-s${i + 1}`,
        front: `Summarise “${sec.heading}” in one sentence.`,
        back: firstSentence(sec.content) || sec.keyPoints[0] || sec.heading,
        hint: `Page ${sec.page}`,
      });
    }
  }

  // Build grounded MCQs using key terms (with distractors from other terms/chapters)
  const distractorPool: string[] = [
    ...keyTerms.map((t) => t.definition),
    ...CURATED_CHAPTERS.filter((c) => c.id !== chapter.id)
      .flatMap((c) => c.sections.flatMap((s) => (s.keyTerms ?? []).map((t) => t.definition))),
  ];

  const quiz: QuizQuestion[] = [];
  keyTerms.slice(0, 4).forEach((kt, idx) => {
    const distractors: string[] = [];
    for (const d of distractorPool) {
      if (d !== kt.definition && !distractors.includes(d) && d.length <= 180) {
        distractors.push(d);
      }
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) return;
    const options = [...distractors];
    const correctIndex = (idx * 3 + kt.term.length) % 4;
    options.splice(correctIndex, 0, kt.definition);
    quiz.push({
      id: `${chapter.id}-q-t${idx + 1}`,
      question: `Which statement best defines “${kt.term}”?`,
      options,
      correctIndex,
      explanation: `${kt.term}: ${kt.definition}`,
    });
  });

  // Add a section-matching MCQ if room remains
  if (quiz.length < 4 && chapter.sections.length >= 2) {
    const sec = chapter.sections[0];
    const fact = sec.keyPoints[0] || firstSentence(sec.content);
    if (fact && fact.length <= 160) {
      const otherHeadings = chapter.sections.slice(1, 4).map((s) => s.heading);
      if (otherHeadings.length >= 1) {
        const pad = ['Glossary & Appendix', 'Unrelated Unit', 'Historical Timeline'];
        while (otherHeadings.length < 3) otherHeadings.push(pad[otherHeadings.length]);
        const options = [...otherHeadings];
        const correctIndex = 1;
        options.splice(correctIndex, 0, sec.heading);
        quiz.push({
          id: `${chapter.id}-q-s1`,
          question: `Which section covers: “${clip(fact, 130)}”?`,
          options,
          correctIndex,
          explanation: `This key idea appears in “${sec.heading}” (p. ${sec.page}).`,
        });
      }
    }
  }

  const steps: StepBlock[] = chapter.sections.slice(0, 6).map((sec, idx) => ({
    stepNumber: idx + 1,
    title: sec.heading,
    detail: sec.keyPoints[0] || firstSentence(sec.content),
    formula: sec.formulas?.[0],
    tip: sec.analogyHint ? clip(sec.analogyHint, 140) : `Review page ${sec.page} for details.`,
  }));

  const checkPrompts: ChapterCheckPrompt[] = chapter.sections.slice(0, 3).map((sec, idx) => ({
    id: `${chapter.id}-cp-${idx + 1}`,
    prompt: `Without peeking, explain the main idea of “${sec.heading}” in your own words.`,
    hint: sec.keyPoints.slice(0, 2).join(' · ') || firstSentence(sec.content),
  }));

  const learningGoals =
    keyPoints.length >= 2
      ? keyPoints.slice(0, 4).map((kp) => clip(kp, 130))
      : chapter.sections.slice(0, 4).map((s) => `Understand ${s.heading}`);

  return {
    chapterId: chapter.id,
    source: 'curated-text',
    engineLabel: chapter.source === 'curated' ? 'Interactive Study Guide' : 'Built from Chapter Text',
    overview: chapter.summary,
    learningGoals,
    sections: chapter.sections,
    keyTerms,
    formulas: formulas.slice(0, 8),
    steps,
    flashcards,
    quiz,
    checkPrompts,
    roadmapDiagram: buildRoadmapDiagram(chapter, entry),
    generatedAt: new Date().toISOString(),
  };
}

/** Build a rich interactive pack from a verified original seed in `ncert-study-seeds.ts`. */
function buildPackFromSeed(
  chapter: TextbookChapter,
  entry: NcertChapterEntry,
  seed: StudySeed
): ChapterStudyPack {
  const sections: ChapterSection[] = seed.sections.map((s, idx) => ({
    id: `${chapter.id}-sec-${idx + 1}`,
    heading: s.heading,
    page: idx + 1,
    content: s.body,
    keyPoints: s.points,
    formulas: idx === 0 ? seed.formulas : undefined,
    keyTerms: idx === 0 ? seed.terms.slice(0, 3) : seed.terms.slice(3),
    workedExample: idx === seed.sections.length - 1 ? seed.example : undefined,
  }));

  const flashcards: FlashcardItem[] = [
    ...seed.terms.map((t, i) => ({
      id: `${chapter.id}-fc-t${i + 1}`,
      front: `Define: ${t.term}`,
      back: t.definition,
      hint: `${entry.bookTitle} · ${entry.labelKind} ${entry.chapterNumber}`,
    })),
    ...(seed.formulas ?? []).slice(0, 2).map((f, i) => {
      const lhs = f.split(/=|→/)[0]?.trim() || 'Key formula';
      return {
        id: `${chapter.id}-fc-f${i + 1}`,
        front: `State the formula / relation for: ${lhs}`,
        back: f,
        hint: `Class ${entry.standard} ${entry.ncertSubject}`,
      };
    }),
    ...(seed.cards ?? []).map((c, i) => ({
      id: `${chapter.id}-fc-c${i + 1}`,
      front: c.front,
      back: c.back,
      hint: c.hint,
    })),
  ].slice(0, 8);

  const quiz: QuizQuestion[] = seed.quiz.map((item, i) => ({
    id: `${chapter.id}-q-${i + 1}`,
    question: item.q,
    options: [...item.opts],
    correctIndex: item.ans,
    explanation: item.why,
  }));

  // Top up to 3 MCQs if seed had 1–2 and has >=3 key terms
  if (quiz.length < 3 && seed.terms.length >= 2) {
    const pool = [
      ...seed.terms.map((t) => t.definition),
      'A physical quantity with magnitude only and no direction.',
      'A non-reversible mechanical device used strictly for measuring length.',
      'An external boundary layer present only in gases at absolute zero.',
    ];
    for (let i = 0; i < seed.terms.length && quiz.length < 3; i++) {
      const kt = seed.terms[i];
      if (quiz.some((q) => q.question.toLowerCase().includes(kt.term.toLowerCase()))) continue;
      const distractors = pool.filter((d) => d !== kt.definition).slice(0, 3);
      if (distractors.length < 3) break;
      const options = [...distractors];
      const correctIndex = (i + kt.term.length) % 4;
      options.splice(correctIndex, 0, kt.definition);
      quiz.push({
        id: `${chapter.id}-q-term-${i + 1}`,
        question: `What is meant by “${kt.term}”?`,
        options,
        correctIndex,
        explanation: `${kt.term}: ${kt.definition}`,
      });
    }
  }

  const steps: StepBlock[] = [
    ...seed.sections.map((s, idx) => ({
      stepNumber: idx + 1,
      title: s.heading,
      detail: s.points[0] || firstSentence(s.body),
      formula: idx === 0 ? seed.formulas?.[0] : undefined,
      tip: s.points[1] || 'Test yourself using the Flashcards tab next.',
    })),
    {
      stepNumber: seed.sections.length + 1,
      title: 'Check Understanding & Watch Video',
      detail: `Attempt the ${quiz.length}-question quiz, flip all ${flashcards.length} flashcards, and watch the animated YouTube walkthrough for ${chapter.title}.`,
      tip: 'Mark the chapter as read once you score 100% or feel confident.',
    },
  ];

  const checkPrompts: ChapterCheckPrompt[] = [
    ...seed.goals.slice(0, 2).map((g, i) => ({
      id: `${chapter.id}-cp-${i + 1}`,
      prompt: `Can you ${g.charAt(0).toLowerCase()}${g.slice(1)}?`,
      hint: seed.sections[i % seed.sections.length]?.points.slice(0, 2).join(' · ') || seed.overview,
    })),
    {
      id: `${chapter.id}-cp-3`,
      prompt: `Pick two key terms from “${chapter.title}” and explain how they connect.`,
      hint: seed.terms.map((t) => `${t.term}`).join(', '),
    },
  ];

  return {
    chapterId: chapter.id,
    source: 'seed',
    engineLabel: 'Original Concept Guide',
    overview: seed.overview,
    learningGoals: seed.goals,
    sections,
    keyTerms: seed.terms,
    formulas: seed.formulas ?? [],
    steps,
    flashcards,
    quiz,
    checkPrompts,
    roadmapDiagram: buildRoadmapDiagram(chapter, entry),
    generatedAt: new Date().toISOString(),
  };
}

function getDiscipline(slug: SubjectSlug, ncertSubject?: string): 'math' | 'stem' | 'cs' | 'social' | 'lang' {
  const ns = (ncertSubject ?? '').toLowerCase();
  if (ns.includes('account') || slug === 'mathematics') return 'math';
  if (slug === 'computer-science' || ns.includes('informatics') || ns.includes('computer')) return 'cs';
  if (slug === 'physics' || slug === 'chemistry' || slug === 'biology' || slug === 'science') return 'stem';
  if (slug === 'social-studies' || ns.includes('history') || ns.includes('geography') || ns.includes('politic') || ns.includes('econom') || ns.includes('sociolog') || ns.includes('psycholog') || ns.includes('business')) return 'social';
  return 'lang';
}

/** Honest, subject-tailored interactive roadmap for any chapter without cached AI guide / PDF text yet. */
function buildRoadmapPack(chapter: TextbookChapter, entry: NcertChapterEntry | null): ChapterStudyPack {
  const siblings = entry ? getBookChapters(entry.bookCode) : [];
  const idx = entry ? siblings.findIndex((s) => s.dbId === entry.dbId) : -1;
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const disc = getDiscipline(chapter.subjectSlug, entry?.ncertSubject);
  const label = entry ? `${entry.labelKind} ${entry.chapterNumber}` : `Ch. ${chapter.chapterNumber}`;
  const displayName = entry && !entry.isTitled ? `${entry.bookTitle} — ${label}` : chapter.title;
  const subjectLabel = entry?.ncertSubject ?? getSubjectMeta(chapter.subjectSlug).name;

  const stepsByDisc: Record<typeof disc, StepBlock[]> = {
    stem: [
      {
        stepNumber: 1,
        title: 'Preview the Phenomenon & Objectives',
        detail: `Skim headings, diagrams, and blue-box questions in ${displayName} (${chapter.bookTitle}) to spot what this chapter asks “why?” about.`,
        tip: prev?.isTitled ? `Connect to the previous chapter: “${prev.title}”.` : 'Note any unfamiliar bold terms before reading closely.',
      },
      {
        stepNumber: 2,
        title: 'Watch the Concept Video & Map Core Rules',
        detail: `Open the Videos tab for a visual explanation of ${displayName}, then list the governing laws, definitions, and SI units in your Notes tab.`,
        tip: 'Pause after each concept and restate it aloud in one plain sentence.',
      },
      {
        stepNumber: 3,
        title: 'Trace Experiments, Diagrams & Numericals',
        detail: `Redraw the main labelled diagram or derive the core equation on paper without looking. Check units and sign conventions on every example.`,
        tip: 'Use the AI Board button to draw and step through visual relationships.',
      },
      {
        stepNumber: 4,
        title: 'Lock It In With Active Recall & NCERT Exercise',
        detail: `Solve the end-of-chapter NCERT questions independently, add tricky facts to Flashcards, and ask AI Tutor to check any step you got stuck on.`,
        tip: next?.isTitled ? `When ready, continue to “${next.title}”.` : 'Mark the chapter read when all checkpoints feel solid.',
      },
    ],
    math: [
      {
        stepNumber: 1,
        title: 'Grasp Definitions & Notation First',
        detail: `Before touching formulas in ${displayName}, clarify every symbol, condition, and geometric or algebraic meaning using the official PDF or Videos tab.`,
        tip: prev?.isTitled ? `Recall prerequisite ideas from “${prev.title}”.` : 'Write down 1 tiny numerical example for each definition.',
      },
      {
        stepNumber: 2,
        title: 'Derive the Core Theorem / Formula',
        detail: `Follow why the main result works rather than memorising blindly. Add each formula to your Notes or custom Flashcards tab.`,
        tip: 'Ask: “What edge case breaks this formula (e.g., dividing by zero)?”',
      },
      {
        stepNumber: 3,
        title: 'Cover & Solve Worked Examples',
        detail: `Read the problem in the official NCERT PDF, hide the solution, try it yourself, and compare line by line—marking where your step diverged.`,
        tip: 'Stuck? Paste the problem into AI Tutor in “Steps” mode.',
      },
      {
        stepNumber: 4,
        title: 'Timed Practice & Error Log',
        detail: `Work through varied exercise problems (easy → proof/word problem) and record any sign or formula slip in your Flashcards deck.`,
        tip: next?.isTitled ? `Next up: “${next.title}”.` : 'Re-try missed problems after 24 hours.',
      },
    ],
    cs: [
      {
        stepNumber: 1,
        title: 'Understand the Concept & Data Model',
        detail: `Read the introduction to ${displayName} (${subjectLabel}) and identify what problem this technique or structure solves.`,
        tip: 'Watch the one-shot lesson in the Videos tab for a live code walkthrough.',
      },
      {
        stepNumber: 2,
        title: 'Study Syntax & Edge Cases',
        detail: `List exact Python/SQL keywords, method signatures, and common errors (e.g., empty input, wrong mode, NULL handling) in the Notes tab.`,
        tip: 'Turn tricky syntax into custom flip cards in the Flashcards tab.',
      },
      {
        stepNumber: 3,
        title: 'Dry-Run Code on Paper',
        detail: `Trace loop variables, pointers, or query output step by step on a small 3-element example—just like CBSE board exam output questions.`,
        tip: 'Check boundary values: 0, 1, empty list/string, and duplicates.',
      },
      {
        stepNumber: 4,
        title: 'Write & Debug From Scratch',
        detail: `Close the textbook and write the core function or query from memory, then check it against the official NCERT exercise.`,
        tip: next?.isTitled ? `Next up: “${next.title}”.` : 'Save your cheat sheet in the Notes tab.',
      },
    ],
    social: [
      {
        stepNumber: 1,
        title: 'Anchor the Context, Theme & Timeline',
        detail: `Place ${displayName} inside ${entry?.unit ?? chapter.bookTitle}. Skim maps, dates, headings, and key figures first.`,
        tip: prev?.isTitled ? `Ask how events or ideas in “${prev.title}” led here.` : 'Keep a 5-bullet timeline in the Notes tab.',
      },
      {
        stepNumber: 2,
        title: 'Watch & Build Cause → Event → Impact',
        detail: `Use the Videos tab for an animated narrative overview, then group notes into Causes, Key Developments, and Consequences.`,
        tip: 'Use the AI Board to turn long paragraphs into a crisp flowchart.',
      },
      {
        stepNumber: 3,
        title: 'Capture Key Terms, Maps & Case Studies',
        detail: `Note exact constitutional terms, regions, dates, or named case studies in the Flashcards tab for quick 2-minute revision.`,
        tip: 'Real examples turn 2-mark answers into full 5-mark answers.',
      },
      {
        stepNumber: 4,
        title: 'Practice Structured Answers',
        detail: `Draft point-wise answers (3–5 clear bullets with a 1-line intro) for the NCERT questions and verify with AI Tutor.`,
        tip: next?.isTitled ? `Continue to “${next.title}” when done.` : 'Review maps before marking complete.',
      },
    ],
    lang: [
      {
        stepNumber: 1,
        title: 'First Read-Through (or Listen Along)',
        detail: `Open ${displayName} (${chapter.bookTitle}${entry && entry.medium !== 'English' ? `, ${entry.medium}` : ''}) via the official PDF or Videos tab and enjoy the passage/poem once without stopping.`,
        tip: 'Focus on the overall mood, tone, and storyline first.',
      },
      {
        stepNumber: 2,
        title: 'Unpack Vocabulary & Expressions',
        detail: `Collect 5–8 new words, idioms, or poetic devices (metaphor, alliteration, imagery) and add each to your custom Flashcards deck.`,
        tip: 'Write one original sentence of your own for each new word.',
      },
      {
        stepNumber: 3,
        title: 'Analyse Theme, Characters & Message',
        detail: `Jot down the central message, turning point, and character traits in the Notes tab—citing a short phrase as evidence.`,
        tip: 'Ask AI Tutor to critique a paragraph summary in your own words.',
      },
      {
        stepNumber: 4,
        title: 'Answer Comprehension & Grammar Prompts',
        detail: `Attempt the short-answer, reference-to-context, and writing exercises from the NCERT textbook before checking solutions.`,
        tip: next?.isTitled ? `Next up: “${next.title}”.` : 'Read your answer aloud to catch awkward phrasing.',
      },
    ],
  };

  const flashcards: FlashcardItem[] = [
    {
      id: `${chapter.id}-fc-r1`,
      front: `In one sentence, what is the big question behind “${displayName}”?`,
      back: `After skimming the PDF or watching the YouTube lesson, state the central idea of ${label} (${subjectLabel}, ${formatStandard(chapter.standard)}) in your own words.`,
      hint: 'Click “+ Add card” below to save your exact revision Q&As, or generate AI flashcards with a key.',
    },
    {
      id: `${chapter.id}-fc-r2`,
      front: `Which textbook section/theme holds “${displayName}”?`,
      back: `${chapter.bookTitle}${entry?.unit ? ` — ${entry.unit}` : ''} · NCERT ${formatStandard(chapter.standard)} (${entry?.edition ?? 'NCERT'}).`,
      hint: `Book code: ${entry?.bookCode ?? chapter.subjectSlug}`,
    },
    {
      id: `${chapter.id}-fc-r3`,
      front: prev?.isTitled
        ? `How does “${displayName}” connect back to “${prev.title}”?`
        : `What prior knowledge from ${formatStandard(Math.max(1, chapter.standard - 1))} helps here?`,
      back: prev?.isTitled
        ? `“${prev.title}” (${prev.labelKind} ${prev.chapterNumber}) immediately precedes this chapter in ${chapter.bookTitle}. Spot 1 concept that carries over.`
        : `This opens ${chapter.bookTitle}. Review one foundational term from ${formatStandard(Math.max(1, chapter.standard - 1))} ${subjectLabel}.`,
    },
    {
      id: `${chapter.id}-fc-r4`,
      front: `Name 1 real-life example or exam trap to remember from “${displayName}”.`,
      back: 'Write it down in the Notes tab or tap “Generate AI Guide” to populate verified concept flashcards, formulas, and a 5-question quiz automatically.',
    },
  ];

  const checkPrompts: ChapterCheckPrompt[] = [
    {
      id: `${chapter.id}-cp-1`,
      prompt: `What is the main topic of ${displayName}, and why does it matter in ${subjectLabel}?`,
      hint: `Watch the “Animated / Visual Lesson” in the Videos tab or skim ${entry ? `${entry.bookCode}${String(entry.fileIndex).padStart(2, '0')}.pdf` : 'the PDF'}.`,
    },
    {
      id: `${chapter.id}-cp-2`,
      prompt: `Can you list 3 key terms, formulas, or dates from ${displayName} without looking?`,
      hint: 'Record them as custom flip cards in the Flashcards tab so you can quiz yourself later.',
    },
    {
      id: `${chapter.id}-cp-3`,
      prompt: `Can you solve or explain the trickiest NCERT exercise question from this chapter?`,
      hint: 'Check the “NCERT Solutions & Q&A” card in the Videos tab or ask AI Tutor for hints.',
    },
  ];

  return {
    chapterId: chapter.id,
    source: 'roadmap',
    engineLabel: 'Interactive Study Roadmap',
    overview:
      entry && !entry.isTitled
        ? `Interactive study workspace for ${entry.bookTitle} — ${label} (NCERT ${formatStandard(entry.standard)}, ${entry.medium} medium). Follow the guided steps below, watch YouTube lessons, save custom flashcards & notes, import the official PDF, or generate a full AI-written study guide & quiz in one click.`
        : `Interactive study workspace for “${chapter.title}” (${chapter.bookTitle}, NCERT ${formatStandard(chapter.standard)}${entry?.unit ? ` · ${entry.unit}` : ''}). Follow the ${subjectLabel.toLowerCase()} roadmap below, watch YouTube lessons, create flashcards & notes, import the official PDF, or generate a full AI-written lesson & quiz in one click.`,
    learningGoals: stepsByDisc[disc].map((s) => s.title),
    sections: [],
    keyTerms: [],
    formulas: [],
    steps: stepsByDisc[disc],
    flashcards,
    quiz: [],
    checkPrompts,
    roadmapDiagram: buildRoadmapDiagram(chapter, entry),
    generatedAt: new Date().toISOString(),
  };
}

/** Synchronous instant fallback (no network, no API key required). */
export function buildInstantStudyPack(chapter: TextbookChapter): ChapterStudyPack {
  const entry = getNcertChapterById(chapter.id) ?? getNcertChapterByCuratedId(chapter.id);
  if (chapter.sections.length > 0) {
    return buildPackFromSections(chapter, entry);
  }
  if (entry) {
    const seed = getNcertStudySeed(entry.dbId);
    if (seed) return buildPackFromSeed(chapter, entry, seed);
  }
  return buildRoadmapPack(chapter, entry);
}

// ---- Optional On-Demand AI Study Pack Generator (100% original prose, never copies NCERT verbatim) ----

function extractJsonObject(raw: string): unknown | null {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function generateAiStudyPack(params: {
  chapter: TextbookChapter;
  keys: ResolvedApiKeys;
  preferredModel?: ModelSelectionId;
}): Promise<ChapterStudyPack | null> {
  const { chapter, keys, preferredModel } = params;
  const entry = getNcertChapterById(chapter.id) ?? getNcertChapterByCuratedId(chapter.id);

  // If the chapter is untitled (e.g. "Chapter 4" with no PDF text yet), skip inventing a wrong topic.
  if (entry && !entry.isTitled && chapter.sections.length === 0) {
    return null;
  }

  const ollamaUrl = keys.ollamaBaseUrl || getOllamaBaseUrl();
  const ollamaModel = keys.ollamaChatModel || getOllamaChatModel();
  const hasAny = Boolean(
    keys.gemini || keys.groq || keys.openai || keys.anthropic || keys.openrouter || ollamaUrl
  );
  if (!hasAny) return null;

  const subjectLabel = entry?.ncertSubject ?? getSubjectMeta(chapter.subjectSlug).name;
  const label = entry ? `${entry.labelKind} ${entry.chapterNumber}` : `Ch. ${chapter.chapterNumber}`;
  const excerptBlock =
    chapter.sections.length > 0
      ? `\nUse these chapter headings/excerpts from the student's loaded copy:\n${chapter.sections
          .slice(0, 6)
          .map((s) => `## ${s.heading}\n${clip(s.content, 420)}`)
          .join('\n\n')}`
      : '';

  const systemPrompt = `You are an expert K-12 NCERT/CBSE teacher creating an original interactive study guide.
Write 100% ORIGINAL, clear, student-friendly prose tailored to ${formatStandard(chapter.standard)}.
NEVER copy copyrighted textbook sentences verbatim. Be strictly accurate and factually reliable.
Return ONLY valid JSON matching this exact shape:
{
  "overview": "2-sentence overview",
  "learningGoals": ["3 to 4 concise goals"],
  "sections": [
    {
      "heading": "short heading",
      "content": "clear 3-4 sentence original explanation",
      "keyPoints": ["2 to 3 crisp bullet takeaways"]
    }
  ],
  "keyTerms": [{"term": "Term", "definition": "1-sentence definition"}],
  "formulas": ["optional key formulas/equations/syntax, empty array if none apply"],
  "workedExample": {"title":"...", "problem":"...", "solutionSteps":["step 1","step 2"], "answer":"..."} or null,
  "flashcards": [{"front":"question", "back":"concise answer", "hint":"short hint"}],
  "quiz": [{"question":"...", "options":["A","B","C","D"], "correctIndex":0, "explanation":"why"}],
  "checkPrompts": [{"prompt":"active recall question", "hint":"1-line hint"}]
}
Produce 3 sections, 5 keyTerms, 6 flashcards, 5 quiz questions (each with exactly 4 distinct options and valid correctIndex 0-3), and 3 checkPrompts.`;

  const userPrompt = `Create an original interactive study pack for:
- Class: ${formatStandard(chapter.standard)}
- Subject: ${subjectLabel}
- Textbook: ${chapter.bookTitle}
- Chapter: ${label} — ${chapter.title}${entry?.unit ? `\n- Unit/Theme: ${entry.unit}` : ''}${excerptBlock}`;

  const candidates: Array<{ id: string; label: string; run: () => Promise<string | null> }> = [];
  if (keys.groq) {
    const model =
      preferredModel === 'groq-llama-3.1-8b' ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile';
    candidates.push({
      id: 'groq',
      label: `Groq (${model}) · AI Guide`,
      run: async () => {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${keys.groq!}` },
          body: JSON.stringify({
            model,
            temperature: 0.25,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(22_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return j.choices?.[0]?.message?.content ?? null;
      },
    });
  }
  if (keys.gemini) {
    candidates.push({
      id: 'gemini',
      label: 'Gemini 2.5 Flash · AI Guide',
      run: async () => {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(keys.gemini!)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.25 },
            }),
            signal: AbortSignal.timeout(22_000),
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
  if (keys.openai) {
    candidates.push({
      id: 'openai',
      label: 'OpenAI GPT-4o mini · AI Guide',
      run: async () => {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${keys.openai!}` },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.25,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(22_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return j.choices?.[0]?.message?.content ?? null;
      },
    });
  }
  if (keys.anthropic) {
    candidates.push({
      id: 'anthropic',
      label: 'Claude Sonnet · AI Guide',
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
            max_tokens: 2400,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: AbortSignal.timeout(24_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { content?: Array<{ text?: string }> };
        return j.content?.[0]?.text ?? null;
      },
    });
  }
  if (keys.openrouter) {
    candidates.push({
      id: 'openrouter',
      label: 'OpenRouter · AI Guide',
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
            temperature: 0.25,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(22_000),
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        return j.choices?.[0]?.message?.content ?? null;
      },
    });
  }
  if (ollamaUrl) {
    candidates.push({
      id: 'ollama',
      label: `Ollama (${ollamaModel}) · AI Guide`,
      run: async () => {
        const res = await fetch(`${ollamaUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            format: 'json',
            options: { temperature: 0.25 },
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
    });
  }

  // Prefer user's selected provider when matched
  if (preferredModel && preferredModel !== 'auto') {
    const prefIdx = candidates.findIndex((c) => preferredModel.startsWith(c.id));
    if (prefIdx > 0) {
      const [picked] = candidates.splice(prefIdx, 1);
      candidates.unshift(picked);
    }
  }

  for (const cand of candidates) {
    try {
      const raw = await cand.run();
      if (!raw) continue;
      const obj = extractJsonObject(raw) as Record<string, unknown> | null;
      if (!obj || typeof obj !== 'object') continue;

      const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
      const rawTerms = Array.isArray(obj.keyTerms) ? obj.keyTerms : [];
      const rawFormulas = Array.isArray(obj.formulas)
        ? obj.formulas.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).slice(0, 8)
        : [];
      const rawCards = Array.isArray(obj.flashcards) ? obj.flashcards : [];
      const rawQuiz = Array.isArray(obj.quiz) ? obj.quiz : [];
      const rawPrompts = Array.isArray(obj.checkPrompts) ? obj.checkPrompts : [];
      const rawExample =
        obj.workedExample && typeof obj.workedExample === 'object'
          ? (obj.workedExample as Record<string, unknown>)
          : null;

      const keyTerms: KeyTerm[] = rawTerms
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
        .map((t) => ({
          term: String(t.term ?? '').trim(),
          definition: String(t.definition ?? '').trim(),
        }))
        .filter((t) => t.term && t.definition)
        .slice(0, 8);

      const sections: ChapterSection[] = rawSections
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s, idx) => ({
          id: `${chapter.id}-ai-sec-${idx + 1}`,
          heading: String(s.heading ?? `Part ${idx + 1}`).trim(),
          page: idx + 1,
          content: String(s.content ?? '').trim(),
          keyPoints: Array.isArray(s.keyPoints)
            ? s.keyPoints.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
            : [],
          formulas: idx === 0 && rawFormulas.length > 0 ? rawFormulas : undefined,
          keyTerms: idx === 0 ? keyTerms.slice(0, 3) : idx === 1 ? keyTerms.slice(3) : undefined,
          workedExample:
            idx === rawSections.length - 1 &&
            rawExample &&
            typeof rawExample.problem === 'string' &&
            Array.isArray(rawExample.solutionSteps) &&
            typeof rawExample.answer === 'string'
              ? {
                  title: String(rawExample.title ?? 'Worked Example').trim(),
                  problem: rawExample.problem.trim(),
                  solutionSteps: rawExample.solutionSteps.map((st) => String(st).trim()).filter(Boolean).slice(0, 6),
                  answer: rawExample.answer.trim(),
                }
              : undefined,
        }))
        .filter((s) => s.content.length > 20)
        .slice(0, 5);

      const flashcards: FlashcardItem[] = rawCards
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c, idx) => ({
          id: `${chapter.id}-ai-fc-${idx + 1}`,
          front: String(c.front ?? '').trim(),
          back: String(c.back ?? '').trim(),
          hint: typeof c.hint === 'string' && c.hint.trim() ? c.hint.trim() : undefined,
        }))
        .filter((c) => c.front && c.back)
        .slice(0, 10);

      const quiz: QuizQuestion[] = rawQuiz
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q, idx) => {
          const options = Array.isArray(q.options)
            ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
            : [];
          const ci = Number(q.correctIndex);
          return {
            id: `${chapter.id}-ai-q-${idx + 1}`,
            question: String(q.question ?? '').trim(),
            options,
            correctIndex: Number.isInteger(ci) && ci >= 0 && ci < options.length ? ci : 0,
            explanation: String(q.explanation ?? '').trim(),
          };
        })
        .filter((q) => q.question && q.options.length === 4)
        .slice(0, 6);

      if (sections.length === 0 && flashcards.length === 0 && quiz.length === 0) continue;

      const checkPrompts: ChapterCheckPrompt[] = rawPrompts
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p, idx) => ({
          id: `${chapter.id}-ai-cp-${idx + 1}`,
          prompt: String(p.prompt ?? '').trim(),
          hint: String(p.hint ?? '').trim(),
        }))
        .filter((p) => p.prompt)
        .slice(0, 4);

      const steps: StepBlock[] = sections.map((s, idx) => ({
        stepNumber: idx + 1,
        title: s.heading,
        detail: s.keyPoints[0] || firstSentence(s.content),
        formula: s.formulas?.[0],
        tip: s.keyPoints[1] || 'Review flashcards to lock this in.',
      }));

      const learningGoals = Array.isArray(obj.learningGoals)
        ? obj.learningGoals.filter((g): g is string => typeof g === 'string' && g.trim().length > 0).slice(0, 5)
        : sections.map((s) => s.heading);

      return {
        chapterId: chapter.id,
        source: 'ai',
        engineLabel: cand.label,
        overview: typeof obj.overview === 'string' && obj.overview.trim() ? obj.overview.trim() : chapter.summary,
        learningGoals,
        sections: chapter.sections.length > 0 ? chapter.sections : sections,
        keyTerms,
        formulas: rawFormulas,
        steps,
        flashcards,
        quiz,
        checkPrompts,
        roadmapDiagram: buildRoadmapDiagram(chapter, entry),
        generatedAt: new Date().toISOString(),
      };
    } catch {
      continue;
    }
  }

  return null;
}
