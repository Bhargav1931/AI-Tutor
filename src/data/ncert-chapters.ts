/**
 * Official NCERT Class 1–12 chapter index metadata (public Table of Contents only).
 *
 * Per NCERT's copyright notice on ncert.nic.in, this file contains NO copyrighted
 * textbook body text — strictly public chapter numbers, official chapter titles,
 * unit labels, deterministic links back to ncert.nic.in, and cross-links to
 * Bookspark's original curated study chapters.
 *
 * Editions covered:
 * - Classes 1–8: NCF-FS / NCF-SE (Mridang, Joyful Mathematics, Santoor, Maths Mela,
 *   Our Wondrous World, Curiosity, Ganita Prakash, Exploring Society, Poorvi, Kaushal Bodh,
 *   Sarangi, Veena, Malhar, Deepakam)
 * - Classes 9–12: Rationalised NCERT textbooks (matching book codes in ncert-catalog.ts)
 */

import type { SubjectSlug, TextbookChapter } from '@/types';
import { NCERT_CATALOG, NCERT_CATALOG_MAP, type NcertBookEntry } from './ncert-catalog';

export interface NcertChapterEntry {
  /** Unique deterministic short key, e.g. "jesc1-01" */
  id: string;
  /** Database primary key in public.ncert_chapters, matching scripts/ingest-ncert.py */
  dbId: string;
  bookCode: string;
  bookTitle: string;
  standard: number;
  subjectSlug: SubjectSlug;
  ncertSubject: string;
  medium: NcertBookEntry['medium'];
  stream?: NcertBookEntry['stream'];
  edition: NcertBookEntry['edition'];
  /** 1-based file index inside NCERT's PDF server (e.g. 1 -> keph201.pdf) */
  fileIndex: number;
  /** Printed chapter number (may continue from Part I, e.g. Ch. 8 in keph2) */
  chapterNumber: number;
  /** Official chapter/unit title, or "Chapter N" / "Unit N" when untitled in index */
  title: string;
  /** Whether a specific verified chapter title is listed (vs generic "Chapter N") */
  isTitled: boolean;
  /** Optional unit or theme label */
  unit?: string;
  /** Optional short label prefix ("Ch.", "Unit", "Theme", "Project") */
  labelKind: 'Ch.' | 'Unit' | 'Theme' | 'Project';
  /** Direct official chapter PDF on ncert.nic.in */
  pdfUrl: string;
  /** Official NCERT interactive viewer page */
  portalUrl: string;
  /** Optional matching Bookspark original curated study chapter ID */
  curatedChapterId?: string;
}

export interface NcertBookWithChapters extends NcertBookEntry {
  prelimsUrl: string;
  chapters: NcertChapterEntry[];
  curatedMatchCount: number;
}

type ChapterSpec = string | { t: string; u?: string };

interface BookChapterMeta {
  /** Printed number of fileIndex 1 (default 1; e.g. 8 for Class 11 Physics Part II) */
  start?: number;
  kind?: NcertChapterEntry['labelKind'];
  items: ChapterSpec[];
}

const u = (t: string, unit: string): ChapterSpec => ({ t, u: unit });

/**
 * Verified official chapter titles keyed by NCERT book code.
 * Every array length MUST match `chapterCount` in `src/data/ncert-catalog.ts`.
 */
