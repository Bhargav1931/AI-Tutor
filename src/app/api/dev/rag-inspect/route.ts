import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeveloper } from '@/lib/auth';
import { getAllChaptersForUser } from '@/lib/store';
import { inspectRetrieval } from '@/lib/rag/retriever';
import type { SubjectSlug } from '@/types';

export const dynamic = 'force-dynamic';

const schema = z.object({
  query: z.string().trim().min(1).max(400),
  standard: z.number().int().min(1).max(12).default(8),
  subjectSlug: z.string().default('all'),
  includeOtherStandards: z.boolean().default(false),
  mode: z.enum(['hybrid', 'vector', 'lexical']).default('hybrid'),
  topK: z.number().int().min(1).max(20).default(10),
});

export async function POST(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a query between 1 and 400 characters.' }, { status: 400 });
  }

  const chapters = await getAllChaptersForUser(gate.user.id);
  const trace = await inspectRetrieval({
    chapters,
    query: parsed.data.query,
    standard: parsed.data.standard,
    subjectSlug: parsed.data.subjectSlug as SubjectSlug | 'all',
    includeOtherStandards: parsed.data.includeOtherStandards,
    mode: parsed.data.mode,
    topK: parsed.data.topK,
    userId: gate.user.id,
  });

  return NextResponse.json(trace, { headers: { 'Cache-Control': 'no-store' } });
}
