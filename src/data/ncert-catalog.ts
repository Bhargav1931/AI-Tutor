import type { SubjectSlug } from '@/types';

export type NcertMedium = 'English' | 'Hindi' | 'Urdu' | 'Sanskrit';
export type NcertEdition = 'NCF-SE' | 'Rationalised';
export type NcertBookStatus = 'catalog_only' | 'queued' | 'ingesting' | 'indexed' | 'error';

export interface NcertBookEntry {
  /** Official NCERT textbook code (e.g. `jesc1`, `fecu1`, `leph1`). */
  code: string;
  standard: number;
  /** Mapped Bookspark subject slug for filtering and routing. */
  subjectSlug: SubjectSlug;
  /** Official NCERT subject label (e.g. `EVS / The World Around Us`, `Accountancy`). */
  ncertSubject: string;
  title: string;
  medium: NcertMedium;
  edition: NcertEdition;
  stream?: 'Science' | 'Commerce' | 'Humanities' | 'Core';
  part?: number;
  /** Known chapter count (0 when unverified/variable). */
  chapterCount: number;
  /** Official NCERT textbook portal URL (metadata link only). */
  textbookUrl: string;
  /** Official NCERT ZIP download URL used by `scripts/ingest-ncert.py`. */
  zipUrl: string;
  /** Matching curated Bookspark chapter IDs that already cover topics from this book. */
  curatedChapterIds?: string[];
}

function book(
  standard: number,
  code: string,
  subjectSlug: SubjectSlug,
  ncertSubject: string,
  title: string,
  opts: {
    medium?: NcertMedium;
    edition?: NcertEdition;
    stream?: NcertBookEntry['stream'];
    part?: number;
    chapterCount?: number;
  } = {}
): NcertBookEntry {
  const ch = opts.chapterCount ?? 0;
  return {
    code,
    standard,
    subjectSlug,
    ncertSubject,
    title,
    medium: opts.medium ?? 'English',
    edition: opts.edition ?? (standard <= 8 ? 'NCF-SE' : 'Rationalised'),
    stream: opts.stream ?? (standard >= 11 ? undefined : 'Core'),
    part: opts.part,
    chapterCount: ch,
    textbookUrl:
      ch > 0
        ? `https://ncert.nic.in/textbook.php?${code}=0-${ch}`
        : `https://ncert.nic.in/textbook.php?${code}=0-1`,
    zipUrl: `https://ncert.nic.in/textbook/pdf/${code}dd.zip`,
  };
}

/**
 * Official NCERT CBSE Class 1–12 textbook metadata catalog (codes, titles,
 * editions, and official `ncert.nic.in` links — NO copyrighted PDF content is
 * stored in this repository).
 *
 * Includes the current NEP-2020 / NCF-SE 2023 editions for Classes 1–8 alongside
 * the Rationalised NCERT textbooks for Classes 9–12 across Science, Commerce,
 * Humanities, Languages, and Computer Science / Informatics Practices.
 *
 * Run `python3 scripts/ingest-ncert.py --classes 1-12` locally to fetch the
 * official PDFs for personal/educational use, extract text, compute free
 * open-source 384-dim embeddings, and store them in PostgreSQL (or local `.data/`).
 */
