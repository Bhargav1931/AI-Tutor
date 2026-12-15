import type { SubjectSlug } from '@/types';

export interface SubjectMeta {
  slug: SubjectSlug;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  tint: string;
  border: string;
  textClass: string;
  bgClass: string;
  badgeClass: string;
  ringClass: string;
  iconName:
    | 'flask'
    | 'calculator'
    | 'atom'
    | 'test-tube'
    | 'leaf'
    | 'globe'
    | 'book-open'
    | 'cpu';
}

export const SUBJECT_META: Record<SubjectSlug, SubjectMeta> = {
  science: {
    slug: 'science',
    name: 'Science',
    shortName: 'Science',
    description: 'Explore nature, matter, energy, and the living world through observation and inquiry.',
    accent: '#14534B',
    tint: '#E7F2EF',
    border: '#BDD8D1',
    textClass: 'text-[#14534B]',
    bgClass: 'bg-[#14534B]',
    badgeClass: 'bg-[#E7F2EF] text-[#14534B] border-[#BDD8D1]',
    ringClass: 'ring-[#14534B]/20',
    iconName: 'flask',
  },
  mathematics: {
    slug: 'mathematics',
    name: 'Mathematics',
    shortName: 'Maths',
    description: 'Build fluency with numbers, algebra, geometry, patterns, and quantitative reasoning.',
    accent: '#234B8A',
    tint: '#E9F0FA',
    border: '#C0D2EE',
    textClass: 'text-[#234B8A]',
    bgClass: 'bg-[#234B8A]',
    badgeClass: 'bg-[#E9F0FA] text-[#234B8A] border-[#C0D2EE]',
    ringClass: 'ring-[#234B8A]/20',
    iconName: 'calculator',
  },
  physics: {
    slug: 'physics',
    name: 'Physics',
    shortName: 'Physics',
    description: 'Uncover the fundamental laws governing motion, energy, electricity, light, and waves.',
    accent: '#2B517A',
    tint: '#EAF0F7',
    border: '#BED0E4',
    textClass: 'text-[#2B517A]',
    bgClass: 'bg-[#2B517A]',
    badgeClass: 'bg-[#EAF0F7] text-[#2B517A] border-[#BED0E4]',
    ringClass: 'ring-[#2B517A]/20',
    iconName: 'atom',
  },
  chemistry: {
    slug: 'chemistry',
    name: 'Chemistry',
    shortName: 'Chemistry',
    description: 'Understand atoms, bonding, solutions, and the transformations of matter.',
    accent: '#9E5C10',
    tint: '#FBF1E3',
    border: '#E9CFA8',
    textClass: 'text-[#9E5C10]',
    bgClass: 'bg-[#9E5C10]',
    badgeClass: 'bg-[#FBF1E3] text-[#9E5C10] border-[#E9CFA8]',
    ringClass: 'ring-[#9E5C10]/20',
    iconName: 'test-tube',
  },
  biology: {
    slug: 'biology',
    name: 'Biology',
    shortName: 'Biology',
    description: 'Study cellular machinery, photosynthesis, genetics, and the continuity of life.',
    accent: '#2C6946',
    tint: '#E9F4ED',
    border: '#BDDAC8',
    textClass: 'text-[#2C6946]',
    bgClass: 'bg-[#2C6946]',
    badgeClass: 'bg-[#E9F4ED] text-[#2C6946] border-[#BDDAC8]',
    ringClass: 'ring-[#2C6946]/20',
    iconName: 'leaf',
  },
  'social-studies': {
    slug: 'social-studies',
    name: 'Social Studies',
    shortName: 'Social',
    description: 'Connect history, geography, civics, and how human societies shape our world.',
    accent: '#9B4528',
    tint: '#FBECE6',
    border: '#E9C5B8',
    textClass: 'text-[#9B4528]',
    bgClass: 'bg-[#9B4528]',
    badgeClass: 'bg-[#FBECE6] text-[#9B4528] border-[#E9C5B8]',
    ringClass: 'ring-[#9B4528]/20',
    iconName: 'globe',
  },
  english: {
    slug: 'english',
    name: 'English',
    shortName: 'English',
    description: 'Strengthen reading comprehension, grammar, literary craft, and clear expression.',
    accent: '#6B3459',
    tint: '#F6EBF2',
    border: '#DFC0D4',
    textClass: 'text-[#6B3459]',
    bgClass: 'bg-[#6B3459]',
    badgeClass: 'bg-[#F6EBF2] text-[#6B3459] border-[#DFC0D4]',
    ringClass: 'ring-[#6B3459]/20',
    iconName: 'book-open',
  },
  'computer-science': {
    slug: 'computer-science',
    name: 'Computer Science',
    shortName: 'CS',
    description: 'Learn computational thinking, algorithms, data, and how digital systems work.',
    accent: '#255A68',
    tint: '#E7F2F5',
    border: '#B9D6DE',
    textClass: 'text-[#255A68]',
    bgClass: 'bg-[#255A68]',
    badgeClass: 'bg-[#E7F2F5] text-[#255A68] border-[#B9D6DE]',
    ringClass: 'ring-[#255A68]/20',
    iconName: 'cpu',
  },
};

export const ALL_SUBJECT_SLUGS: SubjectSlug[] = Object.keys(SUBJECT_META) as SubjectSlug[];

export function getSubjectMeta(slug: string): SubjectMeta {
  return SUBJECT_META[slug as SubjectSlug] ?? SUBJECT_META.science;
}

export function getSubjectsForStandard(standard: number): SubjectSlug[] {
  if (standard <= 2) return ['science', 'mathematics', 'english'];
  if (standard <= 10) return ['science', 'mathematics', 'social-studies', 'english'];
  return ['physics', 'chemistry', 'biology', 'mathematics'];
}
