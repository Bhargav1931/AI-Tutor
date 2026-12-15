import type { Citation, SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';
import { chunkChapter, expandQueryTokens, tokenize } from './chunker';
import { getSubjectMeta } from '@/lib/subjects';

export interface RankedChunk {
  chunk: TextbookChunk;
  rawScore: number;
  normalizedScore: number; // 0..100
  matchedTerms: string[];
  baseMatches: number;
  coveredGroups: number;
  baseTotal: number;
  titleOrKwMatches: number;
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

function hasStrongCoverage(r: RankedChunk, pinned: boolean): boolean {
  if (pinned) return true;
  const { baseTotal, baseMatches, coveredGroups, titleOrKwMatches, rawScore } = r;
  if (baseTotal === 0) return false;
  if (baseMatches === 0) return false;
  if (baseTotal === 1) {
    return titleOrKwMatches >= 1 || rawScore >= 4.5;
  }
  if (baseTotal === 2) {
    // Both concepts must appear and at least one must be a title/keyword term
    // (rejects accidental 2-word body-only collisions like "car" + "work").
    return coveredGroups >= 2 && baseMatches >= 2 && titleOrKwMatches >= 1 && rawScore >= 5.5;
  }
  if (baseTotal === 3) {
    // Either all 3 concepts appear, or 2 of 3 are strong title/keyword matches
    return (
      coveredGroups >= 3 ||
      (coveredGroups >= 2 && baseMatches >= 2 && titleOrKwMatches >= 2 && rawScore >= 18)
    );
  }
  // 4+ terms: natural-language question — require at least 50% concept coverage & title/keyword anchor
  const minCovered = Math.max(3, Math.ceil(baseTotal * 0.5));
  return baseMatches >= 2 && coveredGroups >= minCovered && titleOrKwMatches >= 1 && rawScore >= 6.0;
}

function scorePool(
  pool: TextbookChunk[],
  allChunks: TextbookChunk[],
  rawQuery: string,
  targetStandard: number
): RankedChunk[] {
  if (pool.length === 0) return [];
  const { base, expanded, groups } = expandQueryTokens(rawQuery);
  const allQueryTerms = [...base, ...expanded];
  if (base.length === 0) return [];

  const lowerQuery = rawQuery.toLowerCase().trim();
  const N = Math.max(1, allChunks.length);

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
    const uniq = new Set(
      tokenize(`${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text} ${chunk.keywords.join(' ')}`)
    );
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
    let titleOrKwMatches = 0;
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
        const inTitle = titleTokens.has(term);
        const inKw = kwSet.has(term);
        if (inTitle) bm25 += idf * 1.45;
        if (inKw) bm25 += idf * 0.65;
        if (inTitle || inKw) titleOrKwMatches += 1;
      }
    }

    for (const term of expanded) {
      const termDf = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const f = tf.get(term) ?? 0;
      if (f > 0) {
        matchedTerms.add(term);
        bm25 += 0.4 * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * dl) / avgDocLen)));
        if (titleTokens.has(term) || kwSet.has(term)) {
          bm25 += 0.5 * idf;
          titleOrKwMatches += 1;
        }
      }
    }

    if (bm25 <= 0 || baseMatches === 0) continue;

    let coveredGroups = 0;
    for (const g of groups) {
      if ((tf.get(g.base) ?? 0) > 0 || g.synonyms.some((s) => (tf.get(s) ?? 0) > 0)) {
        coveredGroups += 1;
      }
    }

    const cosine = qNormSq > 0 && dNormSq > 0 ? tfIdfDot / (Math.sqrt(qNormSq) * Math.sqrt(dNormSq)) : 0;
    let score = bm25 * (1 + 0.35 * cosine);

    const haystack = `${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text}`.toLowerCase();
    if (lowerQuery.length >= 6 && haystack.includes(lowerQuery)) {
      score *= 1.45;
    }

    if (base.length >= 2) {
      const ratio = coveredGroups / base.length;
      score *= 0.55 + 0.75 * ratio;
    }

    if (chunk.source === 'uploaded') {
      score *= 1.08;
    }

    const dist = Math.abs(chunk.standard - targetStandard);
    const stdMultiplier =
      dist === 0 ? 1.35 : dist === 1 ? 1.05 : dist === 2 ? 0.92 : dist <= 4 ? 0.8 : 0.7;
    score *= stdMultiplier;

    results.push({
      chunk,
      rawScore: score,
      normalizedScore: 0,
      matchedTerms: Array.from(matchedTerms),
      baseMatches,
      coveredGroups,
      baseTotal: base.length,
      titleOrKwMatches,
    });
  }

  results.sort((a, b) => b.rawScore - a.rawScore);

  const topRaw = results[0]?.rawScore ?? 1;
  for (const r of results) {
    const rel = r.rawScore / topRaw;
    const strength = Math.min(1, r.rawScore / 14);
    r.normalizedScore = Math.max(10, Math.min(99, Math.round((rel * 0.45 + strength * 0.55) * 99)));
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
  const pinned = Boolean(chapterId);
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

  // If pinned to a specific chapter and the query is generic (e.g. "summarize"), return its opening chunks
  if (chapterId && ranked.length === 0 && pool.length > 0) {
    ranked = pool.slice(0, topK).map((chunk, i) => ({
      chunk,
      rawScore: 8 - i,
      normalizedScore: Math.max(70, 92 - i * 6),
      matchedTerms: chunk.keywords.slice(0, 4),
      baseMatches: 1,
      coveredGroups: 1,
      baseTotal: 1,
      titleOrKwMatches: 1,
    }));
  }

  const isPrimaryStrong = () =>
    ranked.length > 0 && hasStrongCoverage(ranked[0], pinned) && ranked[0].rawScore >= 4.0;

  // 2. If exact standard had no strong hit, check same/related subject across other classes
  if (!pinned && !isPrimaryStrong() && !includeOtherStandards) {
    const sameSubjectAllStd =
      subjectSlug !== 'all'
        ? allChunks.filter(
            (c) =>
              c.subjectSlug === subjectSlug ||
              (subjectSlug === 'science' &&
                ['physics', 'chemistry', 'biology'].includes(c.subjectSlug)) ||
              (['physics', 'chemistry', 'biology'].includes(subjectSlug) &&
                c.subjectSlug === 'science')
          )
        : allChunks;
    const expandedRanked = scorePool(sameSubjectAllStd, allChunks, query, standard);
    if (
      expandedRanked.length > 0 &&
      hasStrongCoverage(expandedRanked[0], false) &&
      expandedRanked[0].rawScore >= 4.2
    ) {
      ranked = expandedRanked;
      pool = sameSubjectAllStd;
      crossStandardFallback = expandedRanked[0].chunk.standard !== standard;
    }
  }

  // 3. Only if still no strong hit and user picked a single subject, try all subjects (same standard first)
  if (!pinned && subjectSlug !== 'all' && !isPrimaryStrong()) {
    const allStdPool = includeOtherStandards
      ? allChunks
      : allChunks.filter((c) => c.standard === standard);
    let broader = scorePool(allStdPool, allChunks, query, standard);
    if (!(broader.length > 0 && hasStrongCoverage(broader[0], false) && broader[0].rawScore >= 4.2)) {
      broader = scorePool(allChunks, allChunks, query, standard);
    }
    if (broader.length > 0 && hasStrongCoverage(broader[0], false) && broader[0].rawScore >= 5.0) {
      ranked = broader;
      pool = allChunks;
      crossSubjectFallback = true;
      crossStandardFallback = broader[0].chunk.standard !== standard;
    }
  }

  const top = ranked[0];
  const topScore = top?.rawScore ?? 0;
  const strongTop = Boolean(top) && hasStrongCoverage(top, pinned) && topScore >= 3.8;

  const confidence: 'high' | 'medium' | 'low' = !strongTop
    ? 'low'
    : topScore >= 7.5
      ? 'high'
      : 'medium';

  // Keep only genuinely relevant chunks; on low confidence return empty citations so we never cite unrelated chapters
  const selected: RankedChunk[] = [];
  if (confidence !== 'low') {
    const chapterCount = new Map<string, number>();
    const minKeepScore = Math.max(3.5, topScore * 0.35);
    for (const r of ranked) {
      if (!pinned && r.rawScore < minKeepScore) break;
      if (!pinned && !hasStrongCoverage(r, false) && selected.length >= 1) continue;
      const count = chapterCount.get(r.chunk.chapterId) ?? 0;
      if (count >= 2 && selected.length >= 2) continue;
      selected.push(r);
      chapterCount.set(r.chunk.chapterId, count + 1);
      if (selected.length >= topK) break;
    }
  }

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
