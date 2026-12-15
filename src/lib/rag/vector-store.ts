import fs from 'node:fs/promises';
import path from 'node:path';
import type { SubjectSlug, TextbookChapter, TextbookChunk } from '@/types';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import { NCERT_CATALOG, type NcertBookStatus } from '@/data/ncert-catalog';
import { chunkChapter } from './chunker';
import {
  EMBEDDING_DIM,
  cosineSimilarity,
  embedHash384,
  embedQuery,
  embedTexts,
  getConfiguredEmbeddingProvider,
  toPgVectorLiteral,
  type EmbeddingProviderId,
} from './embeddings';
import {
  getSupabaseServiceRoleKey,
  getSupabaseTimeoutMs,
  getSupabaseUrl,
  isSupabaseServiceConfigured,
  isVercelRuntime,
} from '@/lib/env';
import { markSupabaseLive, markSupabaseOffline, shouldAttemptSupabase } from '@/lib/supabase-status';

export type VectorBackendId = 'pgvector' | 'qdrant' | 'local-float32';

interface StoredLocalVector {
  id: string;
  chapterId: string;
  standard: number;
  subjectSlug: SubjectSlug;
  source: 'curated' | 'ncert' | 'uploaded';
  uploadedBy?: string;
  model: EmbeddingProviderId;
  vector: number[];
}

interface LocalVectorFile {
  version: 1;
  dimensions: number;
  model: EmbeddingProviderId;
  updatedAt: string;
  entries: StoredLocalVector[];
}

interface MemVectorEntry {
  id: string;
  chapterId: string;
  standard: number;
  subjectSlug: SubjectSlug;
  source: 'curated' | 'ncert' | 'uploaded';
  uploadedBy?: string;
  model: EmbeddingProviderId;
  vector: Float32Array;
}

export interface VectorSearchHit {
  chunkId: string;
  chapterId: string;
  vectorScore: number;
  ftsScore?: number;
  rrfScore?: number;
  model: string;
  source: string;
}

export interface VectorSearchResponse {
  backend: VectorBackendId;
  embeddingModel: string;
  latencyMs: number;
  hits: VectorSearchHit[];
}

export interface VectorClassStats {
  standard: number;
  catalogBooks: number;
  indexedBooks: number;
  curatedChapters: number;
  ncertChapters: number;
  totalChunks: number;
  embeddedChunks: number;
}

export interface VectorDbStats {
  backend: VectorBackendId;
  supabaseLive: boolean;
  qdrantConfigured: boolean;
  ollamaConfigured: boolean;
  edgeEmbedAvailable: boolean;
  configuredModel: EmbeddingProviderId;
  dimensions: number;
  totalChunks: number;
  embeddedChunks: number;
  curatedChunks: number;
  ncertChunks: number;
  uploadedChunks: number;
  catalogBooks: number;
  indexedBooks: number;
  curatedChapters: number;
  ncertChapters: number;
  tableBytes: number;
  models: Array<{ model: string; chunks: number }>;
  byClass: VectorClassStats[];
  updatedAt: string;
}

export interface NcertBookStatusRow {
  code: string;
  standard: number;
  subjectSlug: SubjectSlug;
  ncertSubject: string;
  title: string;
  medium: string;
  edition: string;
  stream?: string;
  chapterCount: number;
  textbookUrl: string;
  zipUrl: string;
  status: NcertBookStatus;
  indexedChapters: number;
  indexedChunks: number;
  curatedChapters: number;
  embeddingModel?: string | null;
  lastError?: string | null;
  ingestedAt?: string | null;
}

export interface IngestionJobRow {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  classes: number[];
  embeddingModel: string;
  vectorBackend: string;
  booksTotal: number;
  booksDone: number;
  chaptersUpserted: number;
  chunksUpserted: number;
  notes?: string | null;
  error?: string | null;
  startedAt: string;
  finishedAt?: string | null;
}

const DATA_DIR = isVercelRuntime()
  ? path.join('/tmp', 'bookspark-data')
  : path.join(process.cwd(), '.data');
const LOCAL_VECTOR_PATH = path.join(DATA_DIR, 'vector-store.json');

