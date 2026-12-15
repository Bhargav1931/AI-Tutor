import type { Citation, SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';
import { chunkChapter, expandQueryTokens, tokenize } from './chunker';
import { getSubjectMeta } from '@/lib/subjects';

export interface RankedChunk {
  chunk: TextbookChunk;
  rawScore: number;
  normalizedScore: number; // 0..100
  matchedTerms: string[];
  baseMatches: number;
  baseTotal: number;
}

export interface RetrievalOptions {
  chapters: TextbookChapter[];
  query: string;
  standard: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  includeOtherStandards?: boolean;
  topK?: number;
}

export interface RetrievalResult {
  ranked: RankedChunk[];
  citations: Citation[];
  confidence: 'high' | 'medium' | 'low';
  crossStandardFallback: boolean;
  crossSubjectFallback: boolean;
  totalIndexedChunks: number;
  searchedChunks: number;
}

function scorePool(
  pool: TextbookChunk[],
  allChunks: TextbookChunk[],
  rawQuery: string,
  targetStandard: number
): RankedChunk[] {
  if (pool.length === 0) return [];
  const { base, expanded } = expandQueryTokens(rawQuery);
  const allQueryTerms = [...base, ...expanded];
  if (allQueryTerms.length === 0) return [];

  const lowerQuery = rawQuery.toLowerCase().trim();
  const N = Math.max(1, allChunks.length);

  // Document frequency across full corpus for IDF
  const df = new Map<string, number>();
  let totalDocLen = 0;
  const docTokensList = pool.map((chunk) => {
    const toks = tokenize(
      `${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text} ${chunk.keywords.join(' ')}`
    );
    totalDocLen += toks.length;
    return toks;
  });
  const avgDocLen = Math.max(20, totalDocLen / pool.length);

  for (const chunk of allChunks) {
    const uniq = new Set(tokenize(`${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text} ${chunk.keywords.join(' ')}`));
    for (const q of allQueryTerms) {
      if (uniq.has(q)) df.set(q, (df.get(q) ?? 0) + 1);
    }
  }

  const k1 = 1.5;
  const b = 0.75;
  const results: RankedChunk[] = [];

  for (let i = 0; i < pool.length; i++) {
    const chunk = pool[i];
    const docTokens = docTokensList[i];
    const dl = docTokens.length;
    const tf = new Map<string, number>();
    for (const t of docTokens) tf.set(t, (tf.get(t) ?? 0) + 1);

    const titleTokens = new Set(tokenize(`${chunk.chapterTitle} ${chunk.sectionHeading}`));
    const kwSet = new Set(chunk.keywords);

    let bm25 = 0;
    let tfIdfDot = 0;
    let qNormSq = 0;
    let dNormSq = 0;
    let baseMatches = 0;
    const matchedTerms = new Set<string>();

    for (const term of base) {
      const termDf = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const f = tf.get(term) ?? 0;
      qNormSq += idf * idf;
      if (f > 0) {
        baseMatches += 1;
        matchedTerms.add(term);
        bm25 += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * dl) / avgDocLen)));
        const w = (1 + Math.log(f)) * idf;
        tfIdfDot += w * idf;
        dNormSq += w * w;
        if (titleTokens.has(term)) bm25 += idf * 1.45;
        if (kwSet.has(term)) bm25 += idf * 0.65;
      }
    }

    for (const term of expanded) {
      const termDf = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const f = tf.get(term) ?? 0;
      if (f > 0) {
        matchedTerms.add(term);
        bm25 += 0.42 * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * dl) / avgDocLen)));
        if (titleTokens.has(term)) bm25 += 0.55 * idf;
      }
    }

    if (bm25 <= 0) continue;

    // Cosine bonus
    const cosine = qNormSq > 0 && dNormSq > 0 ? tfIdfDot / (Math.sqrt(qNormSq) * Math.sqrt(dNormSq)) : 0;
    let score = bm25 * (1 + 0.35 * cosine);

    // Exact phrase match bonus
    const haystack = `${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text}`.toLowerCase();
    if (lowerQuery.length >= 6 && haystack.includes(lowerQuery)) {
      score *= 1.45;
    }

    // Coverage ratio bonus/penalty for multi-word queries
    if (base.length >= 2) {
      const ratio = baseMatches / base.length;
      if (base.length >= 4 && baseMatches <= 1) {
        score *= 0.35;
      } else if (baseMatches > 0) {
        score *= 0.72 + 0.55 * ratio;
      } else {
        score *= 0.55;
      }
    }

    // Uploaded user textbook gets slight helpful preference when equal
    if (chunk.source === 'uploaded') {
      score *= 1.08;
    }

    // Standard proximity multiplier
    const dist = Math.abs(chunk.standard - targetStandard);
    const stdMultiplier =
      dist === 0 ? 1.45 : dist === 1 ? 1.05 : dist === 2 ? 0.9 : dist <= 4 ? 0.78 : 0.66;
    score *= stdMultiplier;

    results.push({
      chunk,
      rawScore: score,
      normalizedScore: 0,
      matchedTerms: Array.from(matchedTerms),
      baseMatches,
      baseTotal: base.length,
    });
  }

  results.sort((a, b) => b.rawScore - a.rawScore);

  const topRaw = results[0]?.rawScore ?? 1;
  for (const r of results) {
    const rel = r.rawScore / topRaw;
    const strength = Math.min(1, r.rawScore / 11);
    r.normalizedScore = Math.max(28, Math.min(99, Math.round((rel * 0.65 + strength * 0.35) * 99)));
  }

  return results;
}

