import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus, isVercelRuntime } from '@/lib/env';
import { getDevDbCounts, probeSupabaseConnection } from '@/lib/store';
import { getVectorDbStats } from '@/lib/rag/vector-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const forceProbe = url.searchParams.get('probe') === '1';

  const probeStart = performance.now();
  const [db, counts, vectorStats, { keys, sources }] = await Promise.all([
    probeSupabaseConnection(forceProbe),
    getDevDbCounts(),
    getVectorDbStats(),
    resolveApiKeys(req),
  ]);
  const probeMs = Math.round((performance.now() - probeStart) * 10) / 10;

  return NextResponse.json(
    {
      developer: gate.user,
      database: { ...db, latencyMs: probeMs },
      counts,
      vectorStats,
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
