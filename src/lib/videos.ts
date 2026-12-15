import type {
  SubjectSlug,
  VideoRecommendationResult,
  YouTubeSearchLink,
  YouTubeVideoItem,
} from '@/types';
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
  reason: string;
}

/**
 * Verified classroom-safe YouTube educational videos mapped to Bookspark's
 * Class 1-12 curriculum. Every videoId below was verified against live YouTube
 * search results. When deployed on Vercel or run locally (where outbound
 * youtube.com is reachable), live YouTube search also discovers fresh videos
 * for any arbitrary topic or uploaded textbook.
 */
const CURATED_VIDEOS: CuratedVideoSeed[] = [
  // Living things & plants (Class 1-4)
  {
    videoId: 'p51FiPO2_kQ',
    title: 'Living and Nonliving Things',
    channel: 'AumSum',
    subjects: ['science'],
    chapterIds: ['c1-sci-1'],
    minStandard: 1,
    maxStandard: 3,
    keywords: ['living', 'nonliving', 'grow', 'breathe', 'move', 'animals', 'plants', 'around us'],
    reason: 'Simple animated intro to living vs. non-living things',
  },
  {
    videoId: 'p3St51F4kE8',
    title: 'Parts Of A Plant',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c2-sci-1', 'c3-sci-1'],
    minStandard: 1,
    maxStandard: 4,
    keywords: ['plant', 'parts', 'roots', 'stem', 'leaf', 'leaves', 'flower', 'seed', 'germination'],
    reason: 'Visual tour of roots, stems, leaves, and flowers',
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
    keywords: ['photosynthesis', 'plants', 'make food', 'sunlight', 'chlorophyll', 'leaves', 'nutrition', 'stomata'],
    reason: 'Friendly animated overview of how plants make food',
  },
  {
    videoId: 'CMiPYHNNg28',
    title: 'Photosynthesis (Updated)',
    channel: 'Amoeba Sisters',
    subjects: ['science', 'biology'],
    chapterIds: ['c7-sci-1', 'c10-sci-1', 'c11-bio-1'],
    minStandard: 7,
    maxStandard: 12,
    keywords: ['photosynthesis', 'chloroplast', 'chlorophyll', 'glucose', 'calvin cycle', 'light reaction', 'atp', 'higher plants', 'autotrophic', 'nutrition'],
    reason: 'Clear diagrammed walkthrough of light reactions & Calvin cycle',
  },
  {
    videoId: '4Eo7JtRA7lg',
    title: 'Cellular Respiration and the Mighty Mitochondria',
    channel: 'Amoeba Sisters',
    subjects: ['science', 'biology'],
    chapterIds: ['c10-sci-1', 'c8-sci-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['respiration', 'cellular respiration', 'atp', 'mitochondria', 'aerobic', 'life processes', 'energy', 'glucose'],
    reason: 'Connects photosynthesis to how cells release energy (ATP)',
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
    keywords: ['photosynthesis', 'quiz', 'review', 'equation', 'calvin cycle', 'reactants', 'products'],
    reason: 'Quick 9-question visual review of photosynthesis',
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
    keywords: ['water cycle', 'evaporation', 'condensation', 'precipitation', 'rain', 'clouds', 'states of matter', 'vapor'],
    reason: 'Engaging breakdown of evaporation, condensation & rain',
  },
  {
    videoId: 'kOtSKlY5Guk',
    title: 'The Water Cycle',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c4-sci-2'],
    minStandard: 2,
    maxStandard: 5,
    keywords: ['water cycle', 'rain', 'water vapour', 'evaporation', 'condensation', 'clouds'],
    reason: 'Short kid-friendly recap of the water cycle',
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
    keywords: ['solar system', 'sun', 'planets', 'earth', 'mars', 'jupiter', 'saturn', 'moon', 'orbit', 'space', 'milky way', 'mercury', 'venus'],
    reason: 'Guided tour of the Sun and all eight planets',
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
    keywords: ['digestion', 'digestive system', 'food', 'stomach', 'intestine', 'nutrients', 'esophagus', 'saliva', 'human digestion', 'energy'],
    reason: 'Traces how food becomes usable nutrients in the body',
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
    keywords: ['fraction', 'fractions', 'numerator', 'denominator', 'parts', 'whole', 'half', 'quarter', 'equal parts'],
    reason: 'Crisp visual intuition for numerators and denominators',
  },
  {
    videoId: 'do_IbHId2Os',
    title: 'Convert Any Fraction to a Decimal',
    channel: 'Math Antics',
    subjects: ['mathematics'],
    chapterIds: ['c4-math-1', 'c6-math-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['fraction', 'decimal', 'convert', 'fractions', 'decimals', 'ratio'],
    reason: 'Links fractions directly to decimals step by step',
  },
  {
    videoId: 'slzAm1tTV5A',
    title: 'Learn Area and Perimeter',
    channel: 'Iken Edu',
    duration: '14:17',
    subjects: ['mathematics'],
    chapterIds: ['c5-math-1', 'c8-math-2'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['perimeter', 'area', 'angles', 'square', 'rectangle', 'boundary', 'shape', 'shapes', 'geometry'],
    reason: 'Covers perimeter and area of squares & rectangles with visuals',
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
    keywords: ['perimeter', 'rectangle', 'sides', 'formula', 'length', 'width'],
    reason: 'Fast 2-minute example finding rectangle perimeter',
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
    keywords: ['globe', 'latitude', 'latitudes', 'longitude', 'longitudes', 'equator', 'meridian', 'poles', 'map', 'directions'],
    reason: 'Explains how globes use latitudes & longitudes to locate places',
  },
  {
    videoId: 'Mozzln4Kg_s',
    title: 'Climate Zones of the Earth & 4 Seasons',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['social-studies', 'science'],
    chapterIds: ['c5-soc-1', 'c4-soc-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['climate', 'climate zones', 'seasons', 'tropical', 'temperate', 'polar', 'equator', 'weather', 'earth'],
    reason: 'Shows why climate changes across latitudes and zones',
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
    keywords: ['light', 'reflection', 'refraction', 'ray', 'mirror', 'beam', 'luminous', 'transparent'],
    reason: 'Clear foundation on what light is and how it travels',
  },
  {
    videoId: 'lOIGOT88Aqc',
    title: 'Shadow',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science'],
    chapterIds: ['c6-sci-1'],
    minStandard: 4,
    maxStandard: 7,
    keywords: ['shadow', 'shadows', 'opaque', 'translucent', 'light', 'dark', 'reflection'],
    reason: 'Explains how opaque objects block light to cast shadows',
  },
  {
    videoId: 'HOFp8bHTN30',
    title: 'The Power of Circuits!',
    channel: 'SciShow Kids',
    subjects: ['science', 'physics'],
    chapterIds: ['c6-sci-2', 'c10-sci-2'],
    minStandard: 4,
    maxStandard: 8,
    keywords: ['electricity', 'circuit', 'circuits', 'battery', 'bulb', 'switch', 'current', 'wire', 'conductor'],
    reason: 'Hands-on visual explanation of closed electric circuits',
  },
  {
    videoId: 'gdGyvGPZ1G0',
    title: 'What is Sound?',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['science', 'physics'],
    chapterIds: ['c8-sci-3'],
    minStandard: 5,
    maxStandard: 9,
    keywords: ['sound', 'vibration', 'vibrations', 'waves', 'pitch', 'amplitude', 'frequency', 'echo', 'loudness'],
    reason: 'Visualizes how vibrations travel as sound waves',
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
    keywords: ['cell', 'cells', 'plant cell', 'animal cell', 'nucleus', 'cytoplasm', 'mitochondria', 'organelles', 'membrane', 'cell wall', 'vacuole', 'chloroplast'],
    reason: 'Memorable tour of every organelle in plant & animal cells',
  },
  {
    videoId: '1aJBToJrlvA',
    title: 'Eukaryopolis — The City of Animal Cells',
    channel: 'CrashCourse / Khan Academy',
    subjects: ['science', 'biology'],
    chapterIds: ['c8-sci-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['cell', 'animal cell', 'eukaryotic', 'organelles', 'nucleus', 'ribosome', 'mitochondria', 'membrane'],
    reason: 'Compares an animal cell to a bustling city',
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
    keywords: ['ecosystem', 'ecosystems', 'food chain', 'environment', 'producers', 'consumers', 'decomposers', 'habitat', 'energy'],
    reason: 'Shows how energy flows across organisms in an ecosystem',
  },
  {
    videoId: 'HoWSO881-Bg',
    title: 'Ecosystem & Nature Conservation',
    channel: 'Peekaboo Kidz (Dr. Binocs)',
    subjects: ['social-studies', 'science'],
    chapterIds: ['c7-soc-1'],
    minStandard: 5,
    maxStandard: 8,
    keywords: ['ecosystem', 'environment', 'conservation', 'nature', 'biotic', 'abiotic', 'forest', 'pollution'],
    reason: 'Covers types of ecosystems and protecting the environment',
  },
  // Pythagoras (Class 8)
  {
    videoId: 's9t7rNhaBp8',
    title: 'Introduction to the Pythagorean Theorem',
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c8-math-2', 'c7-math-1'],
    minStandard: 7,
    maxStandard: 10,
    keywords: ['pythagoras', 'pythagorean', 'theorem', 'hypotenuse', 'right triangle', 'triangle', 'triangles', 'mensuration', 'a2 b2 c2'],
    reason: 'Step-by-step introduction to a² + b² = c² in right triangles',
  },
  {
    videoId: '1ul8g55dYA4',
    title: "Bhaskara's Proof of the Pythagorean Theorem",
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c8-math-2'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['pythagoras', 'pythagorean', 'proof', 'bhaskara', 'geometry', 'triangle'],
    reason: 'Visual proof by 12th-century Indian mathematician Bhaskara',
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
    keywords: ['indus valley', 'harappa', 'harappan', 'mohenjo-daro', 'civilization', 'ancient india', 'great bath', 'seals'],
    reason: 'Lively overview of Harappa, Mohenjo-daro & town planning',
  },
  {
    videoId: 'S83f3hT1BiQ',
    title: 'Ancient Indus Valley Civilization | History for Kids',
    channel: 'History for Kids',
    subjects: ['social-studies'],
    chapterIds: ['c6-soc-1'],
    minStandard: 5,
    maxStandard: 7,
    keywords: ['indus valley', 'harappa', 'mohenjo-daro', 'civilization', 'great bath', 'bricks'],
    reason: 'Illustrated walkthrough tailored for middle-school readers',
  },
  {
    videoId: '5fJl_ZX91l0',
    title: 'The French Revolution: Crash Course European History',
    channel: 'CrashCourse',
    subjects: ['social-studies'],
    chapterIds: ['c9-soc-1'],
    minStandard: 8,
    maxStandard: 12,
    keywords: ['french revolution', 'france', '1789', 'bastille', 'louis', 'estates', 'robespierre', 'national assembly', 'revolution'],
    reason: 'Explains 1789, the Estates-General, and the Rights of Man',
  },
  // Physics: Newton's Laws, Ohm's Law, Kirchhoff, Work/Energy (Class 9-12)
  {
    videoId: 'kWMd_OIu7H4',
    title: "Newton's Laws of Motion: Crash Course",
    channel: 'Physics Crash Course',
    subjects: ['science', 'physics'],
    chapterIds: ['c9-sci-1', 'c8-sci-2'],
    minStandard: 8,
    maxStandard: 11,
    keywords: ['newton', 'laws of motion', 'force', 'inertia', 'momentum', 'acceleration', 'f=ma', 'action reaction', 'friction'],
    reason: 'Concise rundown of inertia and all three laws of motion',
  },
  {
    videoId: 'ZM8ECpBuQYE',
    title: 'Motion in a Straight Line: Crash Course Physics #1',
    channel: 'CrashCourse',
    subjects: ['physics', 'science'],
    chapterIds: ['c9-sci-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['motion', 'velocity', 'displacement', 'acceleration', 'speed', 'kinematics', 'graphs'],
    reason: 'Builds intuition for displacement, velocity & acceleration',
  },
  {
    videoId: '_rSHqvjDksg',
    title: "Ohm's Law",
    channel: 'The Organic Chemistry Tutor',
    subjects: ['science', 'physics'],
    chapterIds: ['c10-sci-2', 'c12-phy-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['ohm', 'ohms law', 'voltage', 'current', 'resistance', 'v=ir', 'electricity', 'series', 'parallel', 'resistor', 'circuit'],
    reason: 'Applies V = IR across series and parallel circuits clearly',
  },
  {
    videoId: '1VaKLjvbWZ0',
    title: "Ohm's Law and Kirchhoff's Laws (Setup)",
    channel: 'Khan Academy',
    subjects: ['physics'],
    chapterIds: ['c12-phy-1', 'c10-sci-2'],
    minStandard: 10,
    maxStandard: 12,
    keywords: ['kirchhoff', 'kvl', 'kcl', 'ohm', 'current electricity', 'circuit analysis', 'resistors', 'loop', 'junction'],
    reason: 'Shows how Ohm’s and Kirchhoff’s laws solve real circuits',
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
    keywords: ['work', 'energy', 'power', 'kinetic energy', 'potential energy', 'joule', 'conservation of energy', 'spring'],
    reason: 'Links work, kinetic/potential energy & power intuitively',
  },
  // Chemistry & Biology (Class 9-12)
  {
    videoId: 'QXT4OVM4vXI',
    title: 'Atomic Hook-Ups — Types of Chemical Bonds',
    channel: 'CrashCourse',
    subjects: ['chemistry', 'science'],
    chapterIds: ['c9-sci-2', 'c11-chem-1'],
    minStandard: 9,
    maxStandard: 12,
    keywords: ['atom', 'atoms', 'molecules', 'electrons', 'bonds', 'ionic', 'covalent', 'structure of the atom', 'chemistry'],
    reason: 'Visualizes how atoms share or transfer electrons into molecules',
  },
  {
    videoId: '1Dx7LDwINLU',
    title: 'Biomolecules (Updated)',
    channel: 'Amoeba Sisters',
    duration: '07:45',
    subjects: ['biology', 'chemistry'],
    chapterIds: ['c12-bio-1'],
    minStandard: 10,
    maxStandard: 12,
    keywords: ['dna', 'rna', 'nucleic acids', 'biomolecules', 'inheritance', 'proteins', 'carbohydrates', 'lipids', 'monomer'],
    reason: 'Covers nucleic acids (DNA/RNA) alongside core biomolecules',
  },
  // Math (Class 10-12)
  {
    videoId: 'zpE-CfCvXiE',
    title: 'Solving Quadratic Equations — Basic Example',
    channel: 'Khan Academy',
    subjects: ['mathematics'],
    chapterIds: ['c10-math-1', 'c9-math-1'],
    minStandard: 9,
    maxStandard: 11,
    keywords: ['quadratic', 'quadratic equation', 'equations', 'roots', 'factoring', 'discriminant', 'parabola', 'polynomials'],
    reason: 'Walks cleanly through solving a quadratic equation',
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
    keywords: ['trigonometry', 'sin', 'cos', 'tan', 'sine', 'cosine', 'tangent', 'sohcahtoa', 'right triangle', 'ratios'],
    reason: 'Quick beginner intuition for sine, cosine, and tangent',
  },
  {
    videoId: 'WUvTyaaNkzM',
    title: 'The Essence of Calculus',
    channel: '3Blue1Brown',
    duration: '17:05',
    subjects: ['mathematics'],
    chapterIds: ['c11-math-1', 'c12-math-1'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['calculus', 'limits', 'derivatives', 'derivative', 'integrals', 'integral', 'fundamental theorem', 'slope', 'area under curve'],
    reason: 'Iconic visual intro tying limits, derivatives & integrals together',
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
    reason: seed.reason,
    minStandard: seed.minStandard,
    maxStandard: seed.maxStandard,
    verifiedCurated: true,
  };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'how', 'what', 'why', 'our', 'your', 'its', 'are',
  'was', 'were', 'that', 'this', 'into', 'about', 'class', 'chapter', 'intro', 'introduction',
  'basic', 'basics', 'explain', 'explained', 'rough', 'idea', 'of', 'in', 'to', 'on', 'by', 'an',
]);

function matchCuratedVideos(params: {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  limit: number;
}): YouTubeVideoItem[] {
  const { topic, standard, subjectSlug, chapterId, limit } = params;
  const queryLower = topic.toLowerCase();
  const tokens = tokenize(topic);

  const scored = CURATED_VIDEOS.map((seed) => {
    let score = 0;

    if (chapterId && seed.chapterIds.includes(chapterId)) {
      score += 55;
    }

    for (const kw of seed.keywords) {
      const kwLow = kw.toLowerCase();
      if (kwLow.includes(' ')) {
        if (queryLower.includes(kwLow)) score += 28;
      } else if (tokens.includes(kwLow)) {
        score += 14;
      } else if (tokens.some((t) => t.length >= 4 && (kwLow.startsWith(t) || t.startsWith(kwLow)))) {
        score += 7;
      }
    }

    const titleLow = seed.title.toLowerCase();
    for (const t of tokens) {
      if (t.length >= 3 && titleLow.includes(t)) score += 8;
    }

    if (subjectSlug && subjectSlug !== 'all' && seed.subjects.includes(subjectSlug)) {
      score += 4;
    }

    if (score >= 14) {
      // Favor videos aimed at the student's age/standard
      if (standard >= seed.minStandard && standard <= seed.maxStandard) {
        score += 16;
      } else {
        const dist =
          standard < seed.minStandard ? seed.minStandard - standard : standard - seed.maxStandard;
        score -= Math.min(14, dist * 3);
      }
    }

    return { seed, score };
  })
    .filter((entry) => entry.score >= 16)
    .sort((a, b) => b.score - a.score);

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

export function buildYouTubeSearchLinks(
  topic: string,
  standard: number,
  subjectSlug?: SubjectSlug | 'all'
): YouTubeSearchLink[] {
  const clean = topic.replace(/[“”"']/g, '').replace(/\s+/g, ' ').trim();
  const subjectName =
    subjectSlug && subjectSlug !== 'all' ? getSubjectMeta(subjectSlug).shortName : '';
  const levelHint = standard <= 5 ? `for kids Class ${standard}` : `Class ${standard}`;

  const q1 = `${clean} ${levelHint} ${subjectName} explained animation`.replace(/\s+/g, ' ').trim();
  const q2 = `${clean} Class ${standard} NCERT Khan Academy`.replace(/\s+/g, ' ').trim();
  const q3 = `${clean} ${subjectName} quick revision examples`.replace(/\s+/g, ' ').trim();

  return [
    {
      label: 'Animated concept videos',
      query: q1,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q1)}`,
    },
    {
      label: `Class ${standard} / NCERT lessons`,
      query: q2,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q2)}`,
    },
    {
      label: 'Examples & quick revision',
      query: q3,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q3)}`,
    },
  ];
}

// ---- Live YouTube discovery (with fast circuit breaker + cache) ----

const CACHE_TTL_MS = 30 * 60_000;
const liveCache = new Map<string, { expiresAt: number; result: VideoRecommendationResult }>();
let youtubeOfflineUntil = 0;

function isYouTubeCircuitOpen(): boolean {
  return Date.now() < youtubeOfflineUntil;
}

function tripYouTubeCircuit(): void {
  youtubeOfflineUntil = Date.now() + 5 * 60_000;
}

async function fetchViaYouTubeApi(
  query: string,
  limit: number,
  apiKey: string
): Promise<YouTubeVideoItem[] | null> {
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
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
      }>;
    };
    const out: YouTubeVideoItem[] = [];
    for (const item of data.items ?? []) {
      const id = item.id?.videoId;
      if (!id || !VIDEO_ID_RE.test(id)) continue;
      out.push({
        videoId: id,
        title: decodeHtmlEntities(item.snippet?.title || 'Educational video'),
        channel: decodeHtmlEntities(item.snippet?.channelTitle || 'YouTube'),
        url: `https://www.youtube.com/watch?v=${id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1`,
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    tripYouTubeCircuit();
    return null;
  }
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function extractVideoRenderers(node: unknown, acc: YouTubeVideoItem[], seen: Set<string>, limit: number): void {
  if (!node || typeof node !== 'object' || acc.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      extractVideoRenderers(item, acc, seen, limit);
      if (acc.length >= limit) return;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    const vr = obj.videoRenderer as {
      videoId?: string;
      title?: { runs?: Array<{ text?: string }>; simpleText?: string };
      ownerText?: { runs?: Array<{ text?: string }> };
      longBylineText?: { runs?: Array<{ text?: string }> };
      lengthText?: { simpleText?: string };
    };
    const id = vr.videoId;
    const duration = vr.lengthText?.simpleText;
    // Skip live streams (no duration) and invalid IDs
    if (id && VIDEO_ID_RE.test(id) && duration && !seen.has(id)) {
      const title =
        vr.title?.runs?.map((r) => r.text ?? '').join('').trim() ||
        vr.title?.simpleText?.trim() ||
        '';
      const channel =
        vr.ownerText?.runs?.[0]?.text?.trim() ||
        vr.longBylineText?.runs?.[0]?.text?.trim() ||
        'YouTube';
      if (title) {
        seen.add(id);
        acc.push({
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
    return;
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      extractVideoRenderers(val, acc, seen, limit);
      if (acc.length >= limit) return;
    }
  }
}

async function fetchViaPublicYouTubeSearch(
  query: string,
  limit: number
): Promise<YouTubeVideoItem[] | null> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=IN`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const html = await res.text();
    const marker = 'var ytInitialData = ';
    const startIdx = html.indexOf(marker);
    if (startIdx < 0) return null;
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(';</script>', jsonStart);
    if (endIdx < 0) return null;
    const parsed = JSON.parse(html.slice(jsonStart, endIdx)) as unknown;
    const out: YouTubeVideoItem[] = [];
    extractVideoRenderers(parsed, out, new Set(), limit);
    return out;
  } catch {
    tripYouTubeCircuit();
    return null;
  }
}

export async function getRelevantYouTubeVideos(params: {
  topic: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  limit?: number;
}): Promise<VideoRecommendationResult> {
  const topic = params.topic.replace(/\s+/g, ' ').trim();
  const standard = Math.max(1, Math.min(12, Math.round(params.standard || 8)));
  const subjectSlug = params.subjectSlug ?? 'all';
  const limit = Math.max(1, Math.min(6, params.limit ?? 3));

  const cacheKey = `${topic.toLowerCase()}|${standard}|${subjectSlug}|${params.chapterId ?? ''}|${limit}`;
  const cached = liveCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const searchLinks = buildYouTubeSearchLinks(topic, standard, subjectSlug);
  const curated = matchCuratedVideos({
    topic,
    standard,
    subjectSlug,
    chapterId: params.chapterId,
    limit,
  });

  const subjectName =
    subjectSlug !== 'all' ? getSubjectMeta(subjectSlug).shortName : '';
  const searchQuery = `${topic} ${standard <= 5 ? `for kids Class ${standard}` : `Class ${standard}`} ${subjectName} explained`
    .replace(/\s+/g, ' ')
    .trim();

  let liveVideos: YouTubeVideoItem[] | null = null;
  let source: VideoRecommendationResult['source'] = curated.length > 0 ? 'curated' : 'search-only';

  if (!isYouTubeCircuitOpen()) {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (apiKey) {
      liveVideos = await fetchViaYouTubeApi(searchQuery, limit, apiKey);
      if (liveVideos && liveVideos.length > 0) source = 'youtube-api';
    }
    if ((!liveVideos || liveVideos.length === 0) && !isYouTubeCircuitOpen() && curated.length < limit) {
      liveVideos = await fetchViaPublicYouTubeSearch(searchQuery, limit);
      if (liveVideos && liveVideos.length > 0) source = 'youtube-live';
    }
  }

  // Merge: keep verified curated hits first (guaranteed classroom-safe), fill remaining slots with live YouTube results
  const merged: YouTubeVideoItem[] = [];
  const seen = new Set<string>();
  const ordered =
    source === 'youtube-api'
      ? [...(liveVideos ?? []), ...curated]
      : [...curated, ...(liveVideos ?? [])];

  for (const v of ordered) {
    if (!VIDEO_ID_RE.test(v.videoId) || seen.has(v.videoId)) continue;
    seen.add(v.videoId);
    merged.push(v);
    if (merged.length >= limit) break;
  }

  const sourceLabel =
    source === 'youtube-api'
      ? 'YouTube · Live Search'
      : source === 'youtube-live'
        ? curated.length > 0
          ? 'Curated + YouTube Live'
          : 'YouTube · Live Search'
        : merged.length > 0
          ? 'Curated Educational Picks'
          : 'Direct YouTube Search';

  const result: VideoRecommendationResult = {
    topic,
    standard,
    source: merged.length > 0 ? source : 'search-only',
    sourceLabel,
    videos: merged,
    searchLinks,
  };

  if (liveCache.size > 120) {
    const oldest = liveCache.keys().next().value;
    if (oldest) liveCache.delete(oldest);
  }
  liveCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
  return result;
}