export const NCERT_CATALOG: NcertBookEntry[] = [
  // ==================== CLASS 1 (NCF-FS) ====================
  book(1, 'aemr1', 'english', 'English', 'Mridang', { chapterCount: 9 }),
  book(1, 'aejm1', 'mathematics', 'Mathematics', 'Joyful Mathematics', { chapterCount: 13 }),
  book(1, 'ahsr1', 'english', 'Hindi', 'Sarangi', { medium: 'Hindi', chapterCount: 19 }),

  // ==================== CLASS 2 (NCF-FS) ====================
  book(2, 'bemr1', 'english', 'English', 'Mridang', { chapterCount: 13 }),
  book(2, 'bejm1', 'mathematics', 'Mathematics', 'Joyful Mathematics', { chapterCount: 11 }),
  book(2, 'bhsr1', 'english', 'Hindi', 'Sarangi', { medium: 'Hindi', chapterCount: 26 }),

  // ==================== CLASS 3 (NCF-SE) ====================
  book(3, 'cesa1', 'english', 'English', 'Santoor', { chapterCount: 12 }),
  book(3, 'cemm1', 'mathematics', 'Mathematics', 'Maths Mela', { chapterCount: 14 }),
  book(3, 'ceww1', 'science', 'The World Around Us (EVS)', 'Our Wondrous World', { chapterCount: 12 }),
  book(3, 'chve1', 'english', 'Hindi', 'Veena', { medium: 'Hindi', chapterCount: 16 }),

  // ==================== CLASS 4 (NCF-SE) ====================
  book(4, 'desa1', 'english', 'English', 'Santoor', { chapterCount: 12 }),
  book(4, 'demm1', 'mathematics', 'Mathematics', 'Maths Mela', { chapterCount: 14 }),
  book(4, 'deev1', 'science', 'The World Around Us (EVS)', 'Our Wondrous World', { chapterCount: 10 }),
  book(4, 'dhve1', 'english', 'Hindi', 'Veena', { medium: 'Hindi', chapterCount: 13 }),

  // ==================== CLASS 5 (NCF-SE) ====================
  book(5, 'eesa1', 'english', 'English', 'Santoor', { chapterCount: 10 }),
  book(5, 'eemm1', 'mathematics', 'Mathematics', 'Maths Mela', { chapterCount: 15 }),
  book(5, 'eeev1', 'science', 'The World Around Us (EVS)', 'Our Wondrous World', { chapterCount: 10 }),
  book(5, 'ehve1', 'english', 'Hindi', 'Veena', { medium: 'Hindi', chapterCount: 12 }),

  // ==================== CLASS 6 (NCF-SE) ====================
  book(6, 'fecu1', 'science', 'Science', 'Curiosity', { chapterCount: 12 }),
  book(6, 'fegp1', 'mathematics', 'Mathematics', 'Ganita Prakash', { chapterCount: 10 }),
  book(6, 'fees1', 'social-studies', 'Social Science', 'Exploring Society: India and Beyond', { chapterCount: 14 }),
  book(6, 'fepr1', 'english', 'English', 'Poorvi', { chapterCount: 5 }),
  book(6, 'fekb1', 'computer-science', 'Vocational Education', 'Kaushal Bodh', { chapterCount: 6 }),
  book(6, 'fhml1', 'english', 'Hindi', 'Malhar', { medium: 'Hindi', chapterCount: 13 }),
  book(6, 'fsde1', 'english', 'Sanskrit', 'Deepakam', { medium: 'Sanskrit', chapterCount: 15 }),

  // ==================== CLASS 7 (NCF-SE) ====================
  book(7, 'gecu1', 'science', 'Science', 'Curiosity', { chapterCount: 12 }),
  book(7, 'gegp1', 'mathematics', 'Mathematics', 'Ganita Prakash Part 1', { part: 1, chapterCount: 8 }),
  book(7, 'gegp2', 'mathematics', 'Mathematics', 'Ganita Prakash Part 2', { part: 2, chapterCount: 7 }),
  book(7, 'gees1', 'social-studies', 'Social Science', 'Exploring Society: India and Beyond Part 1', { part: 1, chapterCount: 12 }),
  book(7, 'gees2', 'social-studies', 'Social Science', 'Exploring Society: India and Beyond Part 2', { part: 2, chapterCount: 8 }),
  book(7, 'gepr1', 'english', 'English', 'Poorvi', { chapterCount: 5 }),
  book(7, 'gekb1', 'computer-science', 'Vocational Education', 'Kaushal Bodh', { chapterCount: 7 }),
  book(7, 'ghml1', 'english', 'Hindi', 'Malhar', { medium: 'Hindi', chapterCount: 10 }),

  // ==================== CLASS 8 (NCF-SE) ====================
  book(8, 'hecu1', 'science', 'Science', 'Curiosity', { chapterCount: 13 }),
  book(8, 'hegp1', 'mathematics', 'Mathematics', 'Ganita Prakash Part 1', { part: 1, chapterCount: 7 }),
  book(8, 'hegp2', 'mathematics', 'Mathematics', 'Ganita Prakash Part 2', { part: 2, chapterCount: 7 }),
  book(8, 'hees1', 'social-studies', 'Social Science', 'Exploring Society: India and Beyond Part 1', { part: 1, chapterCount: 7 }),
  book(8, 'hees2', 'social-studies', 'Social Science', 'Exploring Society: India and Beyond Part 2', { part: 2, chapterCount: 8 }),
  book(8, 'hepr1', 'english', 'English', 'Poorvi', { chapterCount: 5 }),
  book(8, 'hekb1', 'computer-science', 'Vocational Education', 'Kaushal Bodh', { chapterCount: 8 }),
  book(8, 'hhml1', 'english', 'Hindi', 'Malhar', { medium: 'Hindi', chapterCount: 10 }),
  book(8, 'hsde1', 'english', 'Sanskrit', 'Deepakam', { medium: 'Sanskrit', chapterCount: 17 }),

  // ==================== CLASS 9 (Rationalised) ====================
  book(9, 'iesc1', 'science', 'Science', 'Science', { chapterCount: 12 }),
  book(9, 'iemh1', 'mathematics', 'Mathematics', 'Mathematics', { chapterCount: 12 }),
  book(9, 'iess1', 'social-studies', 'Geography', 'Contemporary India - I', { part: 1, chapterCount: 6 }),
  book(9, 'iess2', 'social-studies', 'Economics', 'Economics', { part: 2, chapterCount: 4 }),
  book(9, 'iess3', 'social-studies', 'History', 'India and the Contemporary World - I', { part: 3, chapterCount: 5 }),
  book(9, 'iess4', 'social-studies', 'Political Science', 'Democratic Politics - I', { part: 4, chapterCount: 5 }),
  book(9, 'iebe1', 'english', 'English', 'Beehive', { part: 1, chapterCount: 9 }),
  book(9, 'iemo1', 'english', 'English', 'Moments (Supplementary Reader)', { part: 2, chapterCount: 9 }),
  book(9, 'iewe1', 'english', 'English', 'Words and Expressions - I', { part: 3, chapterCount: 9 }),
  book(9, 'ihks1', 'english', 'Hindi', 'Kshitij', { medium: 'Hindi', part: 1, chapterCount: 13 }),
  book(9, 'ihkr1', 'english', 'Hindi', 'Kritika', { medium: 'Hindi', part: 2, chapterCount: 3 }),
  book(9, 'ihsp1', 'english', 'Hindi', 'Sparsh', { medium: 'Hindi', part: 3, chapterCount: 12 }),
  book(9, 'ihsa1', 'english', 'Hindi', 'Sanchayan', { medium: 'Hindi', part: 4, chapterCount: 4 }),

  // ==================== CLASS 10 (Rationalised) ====================
  book(10, 'jesc1', 'science', 'Science', 'Science', { chapterCount: 13 }),
  book(10, 'jemh1', 'mathematics', 'Mathematics', 'Mathematics', { chapterCount: 14 }),
  book(10, 'jess1', 'social-studies', 'Geography', 'Contemporary India - II', { part: 1, chapterCount: 7 }),
  book(10, 'jess2', 'social-studies', 'Economics', 'Understanding Economic Development', { part: 2, chapterCount: 5 }),
  book(10, 'jess3', 'social-studies', 'History', 'India and the Contemporary World - II', { part: 3, chapterCount: 5 }),
  book(10, 'jess4', 'social-studies', 'Political Science', 'Democratic Politics - II', { part: 4, chapterCount: 5 }),
  book(10, 'jeff1', 'english', 'English', 'First Flight', { part: 1, chapterCount: 9 }),
  book(10, 'jefp1', 'english', 'English', 'Footprints Without Feet', { part: 2, chapterCount: 9 }),
  book(10, 'jewe2', 'english', 'English', 'Words and Expressions - II', { part: 3, chapterCount: 9 }),
  book(10, 'jhks1', 'english', 'Hindi', 'Kshitij - II', { medium: 'Hindi', part: 1, chapterCount: 12 }),
  book(10, 'jhkr1', 'english', 'Hindi', 'Kritika - II', { medium: 'Hindi', part: 2, chapterCount: 3 }),
  book(10, 'jhsp1', 'english', 'Hindi', 'Sparsh - II', { medium: 'Hindi', part: 3, chapterCount: 14 }),
  book(10, 'jhsy1', 'english', 'Hindi', 'Sanchayan - II', { medium: 'Hindi', part: 4, chapterCount: 3 }),

  // ==================== CLASS 11 (Rationalised) ====================
  // Science
  book(11, 'keph1', 'physics', 'Physics', 'Physics Part I', { stream: 'Science', part: 1, chapterCount: 7 }),
  book(11, 'keph2', 'physics', 'Physics', 'Physics Part II', { stream: 'Science', part: 2, chapterCount: 7 }),
  book(11, 'kech1', 'chemistry', 'Chemistry', 'Chemistry Part I', { stream: 'Science', part: 1, chapterCount: 6 }),
  book(11, 'kech2', 'chemistry', 'Chemistry', 'Chemistry Part II', { stream: 'Science', part: 2, chapterCount: 3 }),
  book(11, 'kemh1', 'mathematics', 'Mathematics', 'Mathematics', { stream: 'Science', chapterCount: 14 }),
  book(11, 'kebo1', 'biology', 'Biology', 'Biology', { stream: 'Science', chapterCount: 19 }),
  book(11, 'kebt1', 'biology', 'Biotechnology', 'Biotechnology', { stream: 'Science', chapterCount: 12 }),
  book(11, 'kecs1', 'computer-science', 'Computer Science', 'Computer Science', { stream: 'Science', chapterCount: 11 }),
  book(11, 'keip1', 'computer-science', 'Informatics Practices', 'Informatics Practices', { stream: 'Science', chapterCount: 8 }),
  // Commerce
  book(11, 'keac1', 'mathematics', 'Accountancy', 'Financial Accounting Part I', { stream: 'Commerce', part: 1, chapterCount: 7 }),
  book(11, 'keac2', 'mathematics', 'Accountancy', 'Accountancy Part II', { stream: 'Commerce', part: 2, chapterCount: 2 }),
  book(11, 'kebs1', 'social-studies', 'Business Studies', 'Business Studies', { stream: 'Commerce', chapterCount: 11 }),
  book(11, 'keec1', 'social-studies', 'Economics', 'Indian Economic Development', { stream: 'Commerce', chapterCount: 8 }),
  book(11, 'kest1', 'mathematics', 'Statistics', 'Statistics for Economics', { stream: 'Commerce', chapterCount: 8 }),
  // Humanities
  book(11, 'kegy1', 'social-studies', 'Geography', 'Indian Physical Environment', { stream: 'Humanities', part: 1, chapterCount: 6 }),
  book(11, 'kegy2', 'social-studies', 'Geography', 'Fundamentals of Physical Geography', { stream: 'Humanities', part: 2, chapterCount: 14 }),
  book(11, 'kegy3', 'social-studies', 'Geography', 'Practical Work in Geography Part I', { stream: 'Humanities', part: 3, chapterCount: 6 }),
  book(11, 'kehs1', 'social-studies', 'History', 'Themes in World History', { stream: 'Humanities', chapterCount: 7 }),
  book(11, 'keps1', 'social-studies', 'Political Science', 'Political Theory', { stream: 'Humanities', part: 1, chapterCount: 8 }),
  book(11, 'keps2', 'social-studies', 'Political Science', 'Indian Constitution at Work', { stream: 'Humanities', part: 2, chapterCount: 10 }),
  book(11, 'kepy1', 'social-studies', 'Psychology', 'Introduction to Psychology', { stream: 'Humanities', chapterCount: 8 }),
  book(11, 'kesy1', 'social-studies', 'Sociology', 'Introducing Sociology', { stream: 'Humanities', part: 1, chapterCount: 5 }),
  book(11, 'kesy2', 'social-studies', 'Sociology', 'Understanding Society', { stream: 'Humanities', part: 2, chapterCount: 5 }),
  // Languages
  book(11, 'kehb1', 'english', 'English', 'Hornbill', { stream: 'Core', part: 1, chapterCount: 6 }),
  book(11, 'kesp1', 'english', 'English', 'Snapshots (Supplementary Reader)', { stream: 'Core', part: 2, chapterCount: 5 }),
  book(11, 'keww1', 'english', 'English', 'Woven Words', { stream: 'Core', part: 3, chapterCount: 24 }),
  book(11, 'khar1', 'english', 'Hindi', 'Aaroh', { medium: 'Hindi', stream: 'Core', part: 1, chapterCount: 16 }),
  book(11, 'khvt1', 'english', 'Hindi', 'Vitan', { medium: 'Hindi', stream: 'Core', part: 2, chapterCount: 3 }),
  book(11, 'khat1', 'english', 'Hindi', 'Antra', { medium: 'Hindi', stream: 'Core', part: 3, chapterCount: 18 }),
  book(11, 'khan1', 'english', 'Hindi', 'Antral', { medium: 'Hindi', stream: 'Core', part: 4, chapterCount: 3 }),

  // ==================== CLASS 12 (Rationalised) ====================
  // Science
  book(12, 'leph1', 'physics', 'Physics', 'Physics Part I', { stream: 'Science', part: 1, chapterCount: 8 }),
  book(12, 'leph2', 'physics', 'Physics', 'Physics Part II', { stream: 'Science', part: 2, chapterCount: 6 }),
  book(12, 'lech1', 'chemistry', 'Chemistry', 'Chemistry Part I', { stream: 'Science', part: 1, chapterCount: 5 }),
  book(12, 'lech2', 'chemistry', 'Chemistry', 'Chemistry Part II', { stream: 'Science', part: 2, chapterCount: 5 }),
  book(12, 'lemh1', 'mathematics', 'Mathematics', 'Mathematics Part I', { stream: 'Science', part: 1, chapterCount: 6 }),
  book(12, 'lemh2', 'mathematics', 'Mathematics', 'Mathematics Part II', { stream: 'Science', part: 2, chapterCount: 7 }),
  book(12, 'lebo1', 'biology', 'Biology', 'Biology', { stream: 'Science', chapterCount: 13 }),
  book(12, 'lecs1', 'computer-science', 'Computer Science', 'Computer Science', { stream: 'Science', chapterCount: 13 }),
  book(12, 'leip1', 'computer-science', 'Informatics Practices', 'Informatics Practices', { stream: 'Science', chapterCount: 7 }),
  // Commerce
  book(12, 'leac1', 'mathematics', 'Accountancy', 'Accountancy Part I', { stream: 'Commerce', part: 1, chapterCount: 4 }),
  book(12, 'leac2', 'mathematics', 'Accountancy', 'Accountancy Part II', { stream: 'Commerce', part: 2, chapterCount: 6 }),
  book(12, 'lebs1', 'social-studies', 'Business Studies', 'Business Studies Part I', { stream: 'Commerce', part: 1, chapterCount: 8 }),
  book(12, 'lebs2', 'social-studies', 'Business Studies', 'Business Studies Part II', { stream: 'Commerce', part: 2, chapterCount: 3 }),
  book(12, 'leec1', 'social-studies', 'Economics', 'Introductory Macroeconomics', { stream: 'Commerce', part: 1, chapterCount: 6 }),
  book(12, 'leec2', 'social-studies', 'Economics', 'Introductory Microeconomics', { stream: 'Commerce', part: 2, chapterCount: 5 }),
  // Humanities
  book(12, 'legy1', 'social-studies', 'Geography', 'Fundamentals of Human Geography', { stream: 'Humanities', part: 1, chapterCount: 8 }),
  book(12, 'legy2', 'social-studies', 'Geography', 'India: People and Economy', { stream: 'Humanities', part: 2, chapterCount: 9 }),
  book(12, 'legy3', 'social-studies', 'Geography', 'Practical Work in Geography Part II', { stream: 'Humanities', part: 3, chapterCount: 4 }),
  book(12, 'lehs1', 'social-studies', 'History', 'Themes in Indian History Part I', { stream: 'Humanities', part: 1, chapterCount: 4 }),
  book(12, 'lehs2', 'social-studies', 'History', 'Themes in Indian History Part II', { stream: 'Humanities', part: 2, chapterCount: 4 }),
  book(12, 'lehs3', 'social-studies', 'History', 'Themes in Indian History Part III', { stream: 'Humanities', part: 3, chapterCount: 4 }),
  book(12, 'leps1', 'social-studies', 'Political Science', 'Contemporary World Politics', { stream: 'Humanities', part: 1, chapterCount: 7 }),
  book(12, 'leps2', 'social-studies', 'Political Science', 'Politics in India Since Independence', { stream: 'Humanities', part: 2, chapterCount: 8 }),
  book(12, 'lepy1', 'social-studies', 'Psychology', 'Psychology', { stream: 'Humanities', chapterCount: 7 }),
  book(12, 'lesy1', 'social-studies', 'Sociology', 'Indian Society', { stream: 'Humanities', part: 1, chapterCount: 6 }),
  book(12, 'lesy2', 'social-studies', 'Sociology', 'Social Change and Development in India', { stream: 'Humanities', part: 2, chapterCount: 6 }),
  // Languages
  book(12, 'lefl1', 'english', 'English', 'Flamingo', { stream: 'Core', part: 1, chapterCount: 13 }),
  book(12, 'levt1', 'english', 'English', 'Vistas (Supplementary Reader)', { stream: 'Core', part: 2, chapterCount: 6 }),
  book(12, 'lekl1', 'english', 'English', 'Kaleidoscope', { stream: 'Core', part: 3, chapterCount: 21 }),
  book(12, 'lhar1', 'english', 'Hindi', 'Aaroh - II', { medium: 'Hindi', stream: 'Core', part: 1, chapterCount: 15 }),
  book(12, 'lhvt1', 'english', 'Hindi', 'Vitan - II', { medium: 'Hindi', stream: 'Core', part: 2, chapterCount: 3 }),
  book(12, 'lhat1', 'english', 'Hindi', 'Antra - II', { medium: 'Hindi', stream: 'Core', part: 3, chapterCount: 21 }),
  book(12, 'lhan1', 'english', 'Hindi', 'Antral - II', { medium: 'Hindi', stream: 'Core', part: 4, chapterCount: 3 }),
];

export const NCERT_CATALOG_MAP = new Map<string, NcertBookEntry>(
  NCERT_CATALOG.map((b) => [b.code, b])
);

export function getNcertBooksByClass(standard: number): NcertBookEntry[] {
  return NCERT_CATALOG.filter((b) => b.standard === standard);
}
