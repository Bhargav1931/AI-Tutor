import type { TextbookChapter } from '@/types';
import { PRIMARY_CHAPTERS } from './primary';
import { MIDDLE_CHAPTERS } from './middle';
import { HIGH_CHAPTERS } from './high';
import { SENIOR_CHAPTERS } from './senior';

export const CURATED_CHAPTERS: TextbookChapter[] = [
  ...PRIMARY_CHAPTERS,
  ...MIDDLE_CHAPTERS,
  ...HIGH_CHAPTERS,
  ...SENIOR_CHAPTERS,
];

export type { StarterPrompt } from '../starters';
export { getStarterPromptsForStandard } from '../starters';
