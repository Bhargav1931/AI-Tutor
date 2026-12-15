import crypto from 'node:crypto';
import type { ChapterSection, SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'because', 'been', 'between', 'both', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'done', 'during', 'each', 'explain', 'find', 'for',
  'from', 'get', 'give', 'had', 'has', 'have', 'help', 'her', 'here', 'him', 'his', 'how', 'i',
  'if', 'in', 'into', 'is', 'it', 'its', 'just', 'like', 'make', 'many', 'may', 'me', 'more',
  'most', 'much', 'must', 'my', 'no', 'not', 'of', 'on', 'one', 'only', 'or', 'other', 'our',
  'out', 'over', 'please', 'quiz', 'say', 'see', 'she', 'should', 'show', 'simple', 'so', 'some',
  'step', 'steps', 'story', 'such', 'tell', 'test', 'than', 'that', 'the', 'their', 'them', 'then',
  'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too', 'two', 'understand', 'up',
  'us', 'use', 'used', 'using', 'very', 'was', 'way', 'we', 'were', 'what', 'when', 'where',
  'which', 'while', 'who', 'why', 'will', 'with', 'without', 'would', 'you', 'your', 'diagram',
  'flashcards', 'analogy', 'compare', 'difference', 'example', 'examples', 'walk', 'about', 'mean',
  'means', 'called', 'also', 'always', 'every', 'all', 'any', 'into', 'onto', 'upon',
]);

export function stemToken(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) w = w.slice(0, -3) + 'y';
  else if (w.endsWith('es') && w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && w.length > 3) w = w.slice(0, -1);
  if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  return w;
}

export function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/co₂/g, 'co2 carbon dioxide')
    .replace(/h₂o/g, 'h2o water')
    .replace(/o₂/g, 'o2 oxygen')
    .replace(/c₆h₁₂o₆/g, 'glucose c6h12o6')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/[^a-z0-9\s]/g, ' ');
  return cleaned
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    .map(stemToken)
    .filter((t) => t.length >= 2);
}

const SYNONYM_MAP: Record<string, string[]> = {
  photosynthesi: ['chlorophyll', 'stomata', 'sunlight', 'glucose', 'leaf', 'plant', 'food', 'oxygen', 'chloroplast'],
  food: ['glucose', 'starch', 'photosynthesis', 'nutrition', 'digestion', 'plant'],
  plant: ['leaf', 'root', 'stem', 'photosynthesis', 'seed', 'chlorophyll', 'chloroplast'],
  leaf: ['photosynthesis', 'chlorophyll', 'stomata', 'chloroplast', 'plant'],
  rain: ['water', 'cycle', 'precipitation', 'condensation', 'evaporation', 'cloud'],
  cloud: ['condensation', 'evaporation', 'water', 'cycle', 'precipitation'],
  powerhouse: ['mitochondria', 'atp', 'energy', 'cell'],
  cell: ['nucleus', 'mitochondria', 'cytoplasm', 'membrane', 'organelle', 'vacuole', 'chloroplast'],
  dna: ['rna', 'gene', 'chromosome', 'helix', 'replication', 'transcription', 'translation'],
  knife: ['pressure', 'area', 'force', 'sharp', 'pascal'],
  pressure: ['force', 'area', 'pascal', 'atmospheric'],
  newton: ['inertia', 'force', 'momentum', 'acceleration', 'motion', 'action', 'reaction'],
  cricket: ['newton', 'momentum', 'force', 'motion', 'acceleration'],
  catch: ['newton', 'momentum', 'force', 'time'],
  seatbelt: ['inertia', 'newton', 'motion'],
  ohm: ['voltage', 'current', 'resistance', 'circuit', 'electricity', 'volt', 'ampere'],
  resistor: ['ohm', 'parallel', 'series', 'resistance', 'circuit', 'electricity'],
  circuit: ['electricity', 'current', 'battery', 'cell', 'conductor', 'insulator', 'ohm'],
  voltage: ['potential', 'difference', 'ohm', 'volt', 'current', 'electricity'],
  kirchhoff: ['kcl', 'kvl', 'junction', 'loop', 'current', 'electricity', 'emf'],
  pythagora: ['hypotenuse', 'right', 'triangle', 'ladder', 'theorem'],
  hypotenuse: ['pythagora', 'right', 'triangle', 'trigonometry'],
  ladder: ['pythagora', 'hypotenuse', 'triangle'],
  trig: ['trigonometry', 'sin', 'cos', 'tan', 'angle', 'triangle'],
  trigonometry: ['sin', 'cos', 'tan', 'soh', 'cah', 'toa', 'triangle'],
  quadratic: ['discriminant', 'root', 'parabola', 'factor', 'equation'],
  fraction: ['numerator', 'denominator', 'equivalent', 'pizza', 'half', 'quarter'],
  pizza: ['fraction', 'numerator', 'denominator'],
  gandhi: ['satyagraha', 'dandi', 'salt', 'nationalism', 'non', 'cooperation'],
  salt: ['dandi', 'gandhi', 'civil', 'disobedience', 'nationalism'],
  bastille: ['french', 'revolution', '1789', 'estate'],
  harappa: ['indus', 'valley', 'mohenjo', 'daro', 'citadel', 'civilization'],
  constitution: ['ambedkar', 'fundamental', 'right', 'federalism', 'secularism', 'democracy'],
  heat: ['conduction', 'convection', 'radiation', 'temperature', 'breeze'],
  sound: ['vibration', 'frequency', 'amplitude', 'pitch', 'loudness', 'hertz', 'vacuum'],
  mirror: ['reflection', 'concave', 'convex', 'light', 'focal', 'lens'],
  lens: ['refraction', 'dioptre', 'focal', 'snell', 'light', 'concave', 'convex'],
  calculus: ['limit', 'derivative', 'integral', 'differentiation', 'integration', 'slope'],
  derivative: ['limit', 'calculus', 'slope', 'tangent', 'rate'],
  integral: ['antiderivative', 'calculus', 'area', 'definite'],
  bohr: ['atom', 'quantum', 'orbital', 'heisenberg', 'electron'],
  simile: ['metaphor', 'personification', 'alliteration', 'figurative', 'literary'],
  planet: ['solar', 'system', 'sun', 'earth', 'venus', 'mars', 'jupiter', 'orbit'],
  venus: ['planet', 'solar', 'system', 'hottest'],
  stomach: ['digestion', 'intestine', 'mouth', 'saliva', 'food'],
  cramp: ['lactic', 'acid', 'anaerobic', 'respiration', 'muscle'],
};