const BOOK_CHAPTERS: Record<string, BookChapterMeta> = {
  // ==================== CLASS 1 ====================
  aemr1: {
    items: [
      u('Two Little Hands', 'Unit 1 · My Family and Me'),
      u('Greetings', 'Unit 1 · My Family and Me'),
      u('Picture Time', 'Unit 2 · Life Around Us'),
      u('The Cap-seller and the Monkeys', 'Unit 2 · Life Around Us'),
      u('A Farm', 'Unit 2 · Life Around Us'),
      u('Fun with Pictures', 'Unit 3 · Food'),
      u('The Food We Eat', 'Unit 3 · Food'),
      u('The Four Seasons', 'Unit 4 · Seasons'),
      u("Anandi's Rainbow", 'Unit 4 · Seasons'),
    ],
  },
  aejm1: {
    items: [
      'Finding the Furry Cat! (Pre-number Concepts)',
      'What is Long? What is Round? (Shapes)',
      'Mango Treat (Numbers 1 to 9)',
      'Making 10 (Numbers 10 to 20)',
      'How Many? (Addition & Subtraction of Single-Digit Numbers)',
      'Vegetable Farm (Addition & Subtraction up to 20)',
      "Lina's Family (Measurement)",
      'Fun with Numbers (Numbers 21 to 99)',
      'Utsav (Patterns)',
      'How Do I Spend My Day? (Time)',
      'How Many Times? (Multiplication)',
      'How Much Can We Spend? (Money)',
      'So Many Toys (Data Handling)',
    ],
  },

  // ==================== CLASS 2 ====================
  bemr1: {
    items: [
      u('My Bicycle', 'Unit 1 · Fun with Friends'),
      u('Picture Reading', 'Unit 1 · Fun with Friends'),
      u('It Is Fun', 'Unit 2 · Welcome to My World'),
      u('Seeing without Seeing', 'Unit 2 · Welcome to My World'),
      u('Come Back Soon', 'Unit 3 · Going Places'),
      u('Between Home and School', 'Unit 3 · Going Places'),
      u('This Is My Town', 'Unit 3 · Going Places'),
      u('A Show of Clouds', 'Unit 4 · Life Around Us'),
      u('My Name', 'Unit 4 · Life Around Us'),
      u('The Crow', 'Unit 4 · Life Around Us'),
      u('The Smart Monkey', 'Unit 4 · Life Around Us'),
      u('Little Drops of Water', 'Unit 5 · Harmony'),
      u('We Are All Indians', 'Unit 5 · Harmony'),
    ],
  },
  bejm1: {
    items: [
      'A Day at the Beach (Counting in Groups)',
      'Shapes Around Us (3D Shapes)',
      'Fun with Numbers (Numbers 1 to 100)',
      'Shadow Story (Togalu) (2D Shapes)',
      'Playing with Lines (Orientations of a Line)',
      'Decoration for Festival (Addition & Subtraction)',
      "Rani's Gift (Measurement)",
      'Grouping and Sharing (Multiplication & Division)',
      'Which Season Is It? (Measurement of Time)',
      'Fun at the Fair (Money)',
      'Data Handling',
    ],
  },

  // ==================== CLASS 3 ====================
  cesa1: {
    items: [
      u('Colours', 'Unit 1 · Fun with Friends'),
      u('Badal and Moti', 'Unit 1 · Fun with Friends'),
      u('Best Friends', 'Unit 1 · Fun with Friends'),
      u('Out in the Garden', 'Unit 2 · Toys and Games'),
      u('Talking Toys', 'Unit 2 · Toys and Games'),
      u('Paper Boats', 'Unit 2 · Toys and Games'),
      u('The Big Laddoo', 'Unit 3 · Good Food'),
      u('Thank God', 'Unit 3 · Good Food'),
      u("Madhu's Wish", 'Unit 3 · Good Food'),
      u('Night', 'Unit 4 · The Sky'),
      u('Chanda Mama Counts the Stars', 'Unit 4 · The Sky'),
      u('Chandrayaan', 'Unit 4 · The Sky'),
    ],
  },
  cemm1: {
    items: [
      "What's in a Name?",
      'Toy Joy',
      'Double Century',
      'Vacation with My Nani Maa',
      'Fun with Shapes',
      'House of Hundreds – I',
      'Raksha Bandhan',
      'Fair Share',
      'House of Hundreds – II',
      'Fun at Class Party!',
      'Filling and Lifting',
      'Give and Take',
      'Time Goes On',
      'The Surajkund Fair',
    ],
  },
  ceww1: {
    items: [
      u('Family and Friends', 'Unit 1 · Our Families and Communities'),
      u('Going to the Mela', 'Unit 1 · Our Families and Communities'),
      u('Celebrating Festivals', 'Unit 1 · Our Families and Communities'),
      u('Getting to Know Plants', 'Unit 2 · Life Around Us'),
      u('Plants and Animals Live Together', 'Unit 2 · Life Around Us'),
      u('Living in Harmony', 'Unit 2 · Life Around Us'),
      u('Water — A Precious Gift', 'Unit 3 · Gifts of Nature'),
      u('Food We Eat', 'Unit 3 · Gifts of Nature'),
      u('Staying Healthy and Happy', 'Unit 3 · Gifts of Nature'),
      u('This World of Things', 'Unit 4 · Things Around Us'),
      u('Making Things', 'Unit 4 · Things Around Us'),
      u('Taking Charge of Waste', 'Unit 4 · Things Around Us'),
    ],
  },

  // ==================== CLASS 4 ====================
  desa1: {
    items: [
      u('Together We Can', 'Unit 1 · My Land'),
      u('The Tinkling Bells', 'Unit 1 · My Land'),
      u('Be Smart, Be Safe', 'Unit 1 · My Land'),
      u('One Thing at a Time', 'Unit 2 · My Beautiful World'),
      u('The Old Stag', 'Unit 2 · My Beautiful World'),
      u('Braille', 'Unit 2 · My Beautiful World'),
      u('Fit Body, Fit Mind, Fit Nation', 'Unit 3 · Fun with Games'),
      u('The Lagori Champions', 'Unit 3 · Fun with Games'),
      u('Hekko', 'Unit 3 · Fun with Games'),
      u('The Swing', 'Unit 4 · Up High'),
      u('A Journey to the Magical Mountains', 'Unit 4 · Up High'),
      u('Maheshwar', 'Unit 4 · Up High'),
    ],
  },
  demm1: {
    items: [
      'Shapes Around Us',
      'Hide and Seek',
      'Pattern Around Us',
      'Thousands Around Us',
      'Sharing and Measuring',
      'Measuring Length',
      'The Cleanest Village',
      'Weigh It, Pour It',
      'Equal Groups',
      'Elephants, Tigers, and Leopards',
      'Fun with Symmetry',
      'Ticking Clocks and Turning Calendar',
      'The Transport Museum',
      'Data Handling',
    ],
  },
  deev1: {
    items: [
      u('Living Together', 'Unit 1 · Our Community'),
      u('Exploring Our Neighbourhood', 'Unit 1 · Our Community'),
      u('Nature Trail', 'Unit 2 · Life Around Us'),
      u('Growing up with Nature', 'Unit 2 · Life Around Us'),
      u('Food for Health', 'Unit 3 · Health and Well-being'),
      u('Happy and Healthy Living', 'Unit 3 · Health and Well-being'),
      u('How Things Work', 'Unit 4 · Things Around Us'),
      u('How Things Are Made', 'Unit 4 · Things Around Us'),
      u('Different Lands, Different Lives', 'Unit 5 · Our Environment'),
      u('Our Sky', 'Unit 5 · Our Environment'),
    ],
  },

  // ==================== CLASS 5 ====================
  eesa1: {
    items: [
      u("Papa's Spectacles", "Unit 1 · Let's Have Fun"),
      u('Gone with the Scooter', "Unit 1 · Let's Have Fun"),
      u('The Rainbow', 'Unit 2 · My Colourful World'),
      u('The Wise Parrot', 'Unit 2 · My Colourful World'),
      u('The Frog', 'Unit 3 · Water'),
      u('What a Tank!', 'Unit 3 · Water'),
      u('Gilli Danda', 'Unit 4 · Ups and Downs'),
      u('The Decision of the Panchayat', 'Unit 4 · Ups and Downs'),
      u('Vocation', 'Unit 5 · Work Is Worship'),
      u('Glass Bangles', 'Unit 5 · Work Is Worship'),
    ],
  },
  eemm1: {
    items: [
      'We the Travellers – I',
      'Fractions',
      'Angles as Turns',
      'We the Travellers – II',
      'Far and Near',
      'The Dairy Farm',
      'Shapes and Patterns',
      'Weight and Capacity',
      'Coconut Farm',
      'Symmetrical Designs',
      "Grandmother's Quilt",
      'Racing Seconds',
      'Animal Jumps',
      'Maps and Locations',
      'Data Through Pictures',
    ],
  },
  eeev1: {
    items: [
      u('Water — The Essence of Life', 'Unit 1 · Life Around Us'),
      u('Journey of a River', 'Unit 1 · Life Around Us'),
      u('The Mystery of Food', 'Unit 2 · Health and Well-being'),
      u('Our School — A Happy Place', 'Unit 2 · Health and Well-being'),
      u('Our Vibrant Country', 'Unit 3 · Incredible India'),
      u('Some Unique Places', 'Unit 3 · Incredible India'),
      u('Energy — How Things Work', 'Unit 4 · Things Around Us'),
      u('Clothes — How They Are Made', 'Unit 4 · Things Around Us'),
      u('Rhythms of Nature', 'Unit 5 · Our Amazing Planet'),
      u('Earth — Our Shared Home', 'Unit 5 · Our Amazing Planet'),
    ],
  },

  // ==================== CLASS 6 ====================
  fecu1: {
    items: [
      'The Wonderful World of Science',
      'Diversity in the Living World',
      'Mindful Eating: A Path to a Healthy Body',
      'Exploring Magnets',
      'Measurement of Length and Motion',
      'Materials Around Us',
      'Temperature and Its Measurement',
      'A Journey through States of Water',
      'Methods of Separation in Everyday Life',
      'Living Creatures: Exploring Their Characteristics',
      "Nature's Treasures",
      'Beyond Earth',
    ],
  },
  fegp1: {
    items: [
      'Patterns in Mathematics',
      'Lines and Angles',
      'Number Play',
      'Data Handling and Presentation',
      'Prime Time',
      'Perimeter and Area',
      'Fractions',
      'Playing with Constructions',
      'Symmetry',
      'The Other Side of Zero',
    ],
  },
  fees1: {
    items: [
      u('Locating Places on the Earth', 'Theme A · India and the World'),
      u('Oceans and Continents', 'Theme A · India and the World'),
      u('Landforms and Life', 'Theme A · India and the World'),
      u('Timeline and Sources of History', 'Theme B · Tapestry of the Past'),
      u('India, That Is Bharat', 'Theme B · Tapestry of the Past'),
      u('The Beginnings of Indian Civilisation', 'Theme B · Tapestry of the Past'),
      u("India's Cultural Roots", 'Theme C · Cultural Heritage'),
      u("Unity in Diversity, or 'Many in the One'", 'Theme C · Cultural Heritage'),
      u('Family and Community', 'Theme D · Governance and Democracy'),
      u('Grassroots Democracy – Part 1: Governance', 'Theme D · Governance and Democracy'),
      u('Grassroots Democracy – Part 2: Local Government in Rural Areas', 'Theme D · Governance and Democracy'),
      u('Grassroots Democracy – Part 3: Local Government in Urban Areas', 'Theme D · Governance and Democracy'),
      u('The Value of Work', 'Theme E · Economic Life Around Us'),
      u('Economic Activities Around Us', 'Theme E · Economic Life Around Us'),
    ],
  },
  fepr1: {
    kind: 'Unit',
    items: [
      'Fables and Folk Tales',
      'Friendship',
      'Nurturing Nature',
      'Sports and Wellness',
      'Culture and Tradition',
    ],
  },

  // ==================== CLASS 7 ====================
  gecu1: {
    items: [
      'The Ever-Evolving World of Science',
      'Exploring Substances: Acidic, Basic, and Neutral',
      'Electricity: Circuits and Their Components',
      'The World of Metals and Non-metals',
      'Changes Around Us: Physical and Chemical',
      'Adolescence: A Stage of Growth and Change',
      'Heat Transfer in Nature',
      'Measurement of Time and Motion',
      'Life Processes in Animals',
      'Life Processes in Plants',
      'Light: Shadows and Reflections',
      'Earth, Moon, and the Sun',
    ],
  },
  gegp1: {
    items: [
      'Large Numbers Around Us',
      'Arithmetic Expressions',
      'A Peek Beyond the Point',
      'Expressions using Letter-Numbers',
      'Parallel and Intersecting Lines',
      'Number Play',
      'A Tale of Three Intersecting Lines',
      'Working with Fractions',
    ],
  },
  gegp2: {
    items: [
      'Geometric Twins',
      'Operations with Integers',
      'Finding Common Ground',
      'Another Peek Beyond the Point',
      'Connecting the Dots…',
      'Constructions and Tilings',
      'Finding the Unknown',
    ],
  },
  gees1: {
    items: [
      u('Geographical Diversity of India', 'Theme A · India and the World'),
      u('Understanding the Weather', 'Theme A · India and the World'),
      u('Climates of India', 'Theme A · India and the World'),
      u('New Beginnings: Cities and States', 'Theme B · Tapestry of the Past'),
      u('The Rise of Empires', 'Theme B · Tapestry of the Past'),
      u('The Age of Reorganisation', 'Theme B · Tapestry of the Past'),
      u('The Gupta Era: An Age of Tireless Creativity', 'Theme B · Tapestry of the Past'),
      u('How the Land Becomes Sacred', 'Theme C · Cultural Heritage'),
      u('From the Rulers to the Ruled: Types of Governments', 'Theme D · Governance and Democracy'),
      u('The Constitution of India — An Introduction', 'Theme D · Governance and Democracy'),
      u('From Barter to Money', 'Theme E · Economic Life Around Us'),
      u('Understanding Markets', 'Theme E · Economic Life Around Us'),
    ],
  },
  gees2: {
    items: [
      u('The Story of Indian Farming', 'Theme A · India and the World'),
      u('India and Her Neighbours', 'Theme A · India and the World'),
      u('Empires and Kingdoms: 6th to 10th Centuries', 'Theme B · Tapestry of the Past'),
      u('Turning Tides: 11th and 12th Centuries', 'Theme B · Tapestry of the Past'),
      u('India, a Home to Many', 'Theme C · Cultural Heritage'),
      u('The State, the Government, and You', 'Theme D · Governance and Democracy'),
      u("Infrastructure: Engine of India's Development", 'Theme E · Economic Life Around Us'),
      u('Banks and the Magic of Finance', 'Theme E · Economic Life Around Us'),
    ],
  },
  gepr1: {
    kind: 'Unit',
    items: [
      'Learning Together',
      'Wit and Humour',
      'Dreams and Discoveries',
      'Travel and Adventure',
      'Bravehearts',
    ],
  },

  // ==================== CLASS 8 ====================
  hecu1: {
    items: [
      'Exploring the Investigative World of Science',
      'The Invisible Living World: Beyond Our Naked Eye',
      'Health: The Ultimate Treasure',
      'Electricity: Magnetic and Heating Effects',
      'Exploring Forces',
      'Pressure, Winds, Storms, and Cyclones',
      'Particulate Nature of Matter',
      'Nature of Matter: Elements, Compounds, and Mixtures',
      'The Amazing World of Solutes, Solvents, and Solutions',
      'Light: Mirrors and Lenses',
      'Keeping Time with the Skies',
      'How Nature Works in Harmony',
      'Our Home: Earth, a Unique Life Sustaining Planet',
    ],
  },
  hegp1: {
    items: [
      'A Square and a Cube',
      'Power Play',
      'A Story of Numbers',
      'Quadrilaterals',
      'Number Play',
      'We Distribute, Yet Things Multiply',
      'Proportional Reasoning – 1',
    ],
  },
  hegp2: {
    items: [
      'Fractions in Disguise',
      'The Baudhayana–Pythagoras Theorem',
      'Proportional Reasoning – 2',
      'Exploring Some Geometric Themes',
      'Tales by Dots and Lines',
      'Algebra Play',
      'Area',
    ],
  },
  hees1: {
    items: [
      u('Natural Resources and Their Use', 'Theme A · India and the World'),
      u("Reshaping India's Political Map", 'Theme B · Tapestry of the Past'),
      u('The Rise of the Marathas', 'Theme B · Tapestry of the Past'),
      u('The Colonial Era in India', 'Theme B · Tapestry of the Past'),
      u("Universal Franchise and India's Electoral System", 'Theme D · Governance and Democracy'),
      u('The Parliamentary System: Legislature and Executive', 'Theme D · Governance and Democracy'),
      u('Factors of Production', 'Theme E · Economic Life Around Us'),
    ],
  },
  hees2: {
    items: [
      u('World Geography: Some Glimpses', 'Theme A · India and the World'),
      u("India's Long Road to Independence", 'Theme B · Tapestry of the Past'),
      u('A Journey Through Indian Architecture', 'Theme C · Cultural Heritage'),
      u('The Role of the Judiciary in Society', 'Theme D · Governance and Democracy'),
      u('Citizenship: Rights and Duties', 'Theme D · Governance and Democracy'),
      u('Dynamics of Population', 'Theme E · Economic Life Around Us'),
      u("India's Urban Landscape", 'Theme E · Economic Life Around Us'),
      u('Cultural Currents: 13th to 17th Centuries', 'Theme C · Cultural Heritage'),
    ],
  },
  hepr1: {
    kind: 'Unit',
    items: [
      'Wit and Wisdom',
      'Values and Dispositions',
      'Mystery and Magic',
      'Environment',
      'Science and Curiosity',
    ],
  },

  // ==================== CLASS 9 ====================
  iesc1: {
    items: [
      'Matter in Our Surroundings',
      'Is Matter Around Us Pure?',
      'Atoms and Molecules',
      'Structure of the Atom',
      'The Fundamental Unit of Life',
      'Tissues',
      'Motion',
      'Force and Laws of Motion',
      'Gravitation',
      'Work and Energy',
      'Sound',
      'Improvement in Food Resources',
    ],
  },
  iemh1: {
    items: [
      'Number Systems',
      'Polynomials',
      'Coordinate Geometry',
      'Linear Equations in Two Variables',
      "Introduction to Euclid's Geometry",
      'Lines and Angles',
      'Triangles',
      'Quadrilaterals',
      'Circles',
      "Heron's Formula",
      'Surface Areas and Volumes',
      'Statistics',
    ],
  },
  iess1: {
    items: [
      'India – Size and Location',
      'Physical Features of India',
      'Drainage',
      'Climate',
      'Natural Vegetation and Wildlife',
      'Population',
    ],
  },
  iess2: {
    items: [
      'The Story of Village Palampur',
      'People as Resource',
      'Poverty as a Challenge',
      'Food Security in India',
    ],
  },
  iess3: {
    items: [
      'The French Revolution',
      'Socialism in Europe and the Russian Revolution',
      'Nazism and the Rise of Hitler',
      'Forest Society and Colonialism',
      'Pastoralists in the Modern World',
    ],
  },
  iess4: {
    items: [
      'What Is Democracy? Why Democracy?',
      'Constitutional Design',
      'Electoral Politics',
      'Working of Institutions',
      'Democratic Rights',
    ],
  },
  iebe1: {
    items: [
      'The Fun They Had',
      'The Sound of Music',
      'The Little Girl',
      'A Truly Beautiful Mind',
      'The Snake and the Mirror',
      'My Childhood',
      'Reach for the Top',
      'Kathmandu',
      'If I Were You',
    ],
  },
  iemo1: {
    items: [
      'The Lost Child',
      'The Adventures of Toto',
      'Iswaran the Storyteller',
      'In the Kingdom of Fools',
      'The Happy Prince',
      'Weathering the Storm in Ersama',
      'The Last Leaf',
      'A House Is Not a Home',
      'The Beggar',
    ],
  },

  // ==================== CLASS 10 ====================
  jesc1: {
    items: [
      'Chemical Reactions and Equations',
      'Acids, Bases and Salts',
      'Metals and Non-metals',
      'Carbon and Its Compounds',
      'Life Processes',
      'Control and Coordination',
      'How Do Organisms Reproduce?',
      'Heredity',
      'Light – Reflection and Refraction',
      'The Human Eye and the Colourful World',
      'Electricity',
      'Magnetic Effects of Electric Current',
      'Our Environment',
    ],
  },
  jemh1: {
    items: [
      'Real Numbers',
      'Polynomials',
      'Pair of Linear Equations in Two Variables',
      'Quadratic Equations',
      'Arithmetic Progressions',
      'Triangles',
      'Coordinate Geometry',
      'Introduction to Trigonometry',
      'Some Applications of Trigonometry',
      'Circles',
      'Areas Related to Circles',
      'Surface Areas and Volumes',
      'Statistics',
      'Probability',
    ],
  },
  jess1: {
    items: [
      'Resources and Development',
      'Forest and Wildlife Resources',
      'Water Resources',
      'Agriculture',
      'Minerals and Energy Resources',
      'Manufacturing Industries',
      'Lifelines of National Economy',
    ],
  },
  jess2: {
    items: [
      'Development',
      'Sectors of the Indian Economy',
      'Money and Credit',
      'Globalisation and the Indian Economy',
      'Consumer Rights',
    ],
  },
  jess3: {
    items: [
      'The Rise of Nationalism in Europe',
      'Nationalism in India',
      'The Making of a Global World',
      'The Age of Industrialisation',
      'Print Culture and the Modern World',
    ],
  },
  jess4: {
    items: [
      'Power-sharing',
      'Federalism',
      'Gender, Religion and Caste',
      'Political Parties',
      'Outcomes of Democracy',
    ],
  },
  jeff1: {
    items: [
      'A Letter to God',
      'Nelson Mandela: Long Walk to Freedom',
      'Two Stories about Flying',
      'From the Diary of Anne Frank',
      'Glimpses of India',
      'Mijbil the Otter',
      'Madam Rides the Bus',
      'The Sermon at Benares',
      'The Proposal',
    ],
  },
  jefp1: {
    items: [
      'A Triumph of Surgery',
      "The Thief's Story",
      'The Midnight Visitor',
      'A Question of Trust',
      'Footprints without Feet',
      'The Making of a Scientist',
      'The Necklace',
      'Bholi',
      'The Book That Saved the Earth',
    ],
  },

  // ==================== CLASS 11 ====================
  keph1: {
    items: [
      'Units and Measurements',
      'Motion in a Straight Line',
      'Motion in a Plane',
      'Laws of Motion',
      'Work, Energy and Power',
      'System of Particles and Rotational Motion',
      'Gravitation',
    ],
  },
  keph2: {
    start: 8,
    items: [
      'Mechanical Properties of Solids',
      'Mechanical Properties of Fluids',
      'Thermal Properties of Matter',
      'Thermodynamics',
      'Kinetic Theory',
      'Oscillations',
      'Waves',
    ],
  },
  kech1: {
    items: [
      'Some Basic Concepts of Chemistry',
      'Structure of Atom',
      'Classification of Elements and Periodicity in Properties',
      'Chemical Bonding and Molecular Structure',
      'Thermodynamics',
      'Equilibrium',
    ],
  },
  kech2: {
    start: 7,
    items: [
      'Redox Reactions',
      'Organic Chemistry – Some Basic Principles and Techniques',
      'Hydrocarbons',
    ],
  },
  kemh1: {
    items: [
      'Sets',
      'Relations and Functions',
      'Trigonometric Functions',
      'Complex Numbers and Quadratic Equations',
      'Linear Inequalities',
      'Permutations and Combinations',
      'Binomial Theorem',
      'Sequences and Series',
      'Straight Lines',
      'Conic Sections',
      'Introduction to Three Dimensional Geometry',
      'Limits and Derivatives',
      'Statistics',
      'Probability',
    ],
  },
  kebo1: {
    items: [
      'The Living World',
      'Biological Classification',
      'Plant Kingdom',
      'Animal Kingdom',
      'Morphology of Flowering Plants',
      'Anatomy of Flowering Plants',
      'Structural Organisation in Animals',
      'Cell: The Unit of Life',
      'Biomolecules',
      'Cell Cycle and Cell Division',
      'Photosynthesis in Higher Plants',
      'Respiration in Plants',
      'Plant Growth and Development',
      'Breathing and Exchange of Gases',
      'Body Fluids and Circulation',
      'Excretory Products and Their Elimination',
      'Locomotion and Movement',
      'Neural Control and Coordination',
      'Chemical Coordination and Integration',
    ],
  },
  kecs1: {
    items: [
      'Computer System',
      'Encoding Schemes and Number System',
      'Emerging Trends',
      'Introduction to Problem Solving',
      'Getting Started with Python',
      'Flow of Control',
      'Functions',
      'Strings',
      'Lists',
      'Tuples and Dictionaries',
      'Societal Impact',
    ],
  },
  keip1: {
    items: [
      'Computer System',
      'Emerging Trends',
      'Brief Overview of Python',
      'Working with Lists and Dictionaries',
      'Understanding Data',
      'Introduction to NumPy',
      'Database Concepts',
      'Introduction to Structured Query Language (SQL)',
    ],
  },
  keac1: {
    items: [
      'Introduction to Accounting',
      'Theory Base of Accounting',
      'Recording of Transactions – I',
      'Recording of Transactions – II',
      'Bank Reconciliation Statement',
      'Trial Balance and Rectification of Errors',
      'Depreciation, Provisions and Reserves',
    ],
  },
  keac2: {
    start: 8,
    items: ['Financial Statements – I', 'Financial Statements – II'],
  },
  kebs1: {
    items: [
      'Business, Trade and Commerce',
      'Forms of Business Organisation',
      'Private, Public and Global Enterprises',
      'Business Services',
      'Emerging Modes of Business',
      'Social Responsibilities of Business and Business Ethics',
      'Formation of a Company',
      'Sources of Business Finance',
      'MSME and Business Entrepreneurship',
      'Internal Trade',
      'International Business',
    ],
  },
  keec1: {
    items: [
      'Indian Economy on the Eve of Independence',
      'Indian Economy 1950–1990',
      'Liberalisation, Privatisation and Globalisation: An Appraisal',
      'Human Capital Formation in India',
      'Rural Development',
      'Employment: Growth, Informalisation and Other Issues',
      'Environment and Sustainable Development',
      'Comparative Development Experiences of India and Its Neighbours',
    ],
  },
  kest1: {
    items: [
      'Introduction',
      'Collection of Data',
      'Organisation of Data',
      'Presentation of Data',
      'Measures of Central Tendency',
      'Correlation',
      'Index Numbers',
      'Use of Statistical Tools',
    ],
  },
  kegy1: {
    items: [
      'India — Location',
      'Structure and Physiography',
      'Drainage System',
      'Climate',
      'Natural Vegetation',
      'Natural Hazards and Disasters',
    ],
  },
  kegy2: {
    items: [
      'Geography as a Discipline',
      'The Origin and Evolution of the Earth',
      'Interior of the Earth',
      'Distribution of Oceans and Continents',
      'Geomorphic Processes',
      'Landforms and Their Evolution',
      'Composition and Structure of Atmosphere',
      'Solar Radiation, Heat Balance and Temperature',
      'Atmospheric Circulation and Weather Systems',
      'Water in the Atmosphere',
      'World Climate and Climate Change',
      'Water (Oceans)',
      'Movements of Ocean Water',
      'Biodiversity and Conservation',
    ],
  },
  kegy3: {
    items: [
      'Introduction to Maps',
      'Map Scale',
      'Latitude, Longitude and Time',
      'Map Projections',
      'Topographical Maps',
      'Introduction to Remote Sensing',
    ],
  },
  kehs1: {
    kind: 'Theme',
    items: [
      'Writing and City Life',
      'An Empire Across Three Continents',
      'Nomadic Empires',
      'The Three Orders',
      'Changing Cultural Traditions',
      'Displacing Indigenous Peoples',
      'Paths to Modernisation',
    ],
  },
  keps1: {
    items: [
      'Political Theory: An Introduction',
      'Freedom',
      'Equality',
      'Social Justice',
      'Rights',
      'Citizenship',
      'Nationalism',
      'Secularism',
    ],
  },
  keps2: {
    items: [
      'Constitution: Why and How?',
      'Rights in the Indian Constitution',
      'Election and Representation',
      'Executive',
      'Legislature',
      'Judiciary',
      'Federalism',
      'Local Governments',
      'Constitution as a Living Document',
      'The Philosophy of the Constitution',
    ],
  },
  kepy1: {
    items: [
      'What Is Psychology?',
      'Methods of Enquiry in Psychology',
      'Human Development',
      'Sensory, Attentional and Perceptual Processes',
      'Learning',
      'Human Memory',
      'Thinking',
      'Motivation and Emotion',
    ],
  },
  kesy1: {
    items: [
      'Sociology and Society',
      'Terms, Concepts and Their Use in Sociology',
      'Understanding Social Institutions',
      'Culture and Socialisation',
      'Doing Sociology: Research Methods',
    ],
  },
  kesy2: {
    items: [
      'Social Structure, Stratification and Social Processes in Society',
      'Social Change and Social Order in Rural and Urban Society',
      'Environment and Society',
      'Introducing Western Sociologists',
      'Indian Sociologists',
    ],
  },
  kehb1: {
    items: [
      'The Portrait of a Lady',
      "We're Not Afraid to Die… if We Can All Be Together",
      'Discovering Tut: The Saga Continues',
      "The Ailing Planet: The Green Movement's Role",
      'The Adventure',
      'Silk Road',
    ],
  },
  kesp1: {
    items: [
      'The Summer of the Beautiful White Horse',
      'The Address',
      "Mother's Day",
      'Birth',
      'The Tale of Melon City',
    ],
  },

  // ==================== CLASS 12 ====================
  leph1: {
    items: [
      'Electric Charges and Fields',
      'Electrostatic Potential and Capacitance',
      'Current Electricity',
      'Moving Charges and Magnetism',
      'Magnetism and Matter',
      'Electromagnetic Induction',
      'Alternating Current',
      'Electromagnetic Waves',
    ],
  },
  leph2: {
    start: 9,
    items: [
      'Ray Optics and Optical Instruments',
      'Wave Optics',
      'Dual Nature of Radiation and Matter',
      'Atoms',
      'Nuclei',
      'Semiconductor Electronics: Materials, Devices and Simple Circuits',
    ],
  },
  lech1: {
    items: [
      'Solutions',
      'Electrochemistry',
      'Chemical Kinetics',
      'The d- and f-Block Elements',
      'Coordination Compounds',
    ],
  },
  lech2: {
    start: 6,
    items: [
      'Haloalkanes and Haloarenes',
      'Alcohols, Phenols and Ethers',
      'Aldehydes, Ketones and Carboxylic Acids',
      'Amines',
      'Biomolecules',
    ],
  },
  lemh1: {
    items: [
      'Relations and Functions',
      'Inverse Trigonometric Functions',
      'Matrices',
      'Determinants',
      'Continuity and Differentiability',
      'Application of Derivatives',
    ],
  },
  lemh2: {
    start: 7,
    items: [
      'Integrals',
      'Application of Integrals',
      'Differential Equations',
      'Vector Algebra',
      'Three Dimensional Geometry',
      'Linear Programming',
      'Probability',
    ],
  },
  lebo1: {
    items: [
      'Sexual Reproduction in Flowering Plants',
      'Human Reproduction',
      'Reproductive Health',
      'Principles of Inheritance and Variation',
      'Molecular Basis of Inheritance',
      'Evolution',
      'Human Health and Disease',
      'Microbes in Human Welfare',
      'Biotechnology: Principles and Processes',
      'Biotechnology and Its Applications',
      'Organisms and Populations',
      'Ecosystem',
      'Biodiversity and Conservation',
    ],
  },
  lecs1: {
    items: [
      'Exception Handling in Python',
      'File Handling in Python',
      'Stack',
      'Queue',
      'Sorting',
      'Searching',
      'Understanding Data',
      'Database Concepts',
      'Structured Query Language (SQL)',
      'Computer Networks',
      'Data Communication',
      'Security Aspects',
      'Project Based Learning',
    ],
  },
  leip1: {
    items: [
      'Querying and SQL Functions',
      'Data Handling Using Pandas – I',
      'Data Handling Using Pandas – II',
      'Plotting Data Using Matplotlib',
      'Internet and Web',
      'Societal Impacts',
      'Project Based Learning',
    ],
  },
  leac1: {
    items: [
      'Accounting for Partnership: Basic Concepts',
      'Reconstitution of a Partnership Firm – Admission of a Partner',
      'Reconstitution of a Partnership Firm – Retirement/Death of a Partner',
      'Dissolution of Partnership Firm',
    ],
  },
  leac2: {
    items: [
      'Accounting for Share Capital',
      'Issue and Redemption of Debentures',
      'Financial Statements of a Company',
      'Analysis of Financial Statements',
      'Accounting Ratios',
      'Cash Flow Statement',
    ],
  },
  lebs1: {
    items: [
      'Nature and Significance of Management',
      'Principles of Management',
      'Business Environment',
      'Planning',
      'Organising',
      'Staffing',
      'Directing',
      'Controlling',
    ],
  },
  lebs2: {
    start: 9,
    items: ['Financial Management', 'Marketing', 'Consumer Protection'],
  },
  leec1: {
    items: [
      'Introduction',
      'National Income Accounting',
      'Money and Banking',
      'Determination of Income and Employment',
      'Government Budget and the Economy',
      'Open Economy Macroeconomics',
    ],
  },
  leec2: {
    items: [
      'Introduction',
      'Theory of Consumer Behaviour',
      'Production and Costs',
      'The Theory of the Firm under Perfect Competition',
      'Market Equilibrium',
    ],
  },
  legy1: {
    items: [
      'Human Geography: Nature and Scope',
      'The World Population: Distribution, Density and Growth',
      'Human Development',
      'Primary Activities',
      'Secondary Activities',
      'Tertiary and Quaternary Activities',
      'Transport and Communication',
      'International Trade',
    ],
  },
  legy2: {
    items: [
      'Population: Distribution, Density, Growth and Composition',
      'Human Settlements',
      'Land Resources and Agriculture',
      'Water Resources',
      'Mineral and Energy Resources',
      'Planning and Sustainable Development in Indian Context',
      'Transport and Communication',
      'International Trade',
      'Geographical Perspective on Selected Issues and Problems',
    ],
  },
  legy3: {
    items: [
      'Data – Its Source and Compilation',
      'Data Processing',
      'Graphical Representation of Data',
      'Spatial Information Technology',
    ],
  },
  lehs1: {
    kind: 'Theme',
    items: [
      'Bricks, Beads and Bones: The Harappan Civilisation',
      'Kings, Farmers and Towns: Early States and Economies',
      'Kinship, Caste and Class: Early Societies',
      'Thinkers, Beliefs and Buildings: Cultural Developments',
    ],
  },
  lehs2: {
    start: 5,
    kind: 'Theme',
    items: [
      'Through the Eyes of Travellers: Perceptions of Society',
      'Bhakti–Sufi Traditions: Changes in Religious Beliefs',
      'An Imperial Capital: Vijayanagara',
      'Peasants, Zamindars and the State',
    ],
  },
  lehs3: {
    start: 9,
    kind: 'Theme',
    items: [
      'Colonialism and the Countryside',
      'Rebels and the Raj: 1857 Revolt and Its Representations',
      'Mahatma Gandhi and the Nationalist Movement',
      'Framing the Constitution: The Beginning of a New Era',
    ],
  },
  leps1: {
    items: [
      'The End of Bipolarity',
      'Contemporary Centres of Power',
      'Contemporary South Asia',
      'International Organisations',
      'Security in the Contemporary World',
      'Environment and Natural Resources',
      'Globalisation',
    ],
  },
  leps2: {
    items: [
      'Challenges of Nation Building',
      'Era of One-Party Dominance',
      'Politics of Planned Development',
      "India's External Relations",
      'Challenges to and Restoration of the Congress System',
      'The Crisis of Democratic Order',
      'Regional Aspirations',
      'Recent Developments in Indian Politics',
    ],
  },
  lepy1: {
    items: [
      'Variations in Psychological Attributes',
      'Self and Personality',
      'Meeting Life Challenges',
      'Psychological Disorders',
      'Therapeutic Approaches',
      'Attitude and Social Cognition',
      'Social Influence and Group Processes',
    ],
  },
  lesy1: {
    items: [
      'Introducing Indian Society',
      'The Demographic Structure of the Indian Society',
      'Social Institutions: Continuity and Change',
      'Patterns of Social Inequality and Exclusion',
      'The Challenges of Cultural Diversity',
      'Suggestions for Project Work',
    ],
  },
  lesy2: {
    items: [
      'Structural Change',
      'Cultural Change',
      'Constitution and Social Change',
      'Change and Development in Rural Society',
      'Change and Development in Industrial Society',
      'Globalisation and Social Change',
    ],
  },
  lefl1: {
    items: [
      u('The Last Lesson', 'Prose'),
      u('Lost Spring', 'Prose'),
      u('Deep Water', 'Prose'),
      u('The Rattrap', 'Prose'),
      u('Indigo', 'Prose'),
      u('Poets and Pancakes', 'Prose'),
      u('The Interview', 'Prose'),
      u('Going Places', 'Prose'),
      u('My Mother at Sixty-six', 'Poetry'),
      u('Keeping Quiet', 'Poetry'),
      u('A Thing of Beauty', 'Poetry'),
      u('A Roadside Stand', 'Poetry'),
      u("Aunt Jennifer's Tigers", 'Poetry'),
    ],
  },
  levt1: {
    items: [
      'The Third Level',
      'The Tiger King',
      'Journey to the End of the Earth',
      'The Enemy',
      'On the Face of It',
      'Memories of Childhood',
    ],
  },
};

