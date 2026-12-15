import { NextResponse } from 'next/server';
import { getRequestUser, isDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus } from '@/lib/env';
import { probeSupabaseConnection } from '@/lib/store';
import { probeOllama } from '@/lib/rag/llm';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!isDeveloper(user)) {
    return NextResponse.json(
      { ok: true, status: 'healthy', service: 'bookspark' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const url = new URL(req.url);
  const force = url.searchParams.get('probe') === '1';
  const { keys, sources } = await resolveApiKeys(req);
  const [db, ollama] = await Promise.all([
    probeSupabaseConnection(force),
    probeOllama(keys.ollamaBaseUrl, keys.ollamaChatModel),
  ]);
  return NextResponse.json(
    { ok: true, status: 'healthy', database: db, ollama, engine: buildEngineStatus(keys, sources) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
