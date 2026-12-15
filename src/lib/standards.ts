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
    name: 'Classes 1–3',
    stage: 'Primary',
    range: 'Classes 1–3',
    tone: 'Warm, playful, curious, and super gentle',
    sentenceStyle: 'Very short, simple sentences using everyday words from home, kitchen, and playground.',
    encouragement: '',
    examFraming: '',
    systemGuidance:
      'Teach a 6–9 year old primary student using short, simple sentences (8–14 words) and plain explanations of new textbook terms. Stick strictly to the provided textbook excerpts.',
  },
  tier4_5: {
    tier: 'tier4_5',
    name: 'Upper Primary',
    stage: 'Upper Primary',
    range: 'Classes 4–5',
    tone: 'Clear and direct',
    sentenceStyle: 'Clear short paragraphs with bolded key vocabulary.',
    encouragement: '',
    examFraming: '',
    systemGuidance:
      'Teach a 9–11 year old upper-primary student using clear, short paragraphs and define each textbook term plainly. Stick strictly to the provided textbook excerpts.',
  },
  tier6_8: {
    tier: 'tier6_8',
    name: 'Middle School',
    stage: 'Middle School',
    range: 'Classes 6–8',
    tone: 'Clear and logical',
    sentenceStyle: 'Structured paragraphs with accurate textbook terms and formulas.',
    encouragement: '',
    examFraming: '',
    systemGuidance:
      'Teach an 11–14 year old middle-school student with accurate textbook terminology, cause-and-effect links, and formulas with SI units. Stick strictly to the provided textbook excerpts.',
  },
  tier9_10: {
    tier: 'tier9_10',
    name: 'High School',
    stage: 'High School',
    range: 'Classes 9–10',
    tone: 'Structured and precise',
    sentenceStyle: 'Textbook-accurate terminology, equations, and concise points.',
    encouragement: '',
    examFraming: '',
    systemGuidance:
      'Teach a 14–16 year old high-school student with rigorous textbook definitions, formulas, and step-by-step logic. Stick strictly to the provided textbook excerpts.',
  },
  tier11_12: {
    tier: 'tier11_12',
    name: 'Senior Secondary',
    stage: 'Senior Secondary',
    range: 'Classes 11–12',
    tone: 'Rigorous and concise',
    sentenceStyle: 'Precise definitions, formalism, and step-by-step derivations.',
    encouragement: '',
    examFraming: '',
    systemGuidance:
      'Teach a 16–18 year old senior-secondary student using precise definitions, formalism, and derivations grounded strictly in the provided textbook excerpts.',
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

export type ActiveAnswerMode = 'explain' | 'steps' | 'diagram' | 'flashcards' | 'quiz';

export const ANSWER_MODES: AnswerModeMeta[] = [
  {
    id: 'explain',
    label: 'Explain',
    shortLabel: 'Explain',
    description: 'Cited textbook breakdown and key takeaways',
    bestFor: 'First-time understanding',
  },
  {
    id: 'steps',
    label: 'Step-by-Step',
    shortLabel: 'Steps',
    description: 'Progressive walkthrough from the textbook',
    bestFor: 'Math and worked examples',
  },
  {
    id: 'diagram',
    label: 'Diagram',
    shortLabel: 'Diagram',
    description: 'Concept map or textbook diagram',
    bestFor: 'Visual review',
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    shortLabel: 'Cards',
    description: 'Study cards built from key terms and formulas',
    bestFor: 'Active recall',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    shortLabel: 'Quiz',
    description: 'Multiple-choice questions from the textbook',
    bestFor: 'Self-testing',
  },
];

export function normalizeAnswerMode(mode?: string | null): ActiveAnswerMode {
  if (mode === 'steps' || mode === 'diagram' || mode === 'flashcards' || mode === 'quiz') {
    return mode;
  }
  return 'explain';
}

export function getAnswerModeMeta(mode: AnswerMode): AnswerModeMeta {
  return ANSWER_MODES.find((m) => m.id === normalizeAnswerMode(mode)) ?? ANSWER_MODES[0];
}
