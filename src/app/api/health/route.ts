import { NextResponse } from 'next/server';
import { getRequestUser, isDeveloper } from '@/lib/auth';
import { getEngineStatus } from '@/lib/env';
import { probeSupabaseConnection } from '@/lib/store';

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
  const db = await probeSupabaseConnection(force);
  return NextResponse.json(
    { ok: true, status: 'healthy', database: db, engine: getEngineStatus() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