let memIndex: Map<string, MemVectorEntry> | null = null;
let memUpdatedAt = new Date().toISOString();
let memLoading: Promise<Map<string, MemVectorEntry>> | null = null;
let cachedSupabasePrimaryModel: EmbeddingProviderId | null = null;
let cachedSupabaseModelCheckedAt = 0;

function chunkEmbedText(chunk: TextbookChunk): string {
  return `${chunk.chapterTitle} — ${chunk.sectionHeading}. ${chunk.text} ${chunk.keywords.slice(0, 12).join(' ')}`;
}

async function sbRestFetch<T>(
  restPath: string,
  init: RequestInit = {},
  timeoutMs = 3000
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!isSupabaseServiceConfigured() || !shouldAttemptSupabase()) {
    return { ok: false, error: 'Supabase offline or unconfigured' };
  }
  const baseUrl = getSupabaseUrl()!;
  const key = getSupabaseServiceRoleKey()!;
  try {
    const res = await fetch(`${baseUrl}/rest/v1/${restPath}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(Math.max(timeoutMs, getSupabaseTimeoutMs())),
      cache: 'no-store',
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 160)}` };
    }
    markSupabaseLive();
    if (res.status === 204) return { ok: true, data: undefined as T };
    const text = await res.text();
    return { ok: true, data: (text ? JSON.parse(text) : undefined) as T };
  } catch (err) {
    const cause =
      err && typeof err === 'object' && 'cause' in err
        ? (err as { cause?: { code?: string } }).cause?.code
        : undefined;
    const msg = cause || (err instanceof Error ? err.message : 'Network error');
    markSupabaseOffline(msg);
    return { ok: false, error: msg };
  }
}

