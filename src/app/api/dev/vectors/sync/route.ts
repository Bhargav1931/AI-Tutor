import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeveloper } from '@/lib/auth';
import { getVectorDbStats, syncCuratedVectors } from '@/lib/rag/vector-store';
import { invalidateNcertChaptersCache, runAutoSetupSeed } from '@/lib/store';

export const dynamic = 'force-dynamic';

const schema = z.object({
  rebuild: z.boolean().optional(),
  preferredModel: z.enum(['local/hash-384', 'ollama/all-minilm']).optional(),
});

export async function POST(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid sync payload.' }, { status: 400 });
  }

  const started = performance.now();
  const seed = await runAutoSetupSeed();
  const result = await syncCuratedVectors(parsed.data);
  invalidateNcertChaptersCache();
  const stats = await getVectorDbStats();

  return NextResponse.json(
    {
      ...result,
      catalogSeeded: seed.ok,
      latencyMs: Math.round((performance.now() - started) * 10) / 10,
      stats,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
