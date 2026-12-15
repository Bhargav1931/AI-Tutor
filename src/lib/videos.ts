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
    chapterIds: ['c11-math-1', 'c12-math-1'],
    minStandard: 11,
    maxStandard: 12,
    keywords: ['calculus', 'limits', 'derivative', 'derivatives', 'integral', 'integrals', 'antiderivative'],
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
  limit: number;
}): YouTubeVideoItem[] {
  const { topic, standard, chapterId, limit } = params;
  const queryNorm = topic
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = tokenize(topic);

  const scored: Array<{ seed: CuratedVideoSeed; score: number }> = [];

  for (const seed of CURATED_VIDEOS) {
    const exactChapter = Boolean(chapterId && seed.chapterIds.includes(chapterId));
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

export function buildYouTubeSearchLinks(
  topic: string,
  standard: number,
  subjectSlug?: SubjectSlug | 'all'
): YouTubeSearchLink[] {
  const clean = topic.replace(/[“”"']/g, '').replace(/\s+/g, ' ').trim();
  const subjectName =
    subjectSlug && subjectSlug !== 'all' ? getSubjectMeta(subjectSlug).shortName : '';
  const query = `${clean} Class ${standard} ${subjectName} explained`.replace(/\s+/g, ' ').trim();

  return [
    {
      label: `Search YouTube`,
      query,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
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

  let apiVideos: YouTubeVideoItem[] | null = null;
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey && curated.length < limit) {
    const subjectName =
      subjectSlug !== 'all' ? getSubjectMeta(subjectSlug).shortName : '';
    const searchQuery = `${topic} Class ${standard} ${subjectName} explained`
      .replace(/\s+/g, ' ')
      .trim();
    apiVideos = await fetchViaYouTubeApi(topic, searchQuery, limit, apiKey);
  }

  const merged: YouTubeVideoItem[] = [];
  const seen = new Set<string>();
  for (const v of [...curated, ...(apiVideos ?? [])]) {
    if (!VIDEO_ID_RE.test(v.videoId) || seen.has(v.videoId)) continue;
    seen.add(v.videoId);
    merged.push(v);
    if (merged.length >= limit) break;
  }

  const source: VideoRecommendationResult['source'] =
    apiVideos && apiVideos.length > 0
      ? 'youtube-api'
      : merged.length > 0
        ? 'curated'
        : 'search-only';

  const result: VideoRecommendationResult = {
    topic,
    standard,
    source,
    sourceLabel: source === 'search-only' ? 'YouTube Search' : 'YouTube',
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