/**
 * Direct cross-links from official NCERT chapters (bookCode-fileIndex) to
 * Bookspark's original curated interactive study chapters.
 */
const CURATED_LINK_MAP: Record<string, string> = {
  'aejm1-05': 'c1-math-1',
  'aemr1-01': 'c1-eng-1',
  'bejm1-03': 'c2-math-1',
  'bemr1-03': 'c2-eng-1',
  'ceww1-04': 'c3-sci-1',
  'cemm1-08': 'c3-math-1',
  'ceww1-01': 'c3-soc-1',
  'deev1-03': 'c4-sci-1',
  'deev1-09': 'c4-soc-1',
  'demm1-05': 'c4-math-1',
  'eeev1-03': 'c5-sci-2',
  'eeev1-10': 'c5-sci-1',
  'eemm1-03': 'c5-math-1',
  'fecu1-04': 'c6-sci-2',
  'fecu1-08': 'c4-sci-2',
  'fegp1-10': 'c6-math-1',
  'fees1-06': 'c6-soc-1',
  'gecu1-03': 'c6-sci-2',
  'gecu1-07': 'c7-sci-2',
  'gecu1-10': 'c7-sci-1',
  'gecu1-11': 'c6-sci-1',
  'gegp1-07': 'c7-math-1',
  'gees1-01': 'c7-soc-1',
  'gees1-10': 'c8-soc-1',
  'hecu1-02': 'c8-sci-1',
  'hecu1-05': 'c8-sci-2',
  'hegp2-02': 'c8-math-2',
  'hegp2-06': 'c8-math-1',
  'iesc1-03': 'c9-sci-2',
  'iesc1-08': 'c9-sci-1',
  'iesc1-11': 'c8-sci-3',
  'iemh1-02': 'c9-math-1',
  'iess3-01': 'c9-soc-1',
  'jesc1-05': 'c10-sci-1',
  'jesc1-09': 'c10-sci-3',
  'jesc1-11': 'c10-sci-2',
  'jemh1-04': 'c10-math-1',
  'jemh1-08': 'c10-math-2',
  'jess3-02': 'c10-soc-1',
  'keph1-05': 'c11-phy-1',
  'kech1-02': 'c11-chem-1',
  'kebo1-11': 'c11-bio-1',
  'kemh1-12': 'c11-math-1',
  'leph1-03': 'c12-phy-1',
  'lech1-01': 'c12-chem-1',
  'lebo1-05': 'c12-bio-1',
  'lemh2-01': 'c12-math-1',
};