async function persistLocalIndex(map: Map<string, MemVectorEntry>): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const payload: LocalVectorFile = {
      version: 1,
      dimensions: EMBEDDING_DIM,
      model: 'local/hash-384',
      updatedAt: new Date().toISOString(),
      entries: Array.from(map.values()).map((e) => ({
        id: e.id,
        chapterId: e.chapterId,
        standard: e.standard,
        subjectSlug: e.subjectSlug,
        source: e.source,
        uploadedBy: e.uploadedBy,
        model: e.model,
        vector: Array.from(e.vector),
      })),
    };
    memUpdatedAt = payload.updatedAt;
    const tmp = `${LOCAL_VECTOR_PATH}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(payload), 'utf-8');
    await fs.rename(tmp, LOCAL_VECTOR_PATH);
  } catch {
    // Read-only / transient disk failure should not break request handling
  }
}

async function ensureLocalIndex(): Promise<Map<string, MemVectorEntry>> {
  if (memIndex) return memIndex;
  if (memLoading) return memLoading;

  memLoading = (async () => {
    const map = new Map<string, MemVectorEntry>();
    try {
      const raw = await fs.readFile(LOCAL_VECTOR_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as LocalVectorFile;
      if (parsed?.version === 1 && parsed.dimensions === EMBEDDING_DIM && Array.isArray(parsed.entries)) {
        for (const e of parsed.entries) {
          if (Array.isArray(e.vector) && e.vector.length === EMBEDDING_DIM) {
            map.set(e.id, {
              id: e.id,
              chapterId: e.chapterId,
              standard: e.standard,
              subjectSlug: e.subjectSlug,
              source: e.source,
              uploadedBy: e.uploadedBy,
              model: e.model || 'local/hash-384',
              vector: Float32Array.from(e.vector),
            });
          }
        }
        memUpdatedAt = parsed.updatedAt || new Date().toISOString();
      }
    } catch {
      // Cold boot — build curated hash-384 index automatically below
    }

    // Ensure every curated chunk is indexed locally
    let added = 0;
    for (const ch of CURATED_CHAPTERS) {
      const chunks = chunkChapter(ch);
      for (const c of chunks) {
        if (!map.has(c.id)) {
          map.set(c.id, {
            id: c.id,
            chapterId: c.chapterId,
            standard: c.standard,
            subjectSlug: c.subjectSlug,
            source: ch.source,
            uploadedBy: ch.uploadedBy,
            model: 'local/hash-384',
            vector: Float32Array.from(embedHash384(chunkEmbedText(c))),
          });
          added += 1;
        }
      }
    }

    memIndex = map;
    if (added > 0) {
      void persistLocalIndex(map);
    }
    memLoading = null;
    return map;
  })();

  return memLoading;
}

async function detectPrimarySupabaseModel(): Promise<EmbeddingProviderId> {
  const now = Date.now();
  if (cachedSupabasePrimaryModel && now - cachedSupabaseModelCheckedAt < 120_000) {
    return cachedSupabasePrimaryModel;
  }
  const configured = getConfiguredEmbeddingProvider();
  const res = await sbRestFetch<{ models?: Array<{ model: string; chunks: number }> }>(
    'rpc/get_vector_db_stats',
    { method: 'POST', body: '{}' },
    2000
  );
  if (res.ok && Array.isArray(res.data?.models) && res.data.models.length > 0) {
    const top = res.data.models[0].model as EmbeddingProviderId;
    if (top === 'supabase/gte-small' || top === 'ollama/all-minilm' || top === 'local/hash-384') {
      cachedSupabasePrimaryModel = top;
      cachedSupabaseModelCheckedAt = now;
      return top;
    }
  }
  cachedSupabasePrimaryModel = configured;
  cachedSupabaseModelCheckedAt = now;
  return configured;
}

export async function upsertChapterVectors(
  chapter: TextbookChapter,
  chunks: TextbookChunk[] = chunkChapter(chapter)
): Promise<{ upserted: number; model: EmbeddingProviderId; syncedSupabase: boolean }> {
  if (chunks.length === 0) {
    return { upserted: 0, model: 'local/hash-384', syncedSupabase: false };
  }

  const map = await ensureLocalIndex();
  // Remove stale chunks for this chapter
  for (const [id, entry] of map) {
    if (entry.chapterId === chapter.id) map.delete(id);
  }

  const texts = chunks.map(chunkEmbedText);
  const { vectors, model } = await embedTexts(texts);

  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    map.set(c.id, {
      id: c.id,
      chapterId: c.chapterId,
      standard: c.standard,
      subjectSlug: c.subjectSlug,
      source: chapter.source,
      uploadedBy: chapter.uploadedBy,
      model,
      vector: Float32Array.from(vectors[i]),
    });
  }
  void persistLocalIndex(map);

  // Sync to Supabase pgvector if configured & reachable
  let syncedSupabase = false;
  if (isSupabaseServiceConfigured() && shouldAttemptSupabase()) {
    const rows = chunks.map((c, i) => ({
      id: c.id,
      chapter_id: c.chapterId,
      section_id: c.sectionId,
      book_code: chapter.bookCode ?? null,
      uploaded_by: chapter.uploadedBy ?? null,
      standard: c.standard,
      subject_slug: c.subjectSlug,
      page: c.page,
      chunk_index: c.chunkIndex,
      content: c.text,
      embedding: toPgVectorLiteral(vectors[i]),
      embedding_model: model,
      source: chapter.source,
      token_count: c.text.split(/\s+/).filter(Boolean).length,
      metadata: {
        chapterTitle: c.chapterTitle,
        bookTitle: c.bookTitle,
        sectionHeading: c.sectionHeading,
        keywords: c.keywords.slice(0, 20),
      },
    }));

    const res = await sbRestFetch(
      'textbook_chunks?on_conflict=id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      },
      6000
    );
    syncedSupabase = res.ok;
    if (syncedSupabase) cachedSupabaseModelCheckedAt = 0;
  }

  return { upserted: chunks.length, model, syncedSupabase };
}

export async function deleteChapterVectors(chapterId: string): Promise<void> {
  const map = await ensureLocalIndex();
  let removed = false;
  for (const [id, entry] of map) {
    if (entry.chapterId === chapterId) {
      map.delete(id);
      removed = true;
    }
  }
  if (removed) void persistLocalIndex(map);

  if (isSupabaseServiceConfigured() && shouldAttemptSupabase()) {
    await sbRestFetch(
      `textbook_chunks?chapter_id=eq.${encodeURIComponent(chapterId)}`,
      { method: 'DELETE' },
      2500
    );
  }
}

async function searchQdrant(
  queryVector: number[],
  params: { standard?: number; subjectSlug?: SubjectSlug | 'all'; topK: number }
): Promise<VectorSearchHit[] | null> {
  const baseUrl = process.env.QDRANT_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) return null;
  const collection = process.env.QDRANT_COLLECTION?.trim() || 'bookspark_ncert';
  const apiKey = process.env.QDRANT_API_KEY?.trim();
  const must: Array<Record<string, unknown>> = [];
  if (params.standard) must.push({ key: 'standard', match: { value: params.standard } });
  if (params.subjectSlug && params.subjectSlug !== 'all') {
    must.push({ key: 'subject_slug', match: { value: params.subjectSlug } });
  }
  try {
    const res = await fetch(`${baseUrl}/collections/${collection}/points/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'api-key': apiKey } : {}),
      },
      body: JSON.stringify({
        vector: queryVector,
        limit: params.topK,
        with_payload: true,
        ...(must.length > 0 ? { filter: { must } } : {}),
      }),
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      result?: Array<{ score: number; payload?: Record<string, unknown> }>;
    };
    return (data.result ?? [])
      .filter((r) => typeof r.payload?.chunk_id === 'string')
      .map((r) => ({
        chunkId: String(r.payload!.chunk_id),
        chapterId: String(r.payload!.chapter_id ?? ''),
        vectorScore: Number(r.score) || 0,
        model: String(r.payload!.embedding_model ?? 'qdrant'),
        source: String(r.payload!.source ?? 'ncert'),
      }));
  } catch {
    return null;
  }
}

