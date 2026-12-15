import type { Citation, SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';
import { chunkChapter, expandQueryTokens, tokenize } from './chunker';
import { searchVectors, type VectorBackendId } from './vector-store';
import { getSubjectMeta } from '@/lib/subjects';

export interface RankedChunk {
  chunk: TextbookChunk;
  rawScore: number;
  normalizedScore: number; // 0..100
  vectorScore?: number;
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
  userId?: string;
  vectorScores?: Map<string, number>;
}

export interface RetrievalResult {
  ranked: RankedChunk[];
  citations: Citation[];
  confidence: 'high' | 'medium' | 'low';
  crossStandardFallback: boolean;
  crossSubjectFallback: boolean;
  totalIndexedChunks: number;
  searchedChunks: number;
  vectorBackend?: VectorBackendId;
  embeddingModel?: string;
  vectorLatencyMs?: number;
  totalLatencyMs?: number;
}

interface CachedChunkTokens {
  dl: number;
  tf: Map<string, number>;
  uniq: Set<string>;
  titleTokens: Set<string>;
  kwSet: Set<string>;
  haystack: string;
}

const chunkTokenCache = new WeakMap<TextbookChunk, CachedChunkTokens>();

function getChunkTokens(chunk: TextbookChunk): CachedChunkTokens {
  const hit = chunkTokenCache.get(chunk);
  if (hit) return hit;
  const toks = tokenize(
    `${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text} ${chunk.keywords.join(' ')}`
  );
  const tf = new Map<string, number>();
  for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
  const cached: CachedChunkTokens = {
    dl: toks.length,
    tf,
    uniq: new Set(tf.keys()),
    titleTokens: new Set(tokenize(`${chunk.chapterTitle} ${chunk.sectionHeading}`)),
    kwSet: new Set(chunk.keywords),
    haystack: `${chunk.chapterTitle} ${chunk.sectionHeading} ${chunk.text}`.toLowerCase(),
  };
  chunkTokenCache.set(chunk, cached);
  return cached;
}

let cachedCorpusSig = '';
let cachedCorpusDf = new Map<string, number>();

function getCorpusDf(allChunks: TextbookChunk[]): Map<string, number> {
  const sig = `${allChunks.length}:${allChunks[0]?.id ?? ''}:${allChunks[allChunks.length - 1]?.id ?? ''}`;
  if (sig === cachedCorpusSig && cachedCorpusDf.size > 0) return cachedCorpusDf;
  const df = new Map<string, number>();
  for (const chunk of allChunks) {
    const { uniq } = getChunkTokens(chunk);
    for (const tok of uniq) df.set(tok, (df.get(tok) ?? 0) + 1);
  }
  cachedCorpusSig = sig;
  cachedCorpusDf = df;
  return df;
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
  targetStandard: number,
  vectorScores?: Map<string, number>
): RankedChunk[] {
  if (pool.length === 0) return [];
  const { base, expanded, groups } = expandQueryTokens(rawQuery);
  if (base.length === 0) return [];

  const lowerQuery = rawQuery.toLowerCase().trim();
  const N = Math.max(1, allChunks.length);
  const df = getCorpusDf(allChunks);

  let totalDocLen = 0;
  const docStatsList = pool.map((chunk) => {
    const stats = getChunkTokens(chunk);
    totalDocLen += stats.dl;
    return stats;
  });
  const avgDocLen = Math.max(20, totalDocLen / pool.length);

  const k1 = 1.5;
  const b = 0.75;
  const results: RankedChunk[] = [];

  for (let i = 0; i < pool.length; i++) {
    const chunk = pool[i];
    const { dl, tf, titleTokens, kwSet, haystack } = docStatsList[i];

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
    const vecSim = vectorScores?.get(chunk.id);
    let score = bm25 * (1 + 0.35 * cosine + (vecSim && vecSim > 0 ? 0.32 * Math.min(1, vecSim) : 0));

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
      vectorScore: vecSim,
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
    vectorScores,
  } = options;
  const started = performance.now();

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

  let ranked = scorePool(pool, allChunks, query, standard, vectorScores);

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
    const expandedRanked = scorePool(sameSubjectAllStd, allChunks, query, standard, vectorScores);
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
    let broader = scorePool(allStdPool, allChunks, query, standard, vectorScores);
    if (!(broader.length > 0 && hasStrongCoverage(broader[0], false) && broader[0].rawScore >= 4.2)) {
      broader = scorePool(allChunks, allChunks, query, standard, vectorScores);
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
    totalLatencyMs: Math.round((performance.now() - started) * 10) / 10,
  };
}

/**
 * Async hybrid retrieval: queries the active vector DB (Supabase pgvector HNSW,
 * Qdrant, or persisted local Float32Array index) and fuses cosine similarity
 * with cached BM25 + TF-IDF while preserving the strict anti-hallucination gate.
 */
export async function retrieveChunksHybrid(options: RetrievalOptions): Promise<RetrievalResult> {
  const started = performance.now();
  const allChunks = options.chapters.flatMap(chunkChapter);
  const uploadedOnly = allChunks.filter((c) => c.source !== 'curated');

  const vecRes = await searchVectors({
    query: options.query,
    standard: options.includeOtherStandards || options.chapterId ? undefined : options.standard,
    subjectSlug: options.chapterId ? 'all' : options.subjectSlug,
    chapterId: options.chapterId,
    userId: options.userId,
    topK: 24,
    extraChunks: uploadedOnly,
  });

  const vectorScores = new Map<string, number>();
  for (const h of vecRes.hits) {
    vectorScores.set(h.chunkId, h.vectorScore);
  }

  const result = retrieveChunks({ ...options, vectorScores });
  return {
    ...result,
    vectorBackend: vecRes.backend,
    embeddingModel: vecRes.embeddingModel,
    vectorLatencyMs: vecRes.latencyMs,
    totalLatencyMs: Math.round((performance.now() - started) * 10) / 10,
  };
}

export interface RetrievalInspectionCandidate {
  chunkId: string;
  chapterId: string;
  chapterTitle: string;
  sectionHeading: string;
  bookTitle: string;
  standard: number;
  subjectSlug: SubjectSlug;
  page: number;
  source: string;
  rawScore: number;
  normalizedScore: number;
  vectorScore: number | null;
  baseMatches: number;
  coveredGroups: number;
  baseTotal: number;
  titleOrKwMatches: number;
  passedGate: boolean;
  excerpt: string;
}

/**
 * Detailed inspection trace for the Developer Console RAG & Vector Inspector.
 */
export async function inspectRetrieval(
  options: RetrievalOptions & { mode?: 'hybrid' | 'vector' | 'lexical' }
): Promise<{
  mode: 'hybrid' | 'vector' | 'lexical';
  confidence: 'high' | 'medium' | 'low';
  vectorBackend: VectorBackendId | 'none';
  embeddingModel: string;
  vectorLatencyMs: number;
  totalLatencyMs: number;
  baseTokens: string[];
  expandedTokens: string[];
  totalIndexedChunks: number;
  candidates: RetrievalInspectionCandidate[];
}> {
  const started = performance.now();
  const mode = options.mode ?? 'hybrid';
  const allChunks = options.chapters.flatMap(chunkChapter);
  const chunkById = new Map(allChunks.map((c) => [c.id, c]));
  const { base, expanded } = expandQueryTokens(options.query);

  let vectorBackend: VectorBackendId | 'none' = 'none';
  let embeddingModel = 'none';
  let vectorLatencyMs = 0;
  const vectorScores = new Map<string, number>();

  if (mode !== 'lexical') {
    const vecRes = await searchVectors({
      query: options.query,
      standard: options.includeOtherStandards || options.chapterId ? undefined : options.standard,
      subjectSlug: options.chapterId ? 'all' : options.subjectSlug,
      chapterId: options.chapterId,
      userId: options.userId,
      topK: 20,
      extraChunks: allChunks.filter((c) => c.source !== 'curated'),
    });
    vectorBackend = vecRes.backend;
    embeddingModel = vecRes.embeddingModel;
    vectorLatencyMs = vecRes.latencyMs;
    for (const h of vecRes.hits) vectorScores.set(h.chunkId, h.vectorScore);
  }

  let pool = allChunks;
  if (options.chapterId) pool = allChunks.filter((c) => c.chapterId === options.chapterId);
  else {
    if (options.subjectSlug && options.subjectSlug !== 'all') {
      pool = pool.filter((c) => c.subjectSlug === options.subjectSlug);
    }
    if (!options.includeOtherStandards) {
      pool = pool.filter((c) => c.standard === options.standard);
    }
  }

  if (mode === 'vector') {
    const candidates: RetrievalInspectionCandidate[] = Array.from(vectorScores.entries())
      .map(([id, sim]) => ({ chunk: chunkById.get(id), sim }))
      .filter((x): x is { chunk: TextbookChunk; sim: number } => Boolean(x.chunk))
      .sort((a, b) => b.sim - a.sim)
      .slice(0, options.topK ?? 10)
      .map(({ chunk, sim }) => ({
        chunkId: chunk.id,
        chapterId: chunk.chapterId,
        chapterTitle: chunk.chapterTitle,
        sectionHeading: chunk.sectionHeading,
        bookTitle: chunk.bookTitle,
        standard: chunk.standard,
        subjectSlug: chunk.subjectSlug,
        page: chunk.page,
        source: chunk.source,
        rawScore: Math.round(sim * 1000) / 1000,
        normalizedScore: Math.round(Math.max(0, Math.min(1, sim)) * 100),
        vectorScore: Math.round(sim * 10000) / 10000,
        baseMatches: 0,
        coveredGroups: 0,
        baseTotal: base.length,
        titleOrKwMatches: 0,
        passedGate: sim >= 0.25,
        excerpt: buildExcerpt(chunk.text, base),
      }));
    const topSim = candidates[0]?.vectorScore ?? 0;
    return {
      mode,
      confidence: topSim >= 0.42 ? 'high' : topSim >= 0.25 ? 'medium' : 'low',
      vectorBackend,
      embeddingModel,
      vectorLatencyMs,
      totalLatencyMs: Math.round((performance.now() - started) * 10) / 10,
      baseTokens: base,
      expandedTokens: expanded,
      totalIndexedChunks: allChunks.length,
      candidates,
    };
  }

  const scored = scorePool(
    pool,
    allChunks,
    options.query,
    options.standard,
    mode === 'hybrid' ? vectorScores : undefined
  );
  const full = retrieveChunks({
    ...options,
    vectorScores: mode === 'hybrid' ? vectorScores : undefined,
  });

  const pinned = Boolean(options.chapterId);
  const seen = new Set<string>();
  const combined: RankedChunk[] = [];
  for (const r of [...full.ranked, ...scored]) {
    if (seen.has(r.chunk.id)) continue;
    seen.add(r.chunk.id);
    combined.push(r);
  }
  const candidates: RetrievalInspectionCandidate[] = combined
    .slice(0, options.topK ?? 10)
    .map((r) => ({
      chunkId: r.chunk.id,
      chapterId: r.chunk.chapterId,
      chapterTitle: r.chunk.chapterTitle,
      sectionHeading: r.chunk.sectionHeading,
      bookTitle: r.chunk.bookTitle,
      standard: r.chunk.standard,
      subjectSlug: r.chunk.subjectSlug,
      page: r.chunk.page,
      source: r.chunk.source,
      rawScore: Math.round(r.rawScore * 100) / 100,
      normalizedScore: r.normalizedScore,
      vectorScore: r.vectorScore != null ? Math.round(r.vectorScore * 10000) / 10000 : null,
      baseMatches: r.baseMatches,
      coveredGroups: r.coveredGroups,
      baseTotal: r.baseTotal,
      titleOrKwMatches: r.titleOrKwMatches,
      passedGate: hasStrongCoverage(r, pinned) && r.rawScore >= 3.8,
      excerpt: buildExcerpt(r.chunk.text, r.matchedTerms),
    }));

  return {
    mode,
    confidence: full.confidence,
    vectorBackend,
    embeddingModel,
    vectorLatencyMs,
    totalLatencyMs: Math.round((performance.now() - started) * 10) / 10,
    baseTokens: base,
    expandedTokens: expanded,
    totalIndexedChunks: allChunks.length,
    candidates,
  };
}
