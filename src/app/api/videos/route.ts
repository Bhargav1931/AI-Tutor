import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getRelevantYouTubeVideos } from '@/lib/videos';
import type { SubjectSlug } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const topic = url.searchParams.get('topic')?.trim() || '';
  if (topic.length < 2) {
    return NextResponse.json({ error: 'Missing topic parameter.' }, { status: 400 });
  }

  const stdRaw = url.searchParams.get('standard');
  const standard = stdRaw
    ? Math.max(1, Math.min(12, parseInt(stdRaw, 10) || user.standard))
    : user.standard;
  const subjectSlug = (url.searchParams.get('subject')?.trim() || 'all') as SubjectSlug | 'all';
  const chapterId = url.searchParams.get('chapterId')?.trim() || undefined;
  const limitRaw = url.searchParams.get('limit');
  const limit = limitRaw ? Math.max(1, Math.min(6, parseInt(limitRaw, 10) || 3)) : 3;

  const result = await getRelevantYouTubeVideos({
    topic,
    standard,
    subjectSlug,
    chapterId,
    limit,
  });

  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'private, max-age=300' },
  });
}