function defaultKindForBook(book: NcertBookEntry): NcertChapterEntry['labelKind'] {
  if (book.code === 'iewe1' || book.code === 'jewe2') return 'Unit';
  if (book.code === 'fekb1' || book.code === 'gekb1' || book.code === 'hekb1') return 'Project';
  return 'Ch.';
}

function defaultLabelWord(kind: NcertChapterEntry['labelKind']): string {
  if (kind === 'Unit') return 'Unit';
  if (kind === 'Theme') return 'Theme';
  if (kind === 'Project') return 'Project';
  return 'Chapter';
}

function buildChaptersForBook(book: NcertBookEntry): NcertChapterEntry[] {
  const meta = BOOK_CHAPTERS[book.code];
  const start = meta?.start ?? 1;
  const kind = meta?.kind ?? defaultKindForBook(book);
  const out: NcertChapterEntry[] = [];

  for (let i = 1; i <= book.chapterCount; i++) {
    const nn = String(i).padStart(2, '0');
    const id = `${book.code}-${nn}`;
    const chapterNumber = start + (i - 1);
    const spec = meta?.items[i - 1];
    const isTitled = Boolean(spec);
    const title =
      typeof spec === 'string'
        ? spec
        : spec?.t ?? `${defaultLabelWord(kind)} ${chapterNumber}`;
    const unit = typeof spec === 'object' ? spec.u : undefined;

    out.push({
      id,
      dbId: getNcertChapterDbId(book.code, i),
      bookCode: book.code,
      bookTitle: book.title,
      standard: book.standard,
      subjectSlug: book.subjectSlug,
      ncertSubject: book.ncertSubject,
      medium: book.medium,
      stream: book.stream,
      edition: book.edition,
      fileIndex: i,
      chapterNumber,
      title,
      isTitled,
      unit,
      labelKind: kind,
      pdfUrl: `https://ncert.nic.in/textbook/pdf/${book.code}${nn}.pdf`,
      portalUrl: `https://ncert.nic.in/textbook.php?${book.code}=${i}-${book.chapterCount}`,
      curatedChapterId: CURATED_LINK_MAP[id],
    });
  }
  return out;
}

