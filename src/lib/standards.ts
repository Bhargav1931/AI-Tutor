import type { AnswerMode, BoardType, StandardTier } from '@/types';

export interface TierProfile {
  tier: StandardTier;
  name: string;
  stage: string;
  range: string;
  tone: string;
  sentenceStyle: string;
  encouragement: string;
  examFraming: string;
  systemGuidance: string;
}

export const TIER_PROFILES: Record<StandardTier, TierProfile> = {
  tier1_3: {
    tier: 'tier1_3',
    name: 'Early Explorers',
    stage: 'Primary',
    range: 'Classes 1–3',
    tone: 'Warm, playful, curious, and super gentle',
    sentenceStyle: 'Very short, simple sentences using everyday words from home, kitchen, and playground.',
    encouragement: 'Great question, young explorer!',
    examFraming: 'Remember this fun little fact to tell a friend or your teacher!',
    systemGuidance:
      'Speak like a kind primary-school teacher for a 6–9 year old. Use tiny sentences (8–14 words), friendly comparisons (snacks, toys, pets, sunshine), zero intimidating jargon without immediate plain-word meaning, and keep answers breezy and joyful.',
  },
  tier4_5: {
    tier: 'tier4_5',
    name: 'Curious Builders',
    stage: 'Upper Primary',
    range: 'Classes 4–5',
    tone: 'Encouraging, imaginative, and clear',
    sentenceStyle: 'Clear short paragraphs with bolded new vocabulary and "Imagine this!" comparisons.',
    encouragement: 'Awesome curiosity — let’s unpack this together!',
    examFraming: 'Quick recall tip: try drawing a tiny sketch and explaining the idea out loud in 2 sentences.',
    systemGuidance:
      'Teach a 9–11 year old upper-primary student. Use vivid analogies, clearly explain every scientific/math word in parentheses when introduced, connect ideas to things they observe around them, and keep steps easy to follow.',
  },
  tier6_8: {
    tier: 'tier6_8',
    name: 'Concept Connectors',
    stage: 'Middle School',
    range: 'Classes 6–8',
    tone: 'Engaging, logical, and inquisitive',
    sentenceStyle: 'Well-structured paragraphs emphasizing why it happens, cause-and-effect, and clean examples.',
    encouragement: 'Sharp question — here is how the textbook pieces fit together.',
    examFraming: 'School-test tip: pair the exact textbook definition with one concrete real-life example or labeled diagram.',
    systemGuidance:
      'Teach a 11–14 year old middle-school student. Build intuition first, then formalize with accurate textbook terms, cause-and-effect links, simple formulas with SI units, and call out common misconceptions.',
  },
  tier9_10: {
    tier: 'tier9_10',
    name: 'Board Scholars',
    stage: 'High School',
    range: 'Classes 9–10',
    tone: 'Crisp, motivating, structured, and precise',
    sentenceStyle: 'Textbook-accurate terminology, equations, worked derivations, and concise exam-ready points.',
    encouragement: 'Let’s master both the intuition and the board-ready formulation.',
    examFraming: 'Board-exam tip: highlight key terms, write formulas with SI units before substituting values, and box the final answer.',
    systemGuidance:
      'Teach a 14–16 year old high-school student preparing for board exams. Combine intuitive hooks with rigorous textbook definitions, balanced equations/formulas, step-by-step numerical logic, and mark-scoring clarity.',
  },
  tier11_12: {
    tier: 'tier11_12',
    name: 'Senior Analysts',
    stage: 'Senior Secondary',
    range: 'Classes 11–12',
    tone: 'Rigorous, articulate, analytical, and lucid',
    sentenceStyle: 'First-principles reasoning, formal mathematical/biochemical rigor, limiting cases, and cross-topic links.',
    encouragement: 'Let’s approach this from first principles and anchor it to the text.',
    examFraming: 'Assessment note: state assumptions explicitly, track units/sign conventions, and inspect boundary or limiting cases.',
    systemGuidance:
      'Teach a 16–18 year old senior-secondary student. Prioritize first-principles derivation, precise formalism, boundary conditions, conceptual nuance, and crisp synthesis tied directly to textbook citations.',
  },
};

export function getTierForStandard(standard: number): TierProfile {
  const s = Math.max(1, Math.min(12, Math.round(standard)));
  if (s <= 3) return TIER_PROFILES.tier1_3;
  if (s <= 5) return TIER_PROFILES.tier4_5;
  if (s <= 8) return TIER_PROFILES.tier6_8;
  if (s <= 10) return TIER_PROFILES.tier9_10;
  return TIER_PROFILES.tier11_12;
}

export function formatStandard(standard: number): string {
  return `Class ${Math.max(1, Math.min(12, Math.round(standard)))}`;
}

export const ALL_STANDARDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export const BOARD_OPTIONS: BoardType[] = [
  'CBSE / NCERT',
  'ICSE',
  'State Board',
  'General K-12',
];

export interface AnswerModeMeta {
  id: AnswerMode;
  label: string;
  shortLabel: string;
  description: string;
  bestFor: string;
}

export const ANSWER_MODES: AnswerModeMeta[] = [
  {
    id: 'explain',
    label: 'Explain Clearly',
    shortLabel: 'Explain',
    description: 'Intuitive overview + cited textbook breakdown + takeaways',
    bestFor: 'First-time understanding',
  },
  {
    id: 'story',
    label: 'Story Mode',
    shortLabel: 'Story',
    description: 'Turns the concept into a memorable mini-story with characters',
    bestFor: 'Processes, history & biology',
  },
  {
    id: 'steps',
    label: 'Step-by-Step',
    shortLabel: 'Steps',
    description: 'Interactive progressive walkthrough with revealable steps',
    bestFor: 'Math, derivations & numericals',
  },
  {
    id: 'diagram',
    label: 'Visual Diagram',
    shortLabel: 'Diagram',
    description: 'Interactive concept map, flowchart, or cycle diagram',
    bestFor: 'Visual learners & quick revision',
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    shortLabel: 'Cards',
    description: 'Flippable study cards with hints and confidence tracking',
    bestFor: 'Active recall & definitions',
  },
  {
    id: 'quiz',
    label: 'Quick Quiz',
    shortLabel: 'Quiz',
    description: 'Adaptive multiple-choice questions with instant explanations',
    bestFor: 'Testing yourself before exams',
  },
  {
    id: 'analogy',
    label: 'Real-Life & Analogy',
    shortLabel: 'Analogy',
    description: 'Everyday comparisons, 2-min activity, and myth-buster',
    bestFor: 'Making abstract ideas click',
  },
];

export function getAnswerModeMeta(mode: AnswerMode): AnswerModeMeta {
  return ANSWER_MODES.find((m) => m.id === mode) ?? ANSWER_MODES[0];
}
