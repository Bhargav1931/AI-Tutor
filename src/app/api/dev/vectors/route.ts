import { NextResponse } from 'next/server';
import { requireDeveloper } from '@/lib/auth';
import {
  getVectorDbStats,
  listIngestionJobs,
  listNcertCatalogWithStatus,
} from '@/lib/rag/vector-store';
import { ensureCatalogSeeded } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  await ensureCatalogSeeded();
  const [stats, catalog, jobs] = await Promise.all([
    getVectorDbStats(),
    listNcertCatalogWithStatus(),
    listIngestionJobs(15),
  ]);

  return NextResponse.json(
    { stats, catalog, jobs },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