const BOOK_CHAPTERS_CACHE = new Map<string, NcertChapterEntry[]>();
let ALL_CHAPTERS_CACHE: NcertChapterEntry[] | null = null;

export function getBookChapters(bookCode: string): NcertChapterEntry[] {
  const cached = BOOK_CHAPTERS_CACHE.get(bookCode);
  if (cached) return cached;
  const book = NCERT_CATALOG_MAP.get(bookCode);
  if (!book) return [];
  const built = buildChaptersForBook(book);
  BOOK_CHAPTERS_CACHE.set(bookCode, built);
  return built;
}

export function getAllNcertChapters(): NcertChapterEntry[] {
  if (ALL_CHAPTERS_CACHE) return ALL_CHAPTERS_CACHE;
  const all: NcertChapterEntry[] = [];
  for (const book of NCERT_CATALOG) {
    all.push(...getBookChapters(book.code));
  }
  ALL_CHAPTERS_CACHE = all;
  return all;
}

export const NCERT_TOTAL_BOOKS = NCERT_CATALOG.length;
export const NCERT_TOTAL_CHAPTERS = NCERT_CATALOG.reduce((sum, b) => sum + b.chapterCount, 0);
export const NCERT_TITLED_CHAPTERS = Object.values(BOOK_CHAPTERS).reduce(
  (sum, m) => sum + m.items.length,
  0
);

