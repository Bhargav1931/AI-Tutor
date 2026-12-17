import type {
  SubjectSlug,
  VideoRecommendationResult,
  YouTubeSearchLink,
  YouTubeVideoItem,
} from '@/types';
import {
  getNcertChapterByCuratedId,
  getNcertChapterById,
  type NcertChapterEntry,
} from '@/data/ncert-chapters';
import { getSubjectMeta } from './subjects';

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

interface CuratedVideoSeed {
  videoId: string;
  title: string;
  channel: string;
  duration?: string;
  subjects: Array<SubjectSlug | 'all'>;
  chapterIds: string[];
  minStandard: number;
  maxStandard: number;
  keywords: string[];
}

/**
 * Verified classroom-safe YouTube educational videos mapped to Bookspark's
 * Class 1-12 curriculum. Only direct search-verified video IDs are included.
 */
const CURATED_VIDEOS: CuratedVideoSeed[] = [
  // Living things & plants (Class 1-3)
  {
    videoId: 'p51FiPO2_kQ',
    title: 'Living and Nonliving Things',
    channel: 'AumSum',
    subjects: ['science'],
    chapterIds: ['c1-sci-1'],
    minStandard: 1,
    maxStandard: 3,
    keywords: ['living', 'nonliving', 'non living'],
  },
  {
    videoId: 'p3St51F4kE8',
    title: 'Parts Of A Plant',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c2-sci-1', 'c3-sci-1'],
    minStandard: 1,
    maxStandard: 4,
    keywords: ['parts of a plant', 'roots', 'stem', 'flower', 'seed', 'germination'],
  },
  // Photosynthesis & respiration (Class 4, 7, 10, 11)
  {
    videoId: 'D1Ymc311XS8',
    title: 'Photosynthesis',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science', 'biology'],
    chapterIds: ['c4-sci-1', 'c7-sci-1'],
    minStandard: 3,
    maxStandard: 7,
    keywords: ['photosynthesis', 'chlorophyll', 'stomata', 'nutrition in plants'],
  },
  {
    videoId: 'CMiPYHNNg28',
    title: 'Photosynthesis (Updated)',
    channel: 'Amoeba Sisters',
    subjects: ['science', 'biology'],
    chapterIds: ['c7-sci-1', 'c10-sci-1', 'c11-bio-1'],
    minStandard: 7,
    maxStandard: 12,
    keywords: ['photosynthesis', 'chloroplast', 'chlorophyll', 'calvin cycle', 'light reaction', 'thylakoid', 'autotrophic'],
  },
  {
    videoId: '4Eo7JtRA7lg',
    title: 'Cellular Respiration and the Mighty Mitochondria',
    channel: 'Amoeba Sisters',
    subjects: ['science', 'biology'],
    chapterIds: ['c10-sci-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['cellular respiration', 'respiration', 'mitochondria', 'aerobic', 'atp', 'life processes'],
  },
  {
    videoId: 'MSx4rgLV_Ro',
    title: 'Photosynthesis: Before the Bell Biology',
    channel: 'Amoeba Sisters',
    duration: '08:00',
    subjects: ['biology', 'science'],
    chapterIds: ['c10-sci-1', 'c11-bio-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['photosynthesis', 'calvin cycle'],
  },
  // Water cycle (Class 4)
  {
    videoId: 'z5G4NCwWUxY',
    title: 'The Great Aqua Adventure: Crash Course Kids #24.1',
    channel: 'Crash Course Kids',
    subjects: ['science'],
    chapterIds: ['c4-sci-2'],
    minStandard: 3,
    maxStandard: 6,
    keywords: ['water cycle', 'evaporation', 'condensation', 'precipitation'],
  },
  // Solar system (Class 5)
  {
    videoId: 'w36yxLgwUOc',
    title: 'Solar System',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c5-sci-1'],
    minStandard: 3,
    maxStandard: 7,
    keywords: ['solar system', 'planets', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'neptune', 'milky way'],
  },
  // Digestion (Class 5)
  {
    videoId: 'vsByM7FoMIM',
    title: 'The Digestive System: How Your Body Turns Food Into Energy',
    channel: 'TED-Ed',
    subjects: ['science', 'biology'],
    chapterIds: ['c5-sci-2'],
    minStandard: 4,
    maxStandard: 8,
    keywords: ['digestion', 'digestive', 'digestive system', 'human digestion', 'stomach', 'intestine', 'esophagus', 'saliva'],
  },
  // Fractions, Perimeter, Area (Class 4-5)
  {
    videoId: 'I1u3pM9g9o8',
    title: 'What Are Fractions?',
    channel: 'Math Antics',
    subjects: ['mathematics'],
    chapterIds: ['c4-math-1'],
    minStandard: 3,
    maxStandard: 6,
    keywords: ['fraction', 'fractions', 'numerator', 'denominator'],
  },
  {
    videoId: 'do_IbHId2Os',
    title: 'Convert Any Fraction to a Decimal',
    channel: 'Math Antics',
    subjects: ['mathematics'],
    chapterIds: ['c4-math-1', 'c6-math-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['fraction to decimal', 'fractions', 'decimals', 'decimal'],
  },
  {
    videoId: 'slzAm1tTV5A',
    title: 'Learn Area and Perimeter',
    channel: 'Iken Edu',
    duration: '14:17',
    subjects: ['mathematics'],
    chapterIds: ['c5-math-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['perimeter', 'area and perimeter', 'mensuration', 'rectangle area'],
  },
  {
    videoId: 'UuyW51OVPJ0',
    title: 'Determine the Perimeter of a Rectangle',
    channel: 'Mathispower4u',
    duration: '02:07',
    subjects: ['mathematics'],
    chapterIds: ['c5-math-1'],
    minStandard: 4,
    maxStandard: 6,
    keywords: ['perimeter', 'perimeter of rectangle'],
  },
  // Globes, Latitudes & Climate (Class 5)
  {
    videoId: 'Mt0-9Ptv1So',
    title: 'Globe: Latitudes and Longitudes',
    channel: 'Educational Explainer',
    subjects: ['social-studies'],
    chapterIds: ['c5-soc-1'],
    minStandard: 5,
    maxStandard: 7,
    keywords: ['globe', 'globes', 'latitude', 'latitudes', 'longitude', 'longitudes', 'equator', 'meridian'],
  },
  {
    videoId: 'Mozzln4Kg_s',
    title: 'Climate Zones of the Earth & 4 Seasons',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['social-studies', 'science'],
    chapterIds: ['c5-soc-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['climate zones', 'seasons', 'tropical', 'temperate', 'polar', 'latitudes'],
  },
  // Light, Shadows, Electricity, Sound (Class 6, 8, 10)
  {
    videoId: 'd7yTlp4gBTI',
    title: 'Light',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science', 'physics'],
    chapterIds: ['c6-sci-1', 'c10-sci-3'],
    minStandard: 5,
    maxStandard: 8,
    keywords: ['reflection', 'refraction', 'light and shadows', 'light reflection', 'mirror'],
  },
  {
    videoId: 'lOIGOT88Aqc',
    title: 'Shadow',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c6-sci-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['shadow', 'shadows', 'opaque', 'translucent'],
  },
  {
    videoId: 'HOFp8bHTN30',
    title: 'The Power of Circuits!',
    channel: 'SciShow Kids',
    subjects: ['science', 'physics'],
    chapterIds: ['c6-sci-2'],
    minStandard: 4,
    maxStandard: 8,
    keywords: ['electric circuit', 'circuits', 'circuit', 'electricity and circuits', 'conductor', 'insulator'],
  },
  {
    videoId: 'gdGyvGPZ1G0',
    title: 'What is Sound?',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science', 'physics'],
    chapterIds: ['c8-sci-3'],
    minStandard: 5,
    maxStandard: 9,
    keywords: ['sound', 'sound waves', 'vibration', 'vibrations', 'pitch', 'amplitude', 'frequency', 'echo'],
  },
  // Cells (Class 8)
  {
    videoId: '8IlzKri08kk',
    title: 'Introduction to Cells: The Grand Cell Tour',
    channel: 'Amoeba Sisters',
    subjects: ['science', 'biology'],
    chapterIds: ['c8-sci-1'],
    minStandard: 7,
    maxStandard: 11,
    keywords: ['cell', 'cells', 'plant cell', 'animal cell', 'nucleus', 'cytoplasm', 'organelles', 'cell wall', 'vacuole'],
  },
  {
    videoId: '1aJBToJrlvA',
    title: 'Eukaryopolis — The City of Animal Cells',
    channel: 'CrashCourse / Khan Academy',
    subjects: ['science', 'biology'],
    chapterIds: ['c8-sci-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['animal cell', 'plant cell', 'cell', 'cells', 'eukaryotic', 'organelles', 'ribosome'],
  },
  // Ecosystems (Class 7)
  {
    videoId: 'CZhE2p46vJk',
    title: 'Food Chains Compilation',
    channel: 'Crash Course Kids',
    subjects: ['science', 'social-studies'],
    chapterIds: ['c7-soc-1'],
    minStandard: 5,
    maxStandard: 8,
    keywords: ['ecosystem', 'ecosystems', 'food chain', 'food chains', 'decomposers', 'habitat'],
  },
  {
    videoId: 'HoWSO881-Bg',
    title: 'Ecosystem & Nature Conservation',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['social-studies', 'science'],
    chapterIds: ['c7-soc-1'],
    minStandard: 5,
    maxStandard: 8,
    keywords: ['ecosystem', 'ecosystems', 'environment', 'biotic', 'abiotic'],
  },
  // Pythagoras (Class 8)
  {
    videoId: 's9t7rNhaBp8',
    title: 'Introduction to the Pythagorean Theorem',
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c8-math-2'],
    minStandard: 7,
    maxStandard: 10,
    keywords: ['pythagoras', 'pythagorean', 'hypotenuse', 'right triangle'],
  },
  {
    videoId: '1ul8g55dYA4',
    title: "Bhaskara's Proof of the Pythagorean Theorem",
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c8-math-2'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['pythagoras', 'pythagorean', 'bhaskara'],
  },
  // History (Class 6, 9)
  {
    videoId: 'n7ndRwqJYDM',
    title: 'Indus Valley Civilization: Crash Course World History #2',
    channel: 'CrashCourse',
    duration: '09:35',
    subjects: ['social-studies'],
    chapterIds: ['c6-soc-1'],
    minStandard: 6,
    maxStandard: 10,
    keywords: ['indus valley', 'harappa', 'harappan', 'mohenjo daro', 'great bath'],
  },
  {
    videoId: 'S83f3hT1BiQ',
    title: 'Ancient Indus Valley Civilization | History for Kids',
    channel: 'History for Kids',
    subjects: ['social-studies'],
    chapterIds: ['c6-soc-1'],
    minStandard: 5,
    maxStandard: 7,
    keywords: ['indus valley', 'harappa', 'mohenjo daro'],
  },
  {
    videoId: '5fJl_ZX91l0',
    title: 'The French Revolution: Crash Course European History',
    channel: 'CrashCourse',
    subjects: ['social-studies'],
    chapterIds: ['c9-soc-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['french revolution', 'bastille', '1789', 'robespierre', 'three estates'],
  },
  // Physics (Class 9-12)
  {
    videoId: 'kWMd_OIu7H4',
    title: "Newton's Laws of Motion: Crash Course",
    channel: 'Physics Crash Course',
    subjects: ['science', 'physics'],
    chapterIds: ['c9-sci-1'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['newton', 'newtons laws', 'laws of motion', 'inertia', 'momentum'],
  },
  {
    videoId: 'ZM8ECpBuQYE',
    title: 'Motion in a Straight Line: Crash Course Physics #1',
    channel: 'CrashCourse',
    subjects: ['physics', 'science'],
    chapterIds: ['c9-sci-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['laws of motion', 'velocity', 'displacement', 'acceleration', 'kinematics'],
  },
  {
    videoId: '_rSHqvjDksg',
    title: "Ohm's Law",
    channel: 'The Organic Chemistry Tutor',
    subjects: ['science', 'physics'],
    chapterIds: ['c10-sci-2', 'c12-phy-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['ohm', 'ohms law', 'voltage', 'resistance', 'resistor', 'resistors', 'electricity', 'parallel circuits'],
  },
  {
    videoId: '1VaKLjvbWZ0',
    title: "Ohm's Law and Kirchhoff's Laws (Setup)",
    channel: 'Khan Academy',
    subjects: ['physics'],
    chapterIds: ['c12-phy-1', 'c10-sci-2'],
    minStandard: 10,
    maxStandard: 12,
    keywords: ['kirchhoff', 'kvl', 'kcl', 'ohms law', 'current electricity'],
  },
  {
    videoId: 'w4QFJb9a8vo',
    title: 'Work, Energy, and Power: Crash Course Physics #9',
    channel: 'CrashCourse',
    duration: '09:55',
    subjects: ['physics', 'science'],
    chapterIds: ['c11-phy-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['work energy', 'work energy theorem', 'kinetic energy', 'potential energy', 'conservation of energy'],
  },
  // Chemistry (Class 11)
  {
    videoId: 'QXT4OVM4vXI',
    title: 'Atomic Hook-Ups — Types of Chemical Bonds',
    channel: 'CrashCourse',
    subjects: ['chemistry', 'science'],
    chapterIds: [],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['chemical bonds', 'chemical bonding', 'ionic bond', 'covalent bond'],
  },
  // Math (Class 10-12)
  {
    videoId: 'zpE-CfCvXiE',
    title: 'Solving Quadratic Equations — Basic Example',
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c10-math-1'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['quadratic', 'quadratic equation', 'quadratic equations', 'discriminant', 'parabola'],
  },
  {
    videoId: 'buN2mf5pTDE',
    title: 'Trigonometry for Beginners: SOH-CAH-TOA in 10 Minutes',
    channel: 'Math Explainer',
    duration: '10:00',
    subjects: ['mathematics'],
    chapterIds: ['c10-math-2'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['trigonometry', 'sohcahtoa', 'sine', 'cosine', 'tangent', 'trigonometric'],
  },
  {
    videoId: 'WUvTyaaNkzM',
    title: 'The Essence of Calculus',
    channel: '3Blue1Brown',
    duration: '17:05',
    subjects: ['mathematics'],
    chapterIds: ['c11-math-1', 'c12-math-1', 'ncert-kemh1-ch12', 'ncert-lemh2-ch01'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['calculus', 'limits', 'derivative', 'derivatives', 'integral', 'integrals', 'antiderivative'],
  },
  // ===== Search-verified NCERT Class 9–12 One-Shot & Animation videos =====
  {
    videoId: 'aY5ToaTG56Q',
    title: 'Chemical Reactions and Equations — One Shot (Animation)',
    channel: 'NCERT Science Animation',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch01'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['chemical reactions', 'chemical equations', 'balancing', 'decomposition', 'rancidity', 'corrosion'],
  },
  {
    videoId: 'UahTkaU2A2A',
    title: 'Chemical Reactions and Equations — Complete Chapter One Shot',
    channel: 'Physics Wallah Foundation',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch01'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['chemical reactions', 'chemical equations', 'redox', 'displacement'],
  },
  {
    videoId: 'za1tst48LDc',
    title: 'Acids, Bases and Salts — Full Chapter (Animation)',
    channel: 'Sunlike Study',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch02'],
    minStandard: 7,
    maxStandard: 11,
    keywords: ['acids', 'bases', 'salts', 'ph scale', 'neutralisation', 'baking soda', 'plaster of paris'],
  },
  {
    videoId: '_cWcJ-SS4Ks',
    title: 'Acids, Bases and Salts — Complete Chapter One Shot',
    channel: 'CBSE Class 10 Science',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch02'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['acids', 'bases', 'salts', 'acidic', 'basic'],
  },
  {
    videoId: '06wUfoc7xmA',
    title: 'Metals and Non-metals — Reactions with Water and Acids',
    channel: 'CBSE Class 10 Science',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch03'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['metals', 'non-metals', 'nonmetals', 'reactivity series', 'metallurgy'],
  },
  {
    videoId: 't4uQ27-gRlo',
    title: 'Carbon and Its Compounds — Complete NCERT One Shot',
    channel: 'Physics Wallah Foundation',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch04'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['carbon', 'carbon and its compounds', 'catenation', 'hydrocarbons', 'ethanol', 'soap', 'micelle'],
  },
  {
    videoId: '1QNfrqfIREg',
    title: 'Carbon and Its Compounds — Class 10 One Shot',
    channel: 'CBSE Class 10 Chemistry',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-jesc1-ch04'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['carbon and its compounds', 'homologous series', 'esterification'],
  },
  {
    videoId: 'LOMd_mPtJAw',
    title: 'Control and Coordination — Full Chapter (Animation)',
    channel: 'NCERT Science Animation',
    subjects: ['science', 'biology'],
    chapterIds: ['ncert-jesc1-ch06'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['control and coordination', 'neuron', 'reflex arc', 'hormones', 'phototropism', 'nervous system'],
  },
  {
    videoId: 'e8AXlaI0E68',
    title: 'How Do Organisms Reproduce — Full Chapter (Animation)',
    channel: 'NCERT Science Animation',
    subjects: ['science', 'biology'],
    chapterIds: ['ncert-jesc1-ch07'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['organisms reproduce', 'reproduction', 'pollination', 'binary fission', 'budding', 'asexual'],
  },
  {
    videoId: '8EllKOADoMI',
    title: 'Heredity Class 10 — Mendel & Punnett Square (Animation)',
    channel: 'NCERT Biology Animation',
    subjects: ['science', 'biology'],
    chapterIds: ['ncert-jesc1-ch08', 'ncert-lebo1-ch04'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['heredity', 'mendel', 'inheritance', 'punnett square', 'genetics', 'alleles', 'genotype'],
  },
  {
    videoId: 'uhjIYEnQYl8',
    title: 'The Human Eye and the Colourful World — Animated One Shot',
    channel: 'CBSE Class 10 Science',
    subjects: ['science', 'physics'],
    chapterIds: ['ncert-jesc1-ch10'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['human eye', 'colourful world', 'myopia', 'hypermetropia', 'prism', 'dispersion', 'scattering'],
  },
  {
    videoId: '9L5U98MZX0Q',
    title: 'Human Eye and the Colourful World — 20 Min One Shot',
    channel: 'Learn with Ranjan',
    subjects: ['science', 'physics'],
    chapterIds: ['ncert-jesc1-ch10'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['human eye', 'colourful world', 'refraction through prism'],
  },
  {
    videoId: 'kOKPBGdush4',
    title: 'Magnetic Effects of Electric Current — Animated One Shot',
    channel: 'CBSE Class 10 Science',
    subjects: ['science', 'physics'],
    chapterIds: ['ncert-jesc1-ch12'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['magnetic effects', 'electromagnet', 'solenoid', 'fleming', 'electric current'],
  },
  {
    videoId: 'UL9PXLW4AzY',
    title: 'Magnetic Effects of Electric Current — NCERT Questions Solved',
    channel: 'CBSE Class 10 Science',
    subjects: ['science', 'physics'],
    chapterIds: ['ncert-jesc1-ch12'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['magnetic effects of electric current', 'domestic electric circuit'],
  },
  {
    videoId: 'b9glPvxRO10',
    title: 'Matter in Our Surroundings — Full Chapter (Animation)',
    channel: 'Sunlike Study',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-iesc1-ch01'],
    minStandard: 7,
    maxStandard: 10,
    keywords: ['matter in our surroundings', 'states of matter', 'sublimation', 'latent heat', 'evaporation'],
  },
  {
    videoId: 'oIcDcVMgZf8',
    title: 'Matter in Our Surroundings — Explained in 12 Minutes',
    channel: 'Class 9 Science Made Easy',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-iesc1-ch01'],
    minStandard: 8,
    maxStandard: 10,
    keywords: ['matter in our surroundings', 'particulate nature of matter'],
  },
  {
    videoId: '1XWrBdMYyKE',
    title: 'Structure of the Atom — NCERT Questions & Explanation',
    channel: 'Class 9 Science NCERT',
    subjects: ['science', 'chemistry'],
    chapterIds: ['ncert-iesc1-ch04', 'ncert-kech1-ch02'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['structure of the atom', 'structure of atom', 'bohr', 'rutherford', 'isotopes'],
  },
  {
    videoId: 'z6167rYsL4U',
    title: 'Real Numbers & Polynomials — Class 10 Maths',
    channel: 'Khan Academy India',
    subjects: ['mathematics'],
    chapterIds: ['ncert-jemh1-ch01', 'ncert-jemh1-ch02', 'ncert-iemh1-ch02'],
    minStandard: 9,
    maxStandard: 10,
    keywords: ['real numbers', 'polynomials', 'number systems', 'hcf', 'lcm', 'irrational'],
  },
  {
    videoId: 'EeAUs_yaflk',
    title: 'Electric Charges and Fields — Electrostatic Induction',
    channel: 'LearnFatafat',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch01'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electric charges', 'electric charges and fields', 'electrostatic', 'coulomb', 'gauss'],
  },
  {
    videoId: 'nC3r8yUBQbo',
    title: 'Electric Charges & Fields — Charge by Induction',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch01'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electric charges and fields', 'charge by induction', 'electric dipole'],
  },
  {
    videoId: 'r-r3vOiXEf4',
    title: 'Electrostatic Potential and Capacitance — Class 12 Physics',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch02'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electrostatic potential', 'capacitance', 'capacitor', 'equipotential'],
  },
  {
    videoId: 'wMGUeFV4sU4',
    title: 'Moving Charges and Magnetism — NCERT Solutions',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch04'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['moving charges', 'moving charges and magnetism', 'lorentz force', 'biot savart', 'ampere'],
  },
  {
    videoId: 'cA7BOrZGTUw',
    title: 'Electromagnetic Induction — NCERT Full Chapter Animated',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch06'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electromagnetic induction', 'faraday', 'lenz law', 'magnetic flux', 'inductance'],
  },
  {
    videoId: 'ei-NlAYfhX0',
    title: 'Electromagnetic Induction — One Shot Derivations & PYQs',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch06'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electromagnetic induction', 'self inductance', 'mutual inductance'],
  },
  {
    videoId: 'vOJxWKOMCPM',
    title: 'AC Voltage Across Pure Inductor — Alternating Current',
    channel: 'Khan Academy India',
    subjects: ['physics'],
    chapterIds: ['ncert-leph1-ch07'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['alternating current', 'inductor', 'phasor', 'lcr circuit', 'transformer'],
  },
  {
    videoId: 'tAHbS-V_f5M',
    title: 'Ray Optics and Optical Instruments — NCERT Animated',
    channel: 'CBSE Class 12 Physics',
    subjects: ['physics'],
    chapterIds: ['ncert-leph2-ch01'],
    minStandard: 10,
    maxStandard: 12,
    keywords: ['ray optics', 'optical instruments', 'total internal reflection', 'snell', 'lens maker', 'microscope', 'telescope'],
  },
  {
    videoId: 'aWZrNhD2S3k',
    title: 'Ray Optics and Optical Instruments — One Shot',
    channel: 'Physics Wallah',
    subjects: ['physics'],
    chapterIds: ['ncert-leph2-ch01'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['ray optics', 'spherical mirrors', 'refraction'],
  },
  {
    videoId: 'UBm9vtHh8U4',
    title: 'Wave Optics — Class 12 Physics One Shot',
    channel: 'Physics Wallah',
    subjects: ['physics'],
    chapterIds: ['ncert-leph2-ch02'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['wave optics', 'huygens', 'interference', 'diffraction', 'polarisation', 'ydse'],
  },
  {
    videoId: 'y96vJ5HY6Os',
    title: 'Dual Nature of Radiation and Matter — One Shot',
    channel: 'Physics Wallah',
    subjects: ['physics'],
    chapterIds: ['ncert-leph2-ch03'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['dual nature', 'radiation and matter', 'photoelectric effect', 'de broglie'],
  },
  {
    videoId: 'FdtmVwlsEpo',
    title: 'Electrochemistry Quick Revision — Formulas & Main Points',
    channel: 'CBSE Class 12 Chemistry',
    subjects: ['chemistry'],
    chapterIds: ['ncert-lech1-ch02'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['electrochemistry', 'nernst', 'galvanic cell', 'kohlrausch', 'electrolysis'],
  },
  {
    videoId: 'eeNTZoh-vto',
    title: 'Chemical Kinetics — Class 12 Crash Course',
    channel: 'Next Toppers',
    subjects: ['chemistry'],
    chapterIds: ['ncert-lech1-ch03'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['chemical kinetics', 'rate law', 'half life', 'arrhenius', 'order of reaction'],
  },
  {
    videoId: 'EHX-fM_liQs',
    title: 'Haloalkanes and Haloarenes — Organic Chemistry Class 12',
    channel: 'Unacademy',
    subjects: ['chemistry'],
    chapterIds: ['ncert-lech2-ch01'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['haloalkanes', 'haloarenes', 'sn1', 'sn2', 'electrophilic substitution'],
  },
  {
    videoId: 'a6tuaIfr5hU',
    title: 'Chemical Thermodynamics & Equilibrium',
    channel: 'CBSE Chemistry',
    subjects: ['chemistry', 'physics'],
    chapterIds: ['ncert-kech1-ch05', 'ncert-kech1-ch06', 'ncert-keph2-ch04'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['thermodynamics', 'equilibrium', 'enthalpy', 'entropy', 'gibbs'],
  },
  {
    videoId: 'Yy_Wp3erC4s',
    title: 'Matrices & Orders of a Matrix — Grade 12 Math',
    channel: 'Khan Academy India',
    subjects: ['mathematics'],
    chapterIds: ['ncert-lemh1-ch03'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['matrices', 'matrix', 'transpose', 'symmetric matrix'],
  },
  {
    videoId: 'uPPekH7y110',
    title: 'Matrices 1 — Matrix Fundamentals',
    channel: 'Math Fundamentals',
    subjects: ['mathematics'],
    chapterIds: ['ncert-lemh1-ch03', 'ncert-lemh1-ch04'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['matrices', 'matrix multiplication', 'determinants'],
  },
  {
    videoId: 'QE2uR6Z-NcU',
    title: 'Addition Rule for Probability',
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['ncert-jemh1-ch14', 'ncert-kemh1-ch14', 'ncert-lemh2-ch07'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['probability', 'sample space', 'bayes', 'conditional probability', 'events'],
  },
  {
    videoId: 'f-ldPgEfAHI',
    title: 'Mitosis: The Amazing Cell Process (Updated)',
    channel: 'Amoeba Sisters',
    subjects: ['biology', 'science'],
    chapterIds: ['ncert-kebo1-ch10'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['mitosis', 'cell cycle', 'cell division', 'interphase', 'prophase', 'metaphase'],
  },
  {
    videoId: 'VzDMG7ke69g',
    title: 'Meiosis — Cell Division for Gametes',
    channel: 'Amoeba Sisters',
    subjects: ['biology', 'science'],
    chapterIds: ['ncert-kebo1-ch10'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['meiosis', 'cell cycle', 'cell division', 'crossing over', 'gametes'],
  },
  {
    videoId: '5qSrmeiWsuc',
    title: 'DNA Replication: The Cell’s Extreme Team Sport',
    channel: 'Amoeba Sisters',
    subjects: ['biology'],
    chapterIds: ['c12-bio-1', 'ncert-lebo1-ch05'],
    minStandard: 10,
    maxStandard: 12,
    keywords: ['dna', 'dna replication', 'molecular basis of inheritance', 'helicase', 'polymerase'],
  },
  {
    videoId: '7VM9YxmULuo',
    title: 'Natural Selection & Evolution',
    channel: 'Amoeba Sisters',
    subjects: ['biology', 'science'],
    chapterIds: ['ncert-lebo1-ch06'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['evolution', 'natural selection', 'darwin', 'adaptive radiation', 'hardy weinberg'],
  },
  {
    videoId: 'CWpbsZaWT5E',
    title: 'File Handling in Python — Class 12 CS One Shot',
    channel: 'CBSE Computer Science',
    subjects: ['computer-science'],
    chapterIds: ['ncert-lecs1-ch02'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['file handling', 'file handling in python', 'pickle', 'csv', 'text file', 'binary file'],
  },
  {
    videoId: 'RCessa9lGYk',
    title: 'Stack in Python — Class 12 CS Data Structures One Shot',
    channel: 'CBSE Computer Science',
    subjects: ['computer-science'],
    chapterIds: ['ncert-lecs1-ch03'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['stack', 'lifo', 'data structure', 'push', 'pop', 'postfix'],
  },
  {
    videoId: 'CbScBwxk13E',
    title: 'The Rise of Nationalism in Europe — Full Chapter (Animation)',
    channel: 'CBSE Class 10 History',
    subjects: ['social-studies'],
    chapterIds: ['ncert-jess3-ch01'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['nationalism in europe', 'rise of nationalism', 'bismarck', 'zollverein', 'unification'],
  },
  {
    videoId: 'WmqYp6VfWX4',
    title: 'Nationalism in India — Full Chapter (Animation)',
    channel: 'CBSE Class 10 History',
    subjects: ['social-studies'],
    chapterIds: ['c10-soc-1', 'ncert-jess3-ch02'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['nationalism in india', 'satyagraha', 'non cooperation', 'civil disobedience', 'dandi'],
  },
];

function toVideoItem(seed: CuratedVideoSeed): YouTubeVideoItem {
  return {
    videoId: seed.videoId,
    title: seed.title,
    channel: seed.channel,
    url: `https://www.youtube.com/watch?v=${seed.videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${seed.videoId}?rel=0&modestbranding=1&autoplay=1`,
    thumbnailUrl: `https://i.ytimg.com/vi/${seed.videoId}/hqdefault.jpg`,
    duration: seed.duration,
    minStandard: seed.minStandard,
    maxStandard: seed.maxStandard,
    verifiedCurated: true,
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'how', 'what', 'why', 'our', 'your', 'its', 'are',
  'was', 'were', 'that', 'this', 'into', 'about', 'class', 'chapter', 'intro', 'introduction',
  'basic', 'basics', 'explain', 'explained', 'rough', 'idea', 'of', 'in', 'to', 'on', 'by', 'an',
  'vs', 'versus', 'theorem', 'law', 'laws', 'quiz', 'flashcards', 'system',
]);

function tokenize(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    )
  );
}

function matchCuratedVideos(params: {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  chapterIds?: string[];
  limit: number;
}): YouTubeVideoItem[] {
  const { topic, standard, chapterId, chapterIds, limit } = params;
  const idSet = new Set<string>([
    ...(chapterId ? [chapterId] : []),
    ...(chapterIds ?? []),
  ]);
  const queryNorm = topic
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = tokenize(topic);

  const scored: Array<{ seed: CuratedVideoSeed; score: number }> = [];

  for (const seed of CURATED_VIDEOS) {
    const exactChapter = idSet.size > 0 && seed.chapterIds.some((cid) => idSet.has(cid));
    let kwScore = 0;
    const matchedTokens = new Set<string>();
    let phraseMatched = false;

    for (const kw of seed.keywords) {
      const kwNorm = kw.toLowerCase().replace(/['’]/g, '').trim();
      if (kwNorm.includes(' ')) {
        if (queryNorm.includes(kwNorm)) {
          kwScore += 30;
          phraseMatched = true;
          for (const kt of tokenize(kwNorm)) {
            if (tokens.includes(kt)) matchedTokens.add(kt);
          }
        }
      } else if (tokens.includes(kwNorm)) {
        kwScore += 14;
        matchedTokens.add(kwNorm);
      } else if (
        kwNorm.length >= 5 &&
        tokens.some((t) => t.length >= 5 && (kwNorm.startsWith(t) || t.startsWith(kwNorm)))
      ) {
        kwScore += 8;
        const hit = tokens.find((t) => t.length >= 5 && (kwNorm.startsWith(t) || t.startsWith(kwNorm)));
        if (hit) matchedTokens.add(hit);
      }
    }

    const titleTokens = new Set(tokenize(seed.title));
    for (const t of tokens) {
      if (titleTokens.has(t)) {
        kwScore += 6;
        matchedTokens.add(t);
      }
    }

    // Strict relevance gate so partial 1-word overlap never returns an off-topic video
    if (!exactChapter) {
      if (tokens.length === 0 || kwScore < 14) continue;
      if (tokens.length === 2 && !phraseMatched && matchedTokens.size < 2) continue;
      if (tokens.length >= 3) {
        const needed = Math.ceil(tokens.length * 0.6);
        if (matchedTokens.size < needed && !(phraseMatched && matchedTokens.size >= 2)) continue;
      }
    }

    let score = (exactChapter ? 55 : 0) + kwScore;
    if (standard >= seed.minStandard && standard <= seed.maxStandard) {
      score += 16;
    } else {
      const dist =
        standard < seed.minStandard ? seed.minStandard - standard : standard - seed.maxStandard;
      score -= Math.min(14, dist * 3);
    }

    scored.push({ seed, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const out: YouTubeVideoItem[] = [];
  for (const { seed } of scored) {
    if (!VIDEO_ID_RE.test(seed.videoId) || seen.has(seed.videoId)) continue;
    seen.add(seed.videoId);
    out.push(toVideoItem(seed));
    if (out.length >= limit) break;
  }
  return out;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0] ?? '';
      return VIDEO_ID_RE.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && VIDEO_ID_RE.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return VIDEO_ID_RE.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function makeYouTubeVideoItem(params: {
  videoId: string;
  title: string;
  channel: string;
  duration?: string;
  pinned?: boolean;
}): YouTubeVideoItem {
  return {
    videoId: params.videoId,
    title: params.title,
    channel: params.channel,
    url: `https://www.youtube.com/watch?v=${params.videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${params.videoId}?rel=0&modestbranding=1&autoplay=1`,
    thumbnailUrl: `https://i.ytimg.com/vi/${params.videoId}/hqdefault.jpg`,
    duration: params.duration,
    pinned: params.pinned,
  };
}

/** Deterministic, accurate YouTube search query for any NCERT catalog chapter. */
export function buildDefaultYouTubeQuery(entry: NcertChapterEntry): string {
  const base = entry.isTitled
    ? `${entry.title} ${entry.bookTitle}`
    : `${entry.bookTitle} ${entry.labelKind} ${entry.chapterNumber}`;
  const lang = entry.medium !== 'English' ? entry.medium : '';
  return `${base} Class ${entry.standard} ${lang} NCERT full chapter explanation`
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sync lookup of verified curated videos matching a specific NCERT chapter entry. */
export function getCuratedVideosForChapter(entry: NcertChapterEntry, limit = 3): YouTubeVideoItem[] {
  const candidateIds = [entry.dbId, entry.id, ...(entry.curatedChapterId ? [entry.curatedChapterId] : [])];
  return matchCuratedVideos({
    topic: entry.isTitled ? entry.title : `${entry.bookTitle} ${entry.labelKind} ${entry.chapterNumber}`,
    standard: entry.standard,
    subjectSlug: entry.subjectSlug,
    chapterIds: candidateIds,
    limit,
  });
}

export function buildYouTubeSearchLinks(
  topic: string,
  standard: number,
  subjectSlug?: SubjectSlug | 'all',
  entry?: NcertChapterEntry | null
): YouTubeSearchLink[] {
  const clean = topic.replace(/[“”"']/g, '').replace(/\s+/g, ' ').trim();
  const effectiveTopic =
    entry && !entry.isTitled
      ? `${entry.bookTitle} ${entry.labelKind} ${entry.chapterNumber}`
      : clean;
  const subjectName = entry
    ? entry.ncertSubject
    : subjectSlug && subjectSlug !== 'all'
      ? getSubjectMeta(subjectSlug).shortName
      : '';
  const medium =
    entry &&
    entry.medium !== 'English' &&
    entry.medium.toLowerCase() !== subjectName.toLowerCase()
      ? entry.medium
      : '';

  const mk = (suffix: string) =>
    `${effectiveTopic} Class ${standard} ${medium} ${subjectName} ${suffix}`
      .replace(/\s+/g, ' ')
      .trim();

  const oneShotQ = mk('NCERT full chapter one shot');
  const visualQ = mk('animation explained');
  const solutionsQ = mk('NCERT solutions question answers');

  return [
    {
      kind: 'oneshot',
      label: 'Full Chapter One-Shot',
      subtitle: `Complete Class ${standard} ${subjectName || 'NCERT'} walkthrough`,
      query: oneShotQ,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(oneShotQ)}`,
    },
    {
      kind: 'visual',
      label: 'Animated / Visual Lesson',
      subtitle: 'Step-by-step concept intuition & visuals',
      query: visualQ,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(visualQ)}`,
    },
    {
      kind: 'solutions',
      label: 'NCERT Solutions & Q&A',
      subtitle: 'Exercise questions & exam practice',
      query: solutionsQ,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(solutionsQ)}`,
    },
  ];
}

// ---- Optional official YouTube Data API v3 lookup (safeSearch=strict + title relevance filter) ----

const CACHE_TTL_MS = 30 * 60_000;
const liveCache = new Map<string, { expiresAt: number; result: VideoRecommendationResult }>();
let youtubeOfflineUntil = 0;

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function fetchViaYouTubeApi(
  topic: string,
  query: string,
  limit: number,
  apiKey: string
): Promise<YouTubeVideoItem[] | null> {
  if (Date.now() < youtubeOfflineUntil) return null;
  try {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('relevanceLanguage', 'en');
    url.searchParams.set('maxResults', String(Math.min(6, limit + 2)));
    url.searchParams.set('q', query);
    url.searchParams.set('key', apiKey);

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: { title?: string; channelTitle?: string };
      }>;
    };

    const queryTokens = tokenize(topic);
    const out: YouTubeVideoItem[] = [];
    for (const item of data.items ?? []) {
      const id = item.id?.videoId;
      if (!id || !VIDEO_ID_RE.test(id)) continue;
      const title = decodeHtmlEntities(item.snippet?.title || '');
      if (!title) continue;
      // Require the returned video title to actually mention the topic
      if (queryTokens.length > 0) {
        const titleLow = title.toLowerCase();
        const hits = queryTokens.filter((t) => titleLow.includes(t)).length;
        if (hits < Math.ceil(queryTokens.length * 0.5)) continue;
      }
      out.push({
        videoId: id,
        title,
        channel: decodeHtmlEntities(item.snippet?.channelTitle || 'YouTube'),
        url: `https://www.youtube.com/watch?v=${id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1`,
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    youtubeOfflineUntil = Date.now() + 5 * 60_000;
    return null;
  }
}

// Zero-key fallback: parse public YouTube search results (`ytInitialData` videoRenderer)
// when `YOUTUBE_API_KEY` is not set. Protected by a 3s timeout & offline circuit-breaker.
async function fetchViaYouTubeSearchHtml(
  topic: string,
  query: string,
  limit: number,
  relaxed = false
): Promise<YouTubeVideoItem[] | null> {
  if (Date.now() < youtubeOfflineUntil) return null;
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=IN`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const html = await res.text();
    const marker = 'var ytInitialData = ';
    const start = html.indexOf(marker);
    if (start < 0) return null;
    const from = start + marker.length;
    const end = html.indexOf(';</script>', from);
    if (end < 0 || end - from > 4_000_000) return null;
    const json = JSON.parse(html.slice(from, end)) as unknown;

    const queryTokens = tokenize(topic);
    const out: YouTubeVideoItem[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || out.length >= limit + 4) return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      const rec = node as Record<string, unknown>;
      const vr = rec.videoRenderer as Record<string, unknown> | undefined;
      if (vr && typeof vr === 'object') {
        const id = typeof vr.videoId === 'string' ? vr.videoId : '';
        if (VIDEO_ID_RE.test(id) && !seen.has(id)) {
          const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
          const title = decodeHtmlEntities(
            titleObj?.runs?.map((r) => r.text ?? '').join('') || titleObj?.simpleText || ''
          );
          const ownerObj = vr.ownerText as { runs?: Array<{ text?: string }> } | undefined;
          const channel = decodeHtmlEntities(ownerObj?.runs?.[0]?.text || 'YouTube');
          const lenObj = vr.lengthText as { simpleText?: string } | undefined;
          const duration = lenObj?.simpleText;

          // Skip livestreams & ultra-short clips (< 45s) where length is known
          const isShort = Boolean(
            duration && /^0:[0-3]\d$/.test(duration.trim())
          );
          if (title && !isShort) {
            const titleLow = title.toLowerCase();
            const hits = queryTokens.filter((t) => titleLow.includes(t)).length;
            const minHits = relaxed
              ? Math.min(1, queryTokens.length)
              : Math.ceil(queryTokens.length * 0.45);
            if (queryTokens.length === 0 || hits >= minHits) {
              seen.add(id);
              out.push({
                videoId: id,
                title,
                channel,
                duration,
                url: `https://www.youtube.com/watch?v=${id}`,
                embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1`,
                thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
              });
            }
          }
        }
        return;
      }
      for (const val of Object.values(rec)) walk(val);
    };
    walk(json);
    return out.slice(0, limit);
  } catch {
    youtubeOfflineUntil = Date.now() + 5 * 60_000;
    return null;
  }
}

export async function getRelevantYouTubeVideos(params: {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  limit?: number;
  savedVideos?: YouTubeVideoItem[];
  skipCache?: boolean;
}): Promise<VideoRecommendationResult & { newlyDiscovered?: YouTubeVideoItem[] }> {
  const entry = params.chapterId
    ? getNcertChapterById(params.chapterId) ?? getNcertChapterByCuratedId(params.chapterId)
    : null;
  const rawTopic = params.topic.replace(/\s+/g, ' ').trim();
  const topic = entry
    ? !entry.isTitled
      ? `${entry.bookTitle} ${entry.labelKind} ${entry.chapterNumber}`
      : !rawTopic || rawTopic === 'NCERT Chapter'
        ? entry.title
        : rawTopic
    : rawTopic;
  const standard = Math.max(
    1,
    Math.min(12, Math.round(entry?.standard ?? params.standard ?? 8))
  );
  const subjectSlug = (entry?.subjectSlug ?? params.subjectSlug ?? 'all') as SubjectSlug | 'all';
  const limit = Math.max(1, Math.min(6, params.limit ?? 3));
  const saved = (params.savedVideos ?? []).filter((v) => v && VIDEO_ID_RE.test(v.videoId));

  const cacheKey = `${topic.toLowerCase()}|${standard}|${subjectSlug}|${params.chapterId ?? ''}|${limit}|${saved.map((s) => s.videoId).join(',')}`;
  if (!params.skipCache) {
    const cached = liveCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }
  }

  const searchLinks = buildYouTubeSearchLinks(topic, standard, subjectSlug, entry);
  const candidateIds = Array.from(
    new Set(
      [
        params.chapterId,
        entry?.dbId,
        entry?.id,
        entry?.curatedChapterId,
      ].filter((x): x is string => Boolean(x))
    )
  );
  const curated = matchCuratedVideos({
    topic,
    standard,
    subjectSlug,
    chapterIds: candidateIds,
    limit,
  });

  const existingCount = new Set([...saved, ...curated].map((v) => v.videoId)).size;
  let apiVideos: YouTubeVideoItem[] | null = null;
  let liveHtmlVideos: YouTubeVideoItem[] | null = null;

  if (existingCount < Math.min(limit, 3)) {
    const searchQuery = entry
      ? buildDefaultYouTubeQuery(entry)
      : `${topic} Class ${standard} ${
          subjectSlug !== 'all' ? getSubjectMeta(subjectSlug).shortName : ''
        } NCERT explained`
          .replace(/\s+/g, ' ')
          .trim();

    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (apiKey) {
      apiVideos = await fetchViaYouTubeApi(topic, searchQuery, limit, apiKey);
    }
    if (!apiVideos || apiVideos.length === 0) {
      liveHtmlVideos = await fetchViaYouTubeSearchHtml(
        topic,
        searchQuery,
        limit,
        Boolean(entry && !entry.isTitled)
      );
    }
  }

  const merged: YouTubeVideoItem[] = [];
  const seen = new Set<string>();
  for (const v of [...saved, ...curated, ...(apiVideos ?? []), ...(liveHtmlVideos ?? [])]) {
    if (!VIDEO_ID_RE.test(v.videoId) || seen.has(v.videoId)) continue;
    seen.add(v.videoId);
    merged.push(v);
    if (merged.length >= limit) break;
  }

  const newlyDiscovered = [...(apiVideos ?? []), ...(liveHtmlVideos ?? [])];
  const source: VideoRecommendationResult['source'] =
    apiVideos && apiVideos.length > 0
      ? 'youtube-api'
      : liveHtmlVideos && liveHtmlVideos.length > 0
        ? 'youtube-live'
        : saved.length > 0
          ? 'db-cached'
          : merged.length > 0
            ? 'curated'
            : 'search-only';

  const result: VideoRecommendationResult & { newlyDiscovered?: YouTubeVideoItem[] } = {
    topic,
    standard,
    source,
    sourceLabel:
      source === 'search-only'
        ? 'YouTube Lessons'
        : source === 'youtube-api' || source === 'youtube-live'
          ? 'YouTube Live'
          : source === 'db-cached'
            ? 'Saved · YouTube'
            : 'Verified · YouTube',
    videos: merged,
    searchLinks,
    ...(newlyDiscovered.length > 0 ? { newlyDiscovered } : {}),
  };

  if (liveCache.size > 200) {
    const oldest = liveCache.keys().next().value;
    if (oldest) liveCache.delete(oldest);
  }
  liveCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
  return result;
}
