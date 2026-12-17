import { tokenize } from './chunker';
import { getOllamaBaseUrl, getOllamaEmbedModel } from '@/lib/env';

export const EMBEDDING_DIM = 384;

export type EmbeddingProviderId = 'local/hash-384' | 'ollama/all-minilm';

export interface EmbeddingResult {
  vector: number[];
  model: EmbeddingProviderId;
  dimensions: number;
}

/**
 * 32-bit FNV-1a hash (unsigned). Matches `scripts/ingest-ncert.py`'s `hash384`
 * embedder so local offline vectors and Python-ingested vectors share the exact
 * same 384-dimensional cosine space.
 */
function fnv1a32(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function addHashedFeature(vec: Float32Array, feature: string, weight: number): void {
  const h1 = fnv1a32(feature, 0x811c9dc5);
  const h2 = fnv1a32(feature, 0x9e3779b1);
  const idx = h1 % EMBEDDING_DIM;
  const sign = (h2 & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

/**
 * Zero-dependency, deterministic, L2-normalized 384-dim feature-hashed embedding.
 * Combines stemmed word unigrams, word bigrams, and character 4-grams so both
 * exact textbook terms and morphological variants align closely under cosine similarity.
 * Works immediately on Vercel, Docker, Windows, Mac, and Linux with zero API keys.
 */
export function embedHash384(text: string): number[] {
  const vec = new Float32Array(EMBEDDING_DIM);
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return Array.from(vec);

  const tokens = tokenize(cleaned).slice(0, 600);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);

  for (const [tok, count] of tf) {
    const w = 1 + Math.log(count);
    addHashedFeature(vec, `w:${tok}`, w * 1.4);
    if (tok.length >= 4) {
      const padded = `^${tok}$`;
      const maxG = Math.min(padded.length - 3, 12);
      for (let i = 0; i < maxG; i++) {
        addHashedFeature(vec, `c:${padded.slice(i, i + 4)}`, w * 0.32);
      }
    }
  }

  for (let i = 0; i + 1 < tokens.length; i++) {
    addHashedFeature(vec, `b:${tokens[i]}_${tokens[i + 1]}`, 0.9);
  }

  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      vec[i] = Math.round((vec[i] / norm) * 1_000_000) / 1_000_000;
    }
  }
  return Array.from(vec);
}

export function cosineSimilarity(a: Float32Array | number[], b: Float32Array | number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    const av = a[i];
    const bv = b[i];
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function embedViaOllama(inputs: string[]): Promise<number[][] | null> {
  const baseUrl = getOllamaBaseUrl();
  if (!baseUrl) return null;
  const model = getOllamaEmbedModel();
  try {
    const res = await fetch(`${baseUrl}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: inputs }),
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { embeddings?: number[][] };
    if (!Array.isArray(data.embeddings) || data.embeddings.length !== inputs.length) return null;
    if (data.embeddings[0]?.length !== EMBEDDING_DIM) return null;
    return data.embeddings;
  } catch {
    return null;
  }
}

export function getConfiguredEmbeddingProvider(): EmbeddingProviderId {
  const explicit = process.env.EMBEDDING_PROVIDER?.trim().toLowerCase();
  if (explicit === 'ollama' || explicit === 'ollama/all-minilm') {
    return 'ollama/all-minilm';
  }
  return 'local/hash-384';
}

export async function embedTexts(
  texts: string[],
  preferred?: EmbeddingProviderId
): Promise<{ vectors: number[][]; model: EmbeddingProviderId }> {
  if (texts.length === 0) {
    return { vectors: [], model: preferred ?? getConfiguredEmbeddingProvider() };
  }
  const provider = preferred ?? getConfiguredEmbeddingProvider();

  if (provider === 'ollama/all-minilm') {
    const out = await embedViaOllama(texts);
    if (out) return { vectors: out, model: 'ollama/all-minilm' };
  }

  return {
    vectors: texts.map(embedHash384),
    model: 'local/hash-384',
  };
}

export async function embedQuery(
  text: string,
  preferred?: EmbeddingProviderId
): Promise<EmbeddingResult> {
  const { vectors, model } = await embedTexts([text], preferred);
  return {
    vector: vectors[0] ?? new Array<number>(EMBEDDING_DIM).fill(0),
    model,
    dimensions: EMBEDDING_DIM,
  };
}