export interface NcertFilterOptions {
  standard?: number | 'all';
  subjectSlug?: SubjectSlug | 'all';
  medium?: NcertBookEntry['medium'] | 'all';
  stream?: NcertBookEntry['stream'] | 'all';
  query?: string;
}

export function getNcertBooksWithChapters(filter: NcertFilterOptions = {}): NcertBookWithChapters[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  const qTokens = q ? q.split(/\s+/).filter((t) => t.length >= 2) : [];

  const result: NcertBookWithChapters[] = [];
  for (const book of NCERT_CATALOG) {
    if (filter.standard && filter.standard !== 'all' && book.standard !== filter.standard) continue;
    if (filter.subjectSlug && filter.subjectSlug !== 'all' && book.subjectSlug !== filter.subjectSlug) continue;
    if (filter.medium && filter.medium !== 'all' && book.medium !== filter.medium) continue;
    if (filter.stream && filter.stream !== 'all' && book.stream !== filter.stream) continue;

    const allChs = getBookChapters(book.code);
    let chapters = allChs;

    if (qTokens.length > 0) {
      const bookHay = `${book.title} ${book.ncertSubject} ${book.code} class ${book.standard} ${book.stream ?? ''}`.toLowerCase();
      const bookMatches = qTokens.every((t) => bookHay.includes(t));
      if (!bookMatches) {
        chapters = allChs.filter((ch) => {
          const chHay = `${ch.title} ${ch.unit ?? ''} ${ch.chapterNumber} ${ch.bookTitle} ${ch.ncertSubject}`.toLowerCase();
          return qTokens.every((t) => chHay.includes(t));
        });
        if (chapters.length === 0) continue;
      }
    }

    result.push({
      ...book,
      prelimsUrl: `https://ncert.nic.in/textbook/pdf/${book.code}ps.pdf`,
      chapters,
      curatedMatchCount: chapters.filter((c) => Boolean(c.curatedChapterId)).length,
    });
  }
  return result;
}

