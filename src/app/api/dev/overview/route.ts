import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import {
  buildEngineStatus,
  getSupabaseAnonKey,
  getSupabaseUrl,
  isVercelRuntime,
} from '@/lib/env';
import { getDevDbCounts, probeSupabaseConnection } from '@/lib/store';
import { getVectorDbStats } from '@/lib/rag/vector-store';
import { probeOllama } from '@/lib/rag/llm';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const forceProbe = url.searchParams.get('probe') === '1';

  // Run connectivity probe FIRST so the circuit-breaker state is accurate
  // before getDevDbCounts() and getVectorDbStats() decide whether to hit Supabase.
  const probeStart = performance.now();
  const db = await probeSupabaseConnection(forceProbe);
  const probeMs = Math.round((performance.now() - probeStart) * 10) / 10;

  const { keys, sources } = await resolveApiKeys(req);
  const [rawCounts, vectorStats, ollama] = await Promise.all([
    getDevDbCounts(),
    getVectorDbStats(),
    probeOllama(keys.ollamaBaseUrl, keys.ollamaChatModel),
  ]);

  const counts = {
    ...rawCounts,
    ncertBooks: rawCounts.ncertBooks || vectorStats.catalogBooks,
    ncertChapters: rawCounts.ncertChapters || vectorStats.ncertChapters,
    textbookChunks: rawCounts.textbookChunks || vectorStats.totalChunks,
  };

  const publicUrl = getSupabaseUrl();
  const publicAnon = getSupabaseAnonKey();

  return NextResponse.json(
    {
      developer: gate.user,
      database: { ...db, latencyMs: probeMs },
      // Strictly public values (never service_role_key) so the dev console can
      // also test direct Browser -> Supabase reachability alongside server reachability.
      supabasePublic:
        publicUrl && publicAnon && /^https?:\/\//i.test(publicUrl)
          ? { url: publicUrl, anonKey: publicAnon }
          : null,
      counts,
      vectorStats,
      ollama,
      engine: buildEngineStatus(keys, sources),
      runtime: {
        node: process.version,
        platform: process.platform,
        environment: isVercelRuntime() ? 'vercel' : process.env.NODE_ENV || 'development',
        uptimeSec: Math.round(process.uptime()),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