export async function searchVectors(params: {
  query: string;
  standard?: number;
  subjectSlug?: SubjectSlug | 'all';
  chapterId?: string;
  userId?: string;
  topK?: number;
  extraChunks?: TextbookChunk[];
}): Promise<VectorSearchResponse> {
  const started = performance.now();
  const topK = params.topK ?? 16;

  // 1. Try Supabase pgvector hybrid RRF RPC when reachable
  if (isSupabaseServiceConfigured() && shouldAttemptSupabase()) {
    const targetModel = await detectPrimarySupabaseModel();
    const { vector, model } = await embedQuery(params.query, targetModel);
    const rpcRes = await sbRestFetch<
      Array<{
        id: string;
        chapter_id: string;
        vector_score: number;
        fts_score: number;
        rrf_score: number;
        embedding_model: string;
        source: string;
      }>
    >(
      'rpc/match_textbook_chunks',
      {
        method: 'POST',
        body: JSON.stringify({
          query_embedding: toPgVectorLiteral(vector),
          query_text: params.query,
          match_standard: params.standard ?? null,
          match_subject: params.subjectSlug && params.subjectSlug !== 'all' ? params.subjectSlug : null,
          match_chapter_id: params.chapterId ?? null,
          match_user_id: params.userId ?? null,
          match_model: model,
          match_count: topK,
        }),
      },
      2500
    );

    if (rpcRes.ok && Array.isArray(rpcRes.data)) {
      return {
        backend: 'pgvector',
        embeddingModel: model,
        latencyMs: Math.round((performance.now() - started) * 10) / 10,
        hits: rpcRes.data.map((r) => ({
          chunkId: r.id,
          chapterId: r.chapter_id,
          vectorScore: Number(r.vector_score) || 0,
          ftsScore: Number(r.fts_score) || 0,
          rrfScore: Number(r.rrf_score) || 0,
          model: r.embedding_model || model,
          source: r.source || 'curated',
        })),
      };
    }
  }

  // 2. Try optional self-hosted Qdrant
  if (process.env.QDRANT_URL?.trim()) {
    const { vector, model } = await embedQuery(params.query);
    const qHits = await searchQdrant(vector, {
      standard: params.standard,
      subjectSlug: params.subjectSlug,
      topK,
    });
    if (qHits) {
      return {
        backend: 'qdrant',
        embeddingModel: model,
        latencyMs: Math.round((performance.now() - started) * 10) / 10,
        hits: qHits,
      };
    }
  }

  // 3. Fast in-memory Float32Array cosine search (persisted to .data/vector-store.json)
  const map = await ensureLocalIndex();
  // Ensure any newly passed runtime chunks (e.g. from fresh uploads) exist in memIndex
  if (params.extraChunks) {
    for (const c of params.extraChunks) {
      if (!map.has(c.id)) {
        map.set(c.id, {
          id: c.id,
          chapterId: c.chapterId,
          standard: c.standard,
          subjectSlug: c.subjectSlug,
          source: c.source,
          uploadedBy: c.uploadedBy,
          model: 'local/hash-384',
          vector: Float32Array.from(embedHash384(chunkEmbedText(c))),
        });
      }
    }
  }

  const qVec = Float32Array.from(embedHash384(params.query));
  const scored: VectorSearchHit[] = [];

  for (const entry of map.values()) {
    if (entry.model !== 'local/hash-384') continue;
    if (entry.uploadedBy && entry.uploadedBy !== params.userId) continue;
    if (params.chapterId && entry.chapterId !== params.chapterId) continue;
    if (params.standard && entry.standard !== params.standard) continue;
    if (params.subjectSlug && params.subjectSlug !== 'all' && entry.subjectSlug !== params.subjectSlug) {
      continue;
    }
    const sim = cosineSimilarity(qVec, entry.vector);
    if (sim > 0.04) {
      scored.push({
        chunkId: entry.id,
        chapterId: entry.chapterId,
        vectorScore: Math.round(sim * 10_000) / 10_000,
        model: entry.model,
        source: entry.source,
      });
    }
  }

  scored.sort((a, b) => b.vectorScore - a.vectorScore);
  return {
    backend: 'local-float32',
    embeddingModel: 'local/hash-384',
    latencyMs: Math.round((performance.now() - started) * 10) / 10,
    hits: scored.slice(0, topK),
  };
}

