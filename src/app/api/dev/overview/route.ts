import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { probeDatabase } from '@/lib/db';
import { buildEngineStatus, getOllamaEmbedModel, isVercelRuntime } from '@/lib/env';
import { getConfiguredEmbeddingProvider } from '@/lib/rag/embeddings';
import { probeOllama } from '@/lib/rag/llm';
import { getVectorDbStats, listIngestionJobs, syncCuratedVectors } from '@/lib/rag/vector-store';
import { getDevDbCounts, runAutoSetupSeed } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const runSetup = url.searchParams.get('setup') === '1';
  const forceProbe = url.searchParams.get('probe') === '1' || runSetup;

  let setupMessage: string | undefined;
  if (runSetup) {
    const seedRes = await runAutoSetupSeed();
    const vecRes = await syncCuratedVectors({ rebuild: false });
    setupMessage = seedRes.ok
      ? `Auto-setup complete: tables verified, catalog & demo accounts seeded, ${vecRes.chunks} vectors synced (${vecRes.model}).`
      : `Local setup complete (${vecRes.chunks} vectors). ${seedRes.error ? `Postgres: ${seedRes.error}` : 'Using built-in local storage.'}`;
  }

  const { keys, sources } = await resolveApiKeys(req);
  const database = await probeDatabase(forceProbe);

  const [counts, vectorStats, recentJobs, ollama] = await Promise.all([
    getDevDbCounts(),
    getVectorDbStats(),
    listIngestionJobs(8),
    probeOllama(keys.ollamaBaseUrl, keys.ollamaChatModel),
  ]);

  const mergedCounts = {
    ...counts,
    ncertBooks: counts.ncertBooks || vectorStats.catalogBooks,
    ncertChapters: counts.ncertChapters || vectorStats.ncertChapters,
    textbookChunks: counts.textbookChunks || vectorStats.totalChunks,
  };

  return NextResponse.json(
    {
      runtime: isVercelRuntime() ? 'vercel' : 'node',
      nodeVersion: process.version,
      database,
      ollama,
      setupMessage,
      counts: mergedCounts,
      vectorStats,
      recentJobs,
      engine: buildEngineStatus(keys, sources),
      embeddingConfig: {
        activeProvider: getConfiguredEmbeddingProvider(),
        ollamaEmbedModel: getOllamaEmbedModel(),
        ollamaConfigured: Boolean(keys.ollamaBaseUrl),
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