/**
 * Find the closest matching official NCERT chapter for a free-text topic/query.
 * Used by the Concept Board to offer an honest syllabus roadmap + 1-click official
 * NCERT PDF import when the full chapter text hasn't been uploaded yet.
 */
export function findMatchingNcertChapter(
  query: string,
  standard?: number,
  subjectSlug?: SubjectSlug | 'all'
): NcertChapterEntry | null {
  const cleaned = query.trim().toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ');
  if (cleaned.length < 3) return null;
  const stop = new Set([
    'the', 'and', 'for', 'of', 'in', 'to', 'a', 'an', 'on', 'with', 'from', 'by', 'is', 'are',
    'our', 'its', 'their', 'class', 'chapter', 'ncert', 'part', 'unit', 'how', 'what', 'why',
  ]);
  const tokens = cleaned.split(' ').filter((t) => t.length >= 3 && !stop.has(t));
  if (tokens.length === 0) return null;

  let best: NcertChapterEntry | null = null;
  let bestScore = 0;

  for (const ch of getAllNcertChapters()) {
    if (!ch.isTitled) continue;
    const titleNorm = ch.title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const hay = `${titleNorm} ${(ch.unit ?? '').toLowerCase()} ${ch.ncertSubject.toLowerCase()}`;

    let score = 0;
    if (titleNorm === cleaned) score += 20;
    else if (titleNorm.includes(cleaned) && cleaned.length >= 6) score += 10;
    else if (cleaned.includes(titleNorm) && titleNorm.length >= 6) score += 8;

    let matched = 0;
    for (const t of tokens) {
      if (titleNorm.includes(t)) {
        matched += 1;
        score += 3;
      } else if (hay.includes(t)) {
        matched += 1;
        score += 1;
      }
    }
    if (matched === 0) continue;
    const coverage = matched / tokens.length;
    if (coverage < 0.5 && score < 8) continue;

    if (standard && ch.standard === standard) score += 4;
    if (subjectSlug && subjectSlug !== 'all' && ch.subjectSlug === subjectSlug) score += 2;
    if (ch.medium === 'English') score += 0.5;

    if (score > bestScore) {
      bestScore = score;
      best = ch;
    }
  }

  return bestScore >= 5 ? best : null;
}