export async function syncCuratedVectors(options: {
  rebuild?: boolean;
  preferredModel?: EmbeddingProviderId;
} = {}): Promise<{
  chapters: number;
  chunks: number;
  model: EmbeddingProviderId;
  localSaved: boolean;
  supabaseSynced: boolean;
  catalogSynced: boolean;
  supabaseError?: string;
}> {
  const allChunks = CURATED_CHAPTERS.flatMap(chunkChapter);
  const texts = allChunks.map(chunkEmbedText);
  const preferred = options.preferredModel ?? getConfiguredEmbeddingProvider();

  // Embed in small batches (edge function accepts up to 64 strings per call)
  const vectors: number[][] = [];
  let usedModel: EmbeddingProviderId = preferred;
  const batchSize = 32;
  for (let i = 0; i < texts.length; i += batchSize) {
    const res = await embedTexts(texts.slice(i, i + batchSize), usedModel);
    usedModel = res.model;
    vectors.push(...res.vectors);
  }

  const map = options.rebuild ? new Map<string, MemVectorEntry>() : await ensureLocalIndex();
  if (!options.rebuild) {
    for (const [id, entry] of map) {
      if (entry.source === 'curated') map.delete(id);
    }
  }
  for (let i = 0; i < allChunks.length; i++) {
    const c = allChunks[i];
    map.set(c.id, {
      id: c.id,
      chapterId: c.chapterId,
      standard: c.standard,
      subjectSlug: c.subjectSlug,
      source: 'curated',
      model: 'local/hash-384',
      vector: Float32Array.from(usedModel === 'local/hash-384' ? vectors[i] : embedHash384(texts[i])),
    });
  }
  memIndex = map;
  await persistLocalIndex(map);

  let supabaseSynced = false;
  let catalogSynced = false;
  let supabaseError: string | undefined;

  if (isSupabaseServiceConfigured() && shouldAttemptSupabase()) {
    const catalogRows = NCERT_CATALOG.map((b) => ({
      code: b.code,
      standard: b.standard,
      subject_slug: b.subjectSlug,
      ncert_subject: b.ncertSubject,
      title: b.title,
      medium: b.medium,
      edition: b.edition,
      stream: b.stream ?? null,
      part: b.part ?? null,
      chapter_count: b.chapterCount,
      textbook_url: b.textbookUrl,
      zip_url: b.zipUrl,
    }));
    const catRes = await sbRestFetch(
      'ncert_books?on_conflict=code&ignore-duplicates=true',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(catalogRows),
      },
      6000
    );
    catalogSynced = catRes.ok;

    let allOk = true;
    for (let i = 0; i < allChunks.length; i += 25) {
      const slice = allChunks.slice(i, i + 25).map((c, j) => ({
        id: c.id,
        chapter_id: c.chapterId,
        section_id: c.sectionId,
        standard: c.standard,
        subject_slug: c.subjectSlug,
        page: c.page,
        chunk_index: c.chunkIndex,
        content: c.text,
        embedding: toPgVectorLiteral(vectors[i + j]),
        embedding_model: usedModel,
        source: 'curated',
        token_count: c.text.split(/\s+/).filter(Boolean).length,
        metadata: {
          chapterTitle: c.chapterTitle,
          bookTitle: c.bookTitle,
          sectionHeading: c.sectionHeading,
          keywords: c.keywords.slice(0, 20),
        },
      }));
      const r = await sbRestFetch(
        'textbook_chunks?on_conflict=id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(slice),
        },
        8000
      );
      if (!r.ok) {
        allOk = false;
        supabaseError = r.error;
        break;
      }
    }
    supabaseSynced = allOk;
    if (allOk) cachedSupabaseModelCheckedAt = 0;
  } else if (isSupabaseServiceConfigured()) {
    supabaseError = 'Supabase is unreachable from this runtime network (saved to local vector store).';
  }

  return {
    chapters: CURATED_CHAPTERS.length,
    chunks: allChunks.length,
    model: usedModel,
    localSaved: true,
    supabaseSynced,
    catalogSynced,
    supabaseError,
  };
}

