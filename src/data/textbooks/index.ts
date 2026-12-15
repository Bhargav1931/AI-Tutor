import type { AnswerMode, SubjectSlug, TextbookChapter } from '@/types';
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

export interface StarterPrompt {
  label: string;
  question: string;
  mode: AnswerMode;
  subjectSlug: SubjectSlug | 'all';
}

export function getStarterPromptsForStandard(standard: number): StarterPrompt[] {
  if (standard <= 1) {
    return [
      { label: 'Living vs non-living', question: 'What is the difference between living and non-living things?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Addition basics', question: 'How do I add two numbers?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Vowels & naming words', question: 'What are the five vowels and naming words?', mode: 'flashcards', subjectSlug: 'english' },
    ];
  }
  if (standard === 2) {
    return [
      { label: 'How seeds grow', question: 'How do plants and seeds grow?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Tens and ones', question: 'Explain place value with tens and ones.', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Action words', question: 'What are action words in short sentences?', mode: 'flashcards', subjectSlug: 'english' },
    ];
  }
  if (standard === 3) {
    return [
      { label: 'Parts of a plant', question: 'What do roots, stems, and leaves do for a plant?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Multiplication', question: 'How is multiplication connected to adding?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Directions & maps', question: 'How do compasses and the four directions work?', mode: 'quiz', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 4) {
    return [
      { label: 'Photosynthesis', question: 'How do green leaves make food using sunlight?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Water cycle', question: 'Explain evaporation, condensation, and how rain forms.', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Fractions', question: 'What is a numerator and denominator in fractions?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'India’s landforms', question: 'Quiz me on the Himalayas, plateaus, and rivers of India.', mode: 'quiz', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 5) {
    return [
      { label: 'Our Solar System', question: 'What are the eight planets and why is Venus the hottest?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Human digestion', question: 'How does the digestive system process food?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Perimeter & area', question: 'What is the difference between perimeter and area?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Latitudes & climate', question: 'Explain globes, latitudes, and climate zones.', mode: 'flashcards', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 6) {
    return [
      { label: 'Light & shadows', question: 'Why do opaque objects make shadows while glass does not?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Electric circuits', question: 'What is the difference between conductors and insulators?', mode: 'flashcards', subjectSlug: 'science' },
      { label: 'Indus Valley cities', question: 'What were the key features of Harappa and Mohenjo-daro?', mode: 'explain', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 7) {
    return [
      { label: 'Heat transfer', question: 'Compare conduction, convection, and radiation.', mode: 'explain', subjectSlug: 'science' },
      { label: 'Nutrition in plants', question: 'How do guard cells and stomata help photosynthesis?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Triangles', question: 'Quiz me on triangle angles and types.', mode: 'quiz', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 8) {
    return [
      { label: 'Plant vs animal cell', question: 'How do plant cells differ from animal cells?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Force & pressure', question: 'How are force, area, and pressure related (P = F/A)?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Linear equations', question: 'Walk me through solving 5x − 7 = 2x + 8 step by step.', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Pythagoras Theorem', question: 'How does the Pythagoras theorem work?', mode: 'flashcards', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 9) {
    return [
      { label: 'Newton’s three laws', question: 'Explain Newton’s laws of motion and momentum.', mode: 'explain', subjectSlug: 'science' },
      { label: 'Atoms & ions', question: 'Explain conservation of mass and constant proportions.', mode: 'explain', subjectSlug: 'science' },
      { label: 'French Revolution 1789', question: 'Explain the Three Estates and the storming of the Bastille.', mode: 'steps', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 10) {
    return [
      { label: 'Photosynthesis & ATP', question: 'Explain the three core events of photosynthesis and aerobic respiration.', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Ohm’s Law & circuits', question: 'Explain Ohm’s Law and solve two resistors in parallel.', mode: 'steps', subjectSlug: 'science' },
      { label: 'Quadratic discriminant', question: 'How does D = b² − 4ac tell us the nature of roots?', mode: 'flashcards', subjectSlug: 'mathematics' },
      { label: 'Trigonometry', question: 'Quiz me on SOH-CAH-TOA and trig identities.', mode: 'quiz', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 11) {
    return [
      { label: 'Work-Energy Theorem', question: 'Explain the Work-Energy Theorem and conservative forces.', mode: 'steps', subjectSlug: 'physics' },
      { label: 'Quantum numbers', question: 'How did Heisenberg and de Broglie move beyond Bohr’s model?', mode: 'explain', subjectSlug: 'chemistry' },
      { label: 'Light reaction vs Calvin cycle', question: 'Map the light reactions and Calvin cycle inside the chloroplast.', mode: 'diagram', subjectSlug: 'biology' },
      { label: 'Limits & derivatives', question: 'What is a derivative from first principles?', mode: 'flashcards', subjectSlug: 'mathematics' },
    ];
  }
  return [
    { label: 'Kirchhoff’s circuit rules', question: 'Explain KCL, KVL, and drift velocity in current electricity.', mode: 'explain', subjectSlug: 'physics' },
    { label: 'Colligative properties', question: 'Summarize Raoult’s law and the four colligative properties.', mode: 'flashcards', subjectSlug: 'chemistry' },
    { label: 'DNA Central Dogma', question: 'Diagram DNA replication, transcription, and translation.', mode: 'diagram', subjectSlug: 'biology' },
    { label: 'Fundamental Theorem', question: 'How do definite integrals relate to antiderivatives?', mode: 'quiz', subjectSlug: 'mathematics' },
  ];
}

