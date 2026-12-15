import { NextResponse } from 'next/server';
import { getRequestUser, isDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { getDatabaseStatus, probeDatabase } from '@/lib/db';
import { buildEngineStatus, isVercelRuntime } from '@/lib/env';
import { probeOllama } from '@/lib/rag/llm';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req).catch(() => null);
  const dev = isDeveloper(user);

  if (!dev) {
    return NextResponse.json(
      { ok: true, status: 'healthy', service: 'bookspark' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const url = new URL(req.url);
  const forceProbe = url.searchParams.get('probe') === '1';
  const { keys, sources } = await resolveApiKeys(req);
  const [db, ollama] = await Promise.all([
    forceProbe ? probeDatabase(true) : Promise.resolve(getDatabaseStatus()),
    probeOllama(keys.ollamaBaseUrl, keys.ollamaChatModel),
  ]);

  return NextResponse.json(
    {
      ok: true,
      status: db.configured && db.status === 'offline' ? 'degraded' : 'healthy',
      service: 'bookspark',
      runtime: isVercelRuntime() ? 'vercel' : 'node',
      database: db,
      ollama,
      engine: buildEngineStatus(keys, sources),
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