export async function getVectorDbStats(): Promise<VectorDbStats> {
  const configuredModel = getConfiguredEmbeddingProvider();
  const qdrantConfigured = Boolean(process.env.QDRANT_URL?.trim());
  const ollamaConfigured = Boolean(process.env.OLLAMA_BASE_URL?.trim());
  const edgeEmbedAvailable = isSupabaseServiceConfigured();

  const sbRes = await sbRestFetch<{
    totalChunks: number;
    embeddedChunks: number;
    curatedChunks: number;
    ncertChunks: number;
    uploadedChunks: number;
    catalogBooks: number;
    indexedBooks: number;
    ncertChapters: number;
    curatedChapters: number;
    tableBytes: number;
    models: Array<{ model: string; chunks: number }>;
    byClass: VectorClassStats[];
  }>('rpc/get_vector_db_stats', { method: 'POST', body: '{}' }, 2500);

  if (sbRes.ok && sbRes.data && Array.isArray(sbRes.data.byClass)) {
    return {
      backend: 'pgvector',
      supabaseLive: true,
      qdrantConfigured,
      ollamaConfigured,
      edgeEmbedAvailable,
      configuredModel,
      dimensions: EMBEDDING_DIM,
      ...sbRes.data,
      updatedAt: new Date().toISOString(),
    };
  }

  // Local Float32Array vector store fallback stats
  const map = await ensureLocalIndex();
  const byClass: VectorClassStats[] = [];
  const modelCounts = new Map<string, number>();
  let curatedChunks = 0;
  let ncertChunks = 0;
  let uploadedChunks = 0;

  for (let std = 1; std <= 12; std++) {
    byClass.push({
      standard: std,
      catalogBooks: NCERT_CATALOG.filter((b) => b.standard === std).length,
      indexedBooks: 0,
      curatedChapters: CURATED_CHAPTERS.filter((c) => c.standard === std).length,
      ncertChapters: 0,
      totalChunks: 0,
      embeddedChunks: 0,
    });
  }

  for (const e of map.values()) {
    const row = byClass[e.standard - 1];
    if (row) {
      row.totalChunks += 1;
      row.embeddedChunks += 1;
    }
    if (e.source === 'curated') curatedChunks += 1;
    else if (e.source === 'ncert') ncertChunks += 1;
    else uploadedChunks += 1;
    modelCounts.set(e.model, (modelCounts.get(e.model) ?? 0) + 1);
  }

  let tableBytes = 0;
  try {
    const st = await fs.stat(LOCAL_VECTOR_PATH);
    tableBytes = st.size;
  } catch {
    tableBytes = map.size * EMBEDDING_DIM * 4;
  }

  return {
    backend: qdrantConfigured ? 'qdrant' : 'local-float32',
    supabaseLive: false,
    qdrantConfigured,
    ollamaConfigured,
    edgeEmbedAvailable,
    configuredModel,
    dimensions: EMBEDDING_DIM,
    totalChunks: map.size,
    embeddedChunks: map.size,
    curatedChunks,
    ncertChunks,
    uploadedChunks,
    catalogBooks: NCERT_CATALOG.length,
    indexedBooks: 0,
    curatedChapters: CURATED_CHAPTERS.length,
    ncertChapters: 0,
    tableBytes,
    models: Array.from(modelCounts.entries()).map(([model, chunks]) => ({ model, chunks })),
    byClass,
    updatedAt: memUpdatedAt,
  };
}

