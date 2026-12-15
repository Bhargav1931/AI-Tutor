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
  if (standard <= 2) {
    return [
      { label: 'Living vs non-living', question: 'Why is a puppy alive while a toy car is not?', mode: 'story', subjectSlug: 'science' },
      { label: 'Fun with addition', question: 'How do I add two numbers quickly?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Vowels & nouns', question: 'What are the five vowels and naming words?', mode: 'flashcards', subjectSlug: 'english' },
    ];
  }
  if (standard === 3) {
    return [
      { label: 'Parts of a plant', question: 'What do roots, stems, and leaves do for a plant?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Multiplication shortcut', question: 'How is multiplication connected to adding?', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Find North on a map', question: 'How do compasses and the four directions work?', mode: 'quiz', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 4) {
    return [
      { label: 'Photosynthesis story', question: 'How do green leaves make food using sunlight?', mode: 'story', subjectSlug: 'science' },
      { label: 'Water cycle diagram', question: 'Explain evaporation, condensation, and how rain forms.', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Fractions & pizza slices', question: 'Why is 1/4 bigger than 1/8, and what is a numerator?', mode: 'analogy', subjectSlug: 'mathematics' },
      { label: 'Quiz on India’s landforms', question: 'Test me on the Himalayas, plateaus, and rivers of India.', mode: 'quiz', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 5) {
    return [
      { label: 'Tour the Solar System', question: 'What are the eight planets and why is Venus the hottest?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Journey of food', question: 'How does digestion turn a bite of food into energy?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Perimeter vs Area', question: 'What is the difference between perimeter and area?', mode: 'steps', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 6) {
    return [
      { label: 'How shadows form', question: 'Why do opaque objects make shadows while glass does not?', mode: 'explain', subjectSlug: 'science' },
      { label: 'Electric circuits', question: 'What is the difference between conductors and insulators?', mode: 'flashcards', subjectSlug: 'science' },
      { label: 'Indus Valley cities', question: 'What made Harappa and Mohenjo-daro such smart cities?', mode: 'story', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 7) {
    return [
      { label: 'Heat transfer modes', question: 'Compare conduction, convection, and radiation with examples.', mode: 'analogy', subjectSlug: 'science' },
      { label: 'Nutrition in plants', question: 'How do guard cells and stomata help photosynthesis?', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Triangle properties', question: 'Quiz me on triangle angles and types.', mode: 'quiz', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 8) {
    return [
      { label: 'Plant vs animal cell', question: 'Explain cell organelles and how plant cells differ from animal cells.', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Why sharp knives cut', question: 'How are force, area, and pressure related (P = F/A)?', mode: 'analogy', subjectSlug: 'science' },
      { label: 'Solve linear equations', question: 'Walk me through solving 5x − 7 = 2x + 8 step by step.', mode: 'steps', subjectSlug: 'mathematics' },
      { label: 'Pythagoras Theorem', question: 'How does the Pythagoras theorem find a ladder’s length?', mode: 'flashcards', subjectSlug: 'mathematics' },
    ];
  }
  if (standard === 9) {
    return [
      { label: 'Newton’s three laws', question: 'Why do cricketers pull their hands back when catching a ball?', mode: 'analogy', subjectSlug: 'science' },
      { label: 'Atoms & ions', question: 'Explain conservation of mass and constant proportions.', mode: 'explain', subjectSlug: 'science' },
      { label: 'French Revolution 1789', question: 'Tell the story of the Three Estates and the storming of the Bastille.', mode: 'story', subjectSlug: 'social-studies' },
    ];
  }
  if (standard === 10) {
    return [
      { label: 'Photosynthesis & ATP', question: 'Explain the three core events of photosynthesis and aerobic respiration.', mode: 'diagram', subjectSlug: 'science' },
      { label: 'Ohm’s Law & circuits', question: 'Explain Ohm’s Law and solve two resistors in parallel.', mode: 'steps', subjectSlug: 'science' },
      { label: 'Quadratic discriminant', question: 'How does D = b² − 4ac tell us the nature of roots?', mode: 'flashcards', subjectSlug: 'mathematics' },
      { label: 'Quiz on Trigonometry', question: 'Quiz me on SOH-CAH-TOA and trig identities.', mode: 'quiz', subjectSlug: 'mathematics' },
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

export interface SampleDiagram {
  id: string;
  label: string;
  subject: string;
  url: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  caption: string;
  sampleTopicHint: string;
  suggestedQuestion: string;
}

export const SAMPLE_DIAGRAMS: SampleDiagram[] = [
  {
    id: 'sample-leaf',
    label: 'Leaf Photosynthesis Diagram',
    subject: 'Science / Biology',
    url: '/samples/photosynthesis-diagram.svg',
    mimeType: 'image/svg+xml',
    size: 4200,
    width: 640,
    height: 380,
    caption: 'Diagram showing sunlight, CO2 entering stomata, water from roots, and glucose + O2 produced.',
    sampleTopicHint: 'photosynthesis chlorophyll stomata sunlight water carbon dioxide glucose oxygen chloroplast',
    suggestedQuestion: 'Explain what is happening in this textbook diagram of a leaf.',
  },
  {
    id: 'sample-triangle',
    label: 'Right Triangle (6m, 8m, c=?)',
    subject: 'Mathematics',
    url: '/samples/pythagoras-triangle.svg',
    mimeType: 'image/svg+xml',
    size: 2800,
    width: 640,
    height: 380,
    caption: 'Right-angled triangle with base 6 m, perpendicular height 8 m, and unknown hypotenuse c.',
    sampleTopicHint: 'pythagoras theorem right triangle hypotenuse ladder base height sin cos tan trigonometry',
    suggestedQuestion: 'Find the missing hypotenuse c in this right triangle step by step.',
  },
  {
    id: 'sample-circuit',
    label: 'Parallel Resistor Circuit (12V)',
    subject: 'Science / Physics',
    url: '/samples/parallel-circuit.svg',
    mimeType: 'image/svg+xml',
    size: 3600,
    width: 640,
    height: 380,
    caption: '12V battery connected across two resistors R1 = 6 ohm and R2 = 3 ohm in parallel.',
    sampleTopicHint: 'electricity ohms law parallel resistors voltage current resistance circuit battery kirchhoff',
    suggestedQuestion: 'Calculate the equivalent resistance and total current in this circuit diagram.',
  },
];
