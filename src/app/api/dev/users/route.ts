import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import { listAllUsersForDev } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const users = await listAllUsersForDev();
  return NextResponse.json({ users }, { headers: { 'Cache-Control': 'no-store' } });
}