export function getNcertBookPrelimsUrl(bookCode: string): string {
  return `https://ncert.nic.in/textbook/pdf/${bookCode}ps.pdf`;
}

/**
 * Deterministic `public.ncert_chapters.id` matching `scripts/ingest-ncert.py`
 * (`ncert-{bookCode}-ch{nn}`), so full-PDF ingestion cleanly upgrades the same row.
 */
export function getNcertChapterDbId(bookCode: string, fileIndex: number): string {
  return `ncert-${bookCode}-ch${String(fileIndex).padStart(2, '0')}`;
}

let CHAPTER_BY_ID_CACHE: Map<string, NcertChapterEntry> | null = null;
let CHAPTER_BY_CURATED_CACHE: Map<string, NcertChapterEntry> | null = null;

function getChapterLookup(): Map<string, NcertChapterEntry> {
  if (CHAPTER_BY_ID_CACHE) return CHAPTER_BY_ID_CACHE;
  const map = new Map<string, NcertChapterEntry>();
  const curatedMap = new Map<string, NcertChapterEntry>();
  for (const ch of getAllNcertChapters()) {
    map.set(ch.id, ch);
    map.set(ch.dbId, ch);
    if (ch.curatedChapterId && !curatedMap.has(ch.curatedChapterId)) {
      curatedMap.set(ch.curatedChapterId, ch);
    }
  }
  CHAPTER_BY_ID_CACHE = map;
  CHAPTER_BY_CURATED_CACHE = curatedMap;
  return map;
}

/** Look up an official NCERT chapter by either short ID (`jesc1-01`) or DB ID (`ncert-jesc1-ch01`). */
export function getNcertChapterById(id: string): NcertChapterEntry | null {
  return getChapterLookup().get(id) ?? null;
}

/** Look up the linked official NCERT chapter for a curated chapter ID (e.g. `c10-sci-1`). */
export function getNcertChapterByCuratedId(curatedId: string): NcertChapterEntry | null {
  getChapterLookup();
  return CHAPTER_BY_CURATED_CACHE?.get(curatedId) ?? null;
}

/** Subject slugs that have at least one official NCERT textbook in the given standard. */
export function getNcertSubjectsForStandard(standard: number): SubjectSlug[] {
  const seen = new Set<SubjectSlug>();
  for (const book of NCERT_CATALOG) {
    if (book.standard === standard) seen.add(book.subjectSlug);
  }
  return Array.from(seen);
}

/**
 * Convert a public NCERT TOC entry into a metadata-only `TextbookChapter` shell
 * (zero copyrighted body text; `sections: []`) for the reader & database seed.
 */
export function ncertEntryToTextbookChapter(entry: NcertChapterEntry): TextbookChapter {
  const nn = String(entry.fileIndex).padStart(2, '0');
  const label = `${entry.labelKind} ${entry.chapterNumber}`;
  const unitNote = entry.unit ? ` · ${entry.unit}` : '';
  const summary = `Official NCERT Class ${entry.standard} ${entry.ncertSubject} (${entry.bookTitle}${unitNote}) — ${label}. Open the official chapter PDF on ncert.nic.in or import it in one click to read and chat with full text.`;
  const difficulty: TextbookChapter['difficulty'] =
    entry.standard <= 5 ? 'Foundational' : entry.standard >= 11 ? 'Deep Dive' : 'Core';

  const tags = Array.from(
    new Set(
      [
        'ncert',
        `class-${entry.standard}`,
        entry.bookCode,
        entry.subjectSlug,
        entry.medium.toLowerCase(),
        entry.edition.toLowerCase(),
        ...(entry.stream ? [entry.stream.toLowerCase()] : []),
      ].filter(Boolean)
    )
  );

  return {
    id: entry.dbId,
    bookCode: entry.bookCode,
    standard: entry.standard,
    subjectSlug: entry.subjectSlug,
    chapterNumber: entry.chapterNumber,
    title: entry.title,
    bookTitle: entry.bookTitle,
    summary,
    estimatedMinutes: entry.standard <= 5 ? 10 : entry.standard <= 8 ? 14 : 18,
    pageRange: 'Official PDF',
    difficulty,
    tags,
    sections: [],
    source: 'ncert',
    sourceKind: 'ncert',
    sourceUrl: entry.pdfUrl,
    fileName: `${entry.bookCode}${nn}.pdf`,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}
