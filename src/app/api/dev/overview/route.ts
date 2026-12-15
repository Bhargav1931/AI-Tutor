import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus, isVercelRuntime } from '@/lib/env';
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

  const [counts, vectorStats, ollama, { keys, sources }] = await Promise.all([
    getDevDbCounts(),
    getVectorDbStats(),
    probeOllama(),
    resolveApiKeys(req),
  ]);

  return NextResponse.json(
    {
      developer: gate.user,
      database: { ...db, latencyMs: probeMs },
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