export async function listNcertCatalogWithStatus(): Promise<NcertBookStatusRow[]> {
  const curatedByKey = new Map<string, number>();
  for (const ch of CURATED_CHAPTERS) {
    const k = `${ch.standard}:${ch.subjectSlug}`;
    curatedByKey.set(k, (curatedByKey.get(k) ?? 0) + 1);
  }

  const sbRes = await sbRestFetch<
    Array<{
      code: string;
      status: NcertBookStatus;
      indexed_chapters: number;
      indexed_chunks: number;
      embedding_model: string | null;
      last_error: string | null;
      ingested_at: string | null;
    }>
  >(
    'ncert_books?select=code,status,indexed_chapters,indexed_chunks,embedding_model,last_error,ingested_at',
    { method: 'GET' },
    2500
  );

  const remoteByCode = new Map(
    (sbRes.ok && Array.isArray(sbRes.data) ? sbRes.data : []).map((r) => [r.code, r])
  );

  return NCERT_CATALOG.map((b) => {
    const r = remoteByCode.get(b.code);
    return {
      code: b.code,
      standard: b.standard,
      subjectSlug: b.subjectSlug,
      ncertSubject: b.ncertSubject,
      title: b.title,
      medium: b.medium,
      edition: b.edition,
      stream: b.stream,
      chapterCount: b.chapterCount,
      textbookUrl: b.textbookUrl,
      zipUrl: b.zipUrl,
      status: r?.status ?? 'catalog_only',
      indexedChapters: r?.indexed_chapters ?? 0,
      indexedChunks: r?.indexed_chunks ?? 0,
      curatedChapters: b.medium === 'English' ? (curatedByKey.get(`${b.standard}:${b.subjectSlug}`) ?? 0) : 0,
      embeddingModel: r?.embedding_model ?? null,
      lastError: r?.last_error ?? null,
      ingestedAt: r?.ingested_at ?? null,
    };
  });
}

export async function listIngestionJobs(limit = 15): Promise<IngestionJobRow[]> {
  const sbRes = await sbRestFetch<
    Array<{
      id: string;
      status: IngestionJobRow['status'];
      classes: number[];
      embedding_model: string;
      vector_backend: string;
      books_total: number;
      books_done: number;
      chapters_upserted: number;
      chunks_upserted: number;
      notes: string | null;
      error: string | null;
      started_at: string;
      finished_at: string | null;
    }>
  >(
    `vector_ingestion_jobs?select=*&order=started_at.desc&limit=${Math.max(1, Math.min(limit, 50))}`,
    { method: 'GET' },
    2500
  );
  if (!sbRes.ok || !Array.isArray(sbRes.data)) return [];
  return sbRes.data.map((r) => ({
    id: r.id,
    status: r.status,
    classes: Array.isArray(r.classes) ? r.classes : [],
    embeddingModel: r.embedding_model,
    vectorBackend: r.vector_backend,
    booksTotal: r.books_total,
    booksDone: r.books_done,
    chaptersUpserted: r.chapters_upserted,
    chunksUpserted: r.chunks_upserted,
    notes: r.notes,
    error: r.error,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
  }));
}
