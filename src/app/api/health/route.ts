import { NextResponse } from 'next/server';
import { getEngineStatus } from '@/lib/env';
import { probeSupabaseConnection } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const force = url.searchParams.get('probe') === '1';
  const db = await probeSupabaseConnection(force);
  return NextResponse.json(
    { ok: true, database: db, engine: getEngineStatus() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