export function expandQueryTokens(rawQuery: string): { base: string[]; expanded: string[] } {
  const base = tokenize(rawQuery);
  const extra = new Set<string>();
  for (const t of base) {
    const syns = SYNONYM_MAP[t];
    if (syns) {
      for (const s of syns) extra.add(stemToken(s));
    }
  }
  return { base, expanded: Array.from(extra).filter((t) => !base.includes(t)) };
}

function splitIntoOverlappingWindows(text: string, maxChars = 720, overlap = 130): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [clean];
  const windows: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if ((current + ' ' + s).trim().length <= maxChars) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) windows.push(current);
      const tail = current.slice(-overlap).trim();
      current = tail ? `${tail} ${s}` : s;
    }
  }
  if (current) windows.push(current);
  return windows;
}

export function chunkChapter(chapter: TextbookChapter): TextbookChunk[] {
  const chunks: TextbookChunk[] = [];
  let globalIdx = 0;

  for (const section of chapter.sections) {
    const combinedBody = [
      section.content,
      section.keyPoints.length > 0 ? `Key points: ${section.keyPoints.join(' ')}` : '',
      section.callout ? `${section.callout.title}: ${section.callout.text}` : '',
      section.workedExample
        ? `Worked example — ${section.workedExample.title}: ${section.workedExample.problem} ${section.workedExample.solutionSteps.join(' ')} Answer: ${section.workedExample.answer}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const windows = splitIntoOverlappingWindows(combinedBody, 760, 140);

    for (const win of windows) {
      const termKeywords = (section.keyTerms ?? []).flatMap((kt) => tokenize(kt.term));
      const tagKeywords = chapter.tags.flatMap(tokenize);
      const headingKeywords = tokenize(`${chapter.title} ${section.heading}`);
      chunks.push({
        id: `${chapter.id}__${section.id}__${globalIdx}`,
        chapterId: chapter.id,
        sectionId: section.id,
        standard: chapter.standard,
        subjectSlug: chapter.subjectSlug,
        bookTitle: chapter.bookTitle,
        chapterTitle: chapter.title,
        sectionHeading: section.heading,
        page: section.page,
        chunkIndex: globalIdx,
        text: win,
        keywords: Array.from(new Set([...headingKeywords, ...termKeywords, ...tagKeywords])),
        keyTerms: section.keyTerms ?? [],
        formulas: section.formulas ?? [],
        workedExample: section.workedExample,
        diagram: section.diagram,
        analogyHint: section.analogyHint,
        storySeed: section.storySeed,
        myth: section.myth,
        activity: section.activity,
        source: chapter.source,
        uploadedBy: chapter.uploadedBy,
      });
      globalIdx += 1;
    }
  }

  return chunks;
}

export function parseUploadedTextToChapter(input: {
  title: string;
  bookTitle: string;
  subjectSlug: SubjectSlug;
  standard: number;
  rawText: string;
  fileName: string;
  userId: string;
  chapterNumber?: number;
}): TextbookChapter {
  const normalized = input.rawText.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n');

  const rawSections: Array<{ heading: string; page: number; lines: string[] }> = [];
  let currentPage = 1;
  let currentHeading = input.title.trim() || 'Overview';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (body.length > 0) {
      rawSections.push({ heading: currentHeading, page: currentPage, lines: buffer });
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (rawLine.includes('\f')) {
      currentPage += 1;
    }
    const pageMarker = line.match(/^[-–—\s]*page\s+(\d+)[-–—\s]*$/i);
    if (pageMarker) {
      currentPage = Math.max(1, parseInt(pageMarker[1], 10));
      continue;
    }
    const mdHeading = line.match(/^#{1,3}\s+(.{3,100})$/);
    const numHeading = line.match(/^(\d+(?:\.\d+)*)\s+([A-Z][A-Za-z0-9\s,&:'’()-]{3,80})$/);
    if (mdHeading) {
      flush();
      currentHeading = mdHeading[1].trim();
      continue;
    }
    if (numHeading && line.length < 90 && !line.endsWith('.')) {
      flush();
      currentHeading = `${numHeading[1]} ${numHeading[2].trim()}`;
      continue;
    }
    buffer.push(rawLine);
  }
  flush();

  // If the whole PDF came in as one big wall of text, split neatly into ~1100-char sections
  let sectionBuckets = rawSections;
  if (sectionBuckets.length === 0) {
    sectionBuckets = [{ heading: input.title, page: 1, lines: [normalized] }];
  } else if (sectionBuckets.length === 1 && normalized.length > 1800) {
    const paragraphs = normalized
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    sectionBuckets = [];
    let partIdx = 1;
    let acc: string[] = [];
    let accLen = 0;
    for (const p of paragraphs) {
      acc.push(p);
      accLen += p.length;
      if (accLen >= 1100) {
        sectionBuckets.push({
          heading: partIdx === 1 ? 'Introduction & Core Concepts' : `Part ${partIdx}: Continued Notes`,
          page: partIdx,
          lines: acc,
        });
        partIdx += 1;
        acc = [];
        accLen = 0;
      }
    }
    if (acc.length > 0) {
      sectionBuckets.push({
        heading: partIdx === 1 ? 'Core Concepts' : `Part ${partIdx}: Summary & Details`,
        page: partIdx,
        lines: acc,
      });
    }
  }

  const chapterId = `upl_${crypto.randomUUID().slice(0, 12)}`;
  const sections: ChapterSection[] = sectionBuckets.map((bucket, idx) => {
    const joined = bucket.lines.join('\n').trim();
    const bulletPoints = bucket.lines
      .map((l) => l.trim())
      .filter((l) => /^([-•*]|\d+[.)])\s+/.test(l))
      .map((l) => l.replace(/^([-•*]|\d+[.)])\s+/, '').trim())
      .filter((l) => l.length >= 12)
      .slice(0, 5);

    const formulas = bucket.lines
      .map((l) => l.trim())
      .filter((l) => l.length >= 5 && l.length <= 90 && /[=→]/.test(l) && !/^https?:/i.test(l))
      .slice(0, 4);

    const prose = joined.replace(/\s+/g, ' ').trim();
    const sentences = prose.match(/[^.!?]+[.!?]+/g) ?? [];
    const autoPoints =
      bulletPoints.length > 0
        ? bulletPoints
        : sentences
            .map((s) => s.trim())
            .filter((s) => s.length >= 25 && s.length <= 180)
            .slice(0, 3);

    // Extract "Term: definition" pairs automatically if present
    const keyTerms = bucket.lines
      .map((l) => l.trim().replace(/^[-•*]\s+/, ''))
      .map((l) => l.match(/^([A-Z][A-Za-z\s-]{2,32}):\s+(.{15,180})$/))
      .filter((m): m is RegExpMatchArray => Boolean(m))
      .map((m) => ({ term: m[1].trim(), definition: m[2].trim() }))
      .slice(0, 4);

    return {
      id: `${chapterId}-s${idx + 1}`,
      heading: bucket.heading,
      page: bucket.page,
      content: prose,
      keyPoints: autoPoints,
      formulas: formulas.length > 0 ? formulas : undefined,
      keyTerms: keyTerms.length > 0 ? keyTerms : undefined,
    };
  });

  const maxPage = Math.max(...sections.map((s) => s.page), 1);
  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  const freq = new Map<string, number>();
  for (const tok of tokenize(normalized.slice(0, 8000))) {
    freq.set(tok, (freq.get(tok) ?? 0) + 1);
  }
  const topTags = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w]) => w);

  const firstSentence =
    (sections[0]?.content.match(/[^.!?]+[.!?]+/)?.[0] ?? sections[0]?.content.slice(0, 160) ?? '')
      .trim() || `Uploaded textbook material from ${input.fileName}.`;

  return {
    id: chapterId,
    standard: Math.max(1, Math.min(12, Math.round(input.standard))),
    subjectSlug: input.subjectSlug,
    chapterNumber: input.chapterNumber ?? 99,
    title: input.title.trim(),
    bookTitle: input.bookTitle.trim() || `Uploaded · ${input.fileName}`,
    summary: firstSentence.length > 180 ? firstSentence.slice(0, 177) + '…' : firstSentence,
    estimatedMinutes: Math.max(3, Math.min(45, Math.ceil(wordCount / 170))),
    pageRange: maxPage > 1 ? `pp. 1–${maxPage}` : 'p. 1',
    difficulty: 'Core',
    tags: topTags,
    sections,
    source: 'uploaded',
    uploadedBy: input.userId,
    fileName: input.fileName,
    createdAt: new Date().toISOString(),
  };
}