function buildExcerpt(text: string, matchedTerms: string[]): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 290) return clean;
  const lower = clean.toLowerCase();
  let bestPos = 0;
  for (const term of matchedTerms) {
    const idx = lower.indexOf(term);
    if (idx >= 0) {
      bestPos = Math.max(0, idx - 80);
      break;
    }
  }
  const slice = clean.slice(bestPos, bestPos + 290).trim();
  return `${bestPos > 0 ? '…' : ''}${slice}${bestPos + 290 < clean.length ? '…' : ''}`;
}

export function retrieveChunks(options: RetrievalOptions): RetrievalResult {
  const {
    chapters,
    query,
    standard,
    subjectSlug = 'all',
    chapterId,
    includeOtherStandards = false,
    topK = 4,
  } = options;

  const allChunks = chapters.flatMap(chunkChapter);
  let crossStandardFallback = false;
  let crossSubjectFallback = false;

  // 1. Primary scoped pool
  let pool = allChunks;
  if (chapterId) {
    pool = allChunks.filter((c) => c.chapterId === chapterId);
  } else {
    if (subjectSlug !== 'all') {
      pool = pool.filter((c) => c.subjectSlug === subjectSlug);
    }
    if (!includeOtherStandards) {
      pool = pool.filter((c) => c.standard === standard);
    }
  }

  let ranked = scorePool(pool, allChunks, query, standard);

  // If pinned to a specific chapter and user asked a general question like "summarize this", return its opening chunks
  if (chapterId && ranked.length === 0 && pool.length > 0) {
    ranked = pool.slice(0, topK).map((chunk, i) => ({
      chunk,
      rawScore: 8 - i,
      normalizedScore: Math.max(70, 92 - i * 6),
      matchedTerms: chunk.keywords.slice(0, 4),
      baseMatches: 1,
      baseTotal: 1,
    }));
  }

  // 2. If user's exact standard + subject returned weak/no matches, expand thoughtfully & mark fallback
  if (!chapterId && (ranked.length === 0 || ranked[0].rawScore < 3.0)) {
    if (!includeOtherStandards) {
      const sameSubjectAllStd =
        subjectSlug !== 'all'
          ? allChunks.filter((c) => c.subjectSlug === subjectSlug || (subjectSlug === 'science' && ['physics', 'chemistry', 'biology'].includes(c.subjectSlug)) || (['physics', 'chemistry', 'biology'].includes(subjectSlug) && c.subjectSlug === 'science'))
          : allChunks;
      const expandedRanked = scorePool(sameSubjectAllStd, allChunks, query, standard);
      if (expandedRanked.length > 0 && expandedRanked[0].rawScore >= 3.2) {
        ranked = expandedRanked;
        pool = sameSubjectAllStd;
        crossStandardFallback = true;
      }
    }
  }

  // 3. If still empty/very weak and scoped to a single subject, search across all subjects
  if (!chapterId && subjectSlug !== 'all' && (ranked.length === 0 || ranked[0].rawScore < 2.8)) {
    const allStdPool = includeOtherStandards ? allChunks : allChunks.filter((c) => c.standard === standard);
    let broader = scorePool(allStdPool, allChunks, query, standard);
    if (broader.length === 0 || broader[0].rawScore < 2.8) {
      broader = scorePool(allChunks, allChunks, query, standard);
      if (broader.length > 0 && broader[0].chunk.standard !== standard) crossStandardFallback = true;
    }
    if (broader.length > 0 && broader[0].rawScore >= 3.2) {
      ranked = broader;
      pool = allChunks;
      crossSubjectFallback = true;
    }
  }

  // Deduplicate near-identical overlapping chunks while allowing up to 2 chunks per chapter
  const selected: RankedChunk[] = [];
  const chapterCount = new Map<string, number>();
  for (const r of ranked) {
    const count = chapterCount.get(r.chunk.chapterId) ?? 0;
    if (count >= 2 && selected.length >= 2) continue;
    selected.push(r);
    chapterCount.set(r.chunk.chapterId, count + 1);
    if (selected.length >= topK) break;
  }

  const top = selected[0];
  const topScore = top?.rawScore ?? 0;
  const sparseMatch =
    Boolean(top) &&
    ((top!.baseTotal >= 5 && top!.baseMatches <= 1) ||
      (top!.baseTotal >= 4 && top!.baseMatches <= 1 && top!.chunk.standard !== standard) ||
      (top!.baseTotal >= 2 && top!.baseMatches === 0 && topScore < 5.0));

  const confidence: 'high' | 'medium' | 'low' =
    sparseMatch || topScore < 3.0 ? 'low' : topScore >= 6.5 ? 'high' : 'medium';

  const citations: Citation[] = selected.map((r, idx) => ({
    index: idx + 1,
    chunkId: r.chunk.id,
    chapterId: r.chunk.chapterId,
    sectionId: r.chunk.sectionId,
    chapterTitle: r.chunk.chapterTitle,
    bookTitle: r.chunk.bookTitle,
    sectionHeading: r.chunk.sectionHeading,
    subjectSlug: r.chunk.subjectSlug,
    subjectName: getSubjectMeta(r.chunk.subjectSlug).name,
    standard: r.chunk.standard,
    page: r.chunk.page,
    excerpt: buildExcerpt(r.chunk.text, r.matchedTerms),
    score: r.normalizedScore,
  }));

  return {
    ranked: selected,
    citations,
    confidence,
    crossStandardFallback,
    crossSubjectFallback,
    totalIndexedChunks: allChunks.length,
    searchedChunks: pool.length,
  };
}
