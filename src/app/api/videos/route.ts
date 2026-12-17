import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  getSavedChapterVideos,
  pinChapterVideo,
  removePinnedChapterVideo,
  saveChapterVideos,
} from '@/lib/store';
import {
  extractYouTubeVideoId,
  getRelevantYouTubeVideos,
  makeYouTubeVideoItem,
} from '@/lib/videos';
import type { SubjectSlug } from '@/types';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const topic = (sp.get('topic') ?? '').trim();
  const chapterId = sp.get('chapterId') ?? undefined;
  const subjectSlug = (sp.get('subject') ?? 'all') as SubjectSlug | 'all';
  const standard = Number(sp.get('standard') ?? user.standard) || user.standard;
  const limit = Number(sp.get('limit') ?? 4) || 4;
  const skipCache = sp.get('refresh') === '1';

  if (!topic && !chapterId) {
    return NextResponse.json({ error: 'Provide a topic or chapterId' }, { status: 400 });
  }

  const savedVideos = chapterId ? await getSavedChapterVideos(chapterId) : [];

  const result = await getRelevantYouTubeVideos({
    topic: topic || 'NCERT Chapter',
    standard,
    subjectSlug,
    chapterId,
    limit,
    savedVideos,
    skipCache,
  });

  // Auto-persist newly discovered live YouTube videos into DB/local cache for instant loads later
  if (chapterId && result.newlyDiscovered && result.newlyDiscovered.length > 0) {
    const pinned = savedVideos.filter((v) => v.pinned);
    const merged: typeof result.videos = [];
    const seen = new Set<string>();
    for (const v of [...pinned, ...result.newlyDiscovered, ...savedVideos]) {
      if (seen.has(v.videoId)) continue;
      seen.add(v.videoId);
      merged.push(v);
      if (merged.length >= 6) break;
    }
    saveChapterVideos(chapterId, merged).catch(() => {});
  }

  const { newlyDiscovered: _drop, ...payload } = result;
  void _drop;
  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': skipCache ? 'no-store' : 'private, max-age=120',
    },
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  let body: { chapterId?: string; url?: string; title?: string; channel?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const chapterId = (body.chapterId ?? '').trim();
  const rawUrl = (body.url ?? '').trim();
  if (!chapterId || !rawUrl) {
    return NextResponse.json({ error: 'Provide chapterId and a YouTube URL' }, { status: 400 });
  }

  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return NextResponse.json(
      { error: 'Please paste a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).' },
      { status: 400 }
    );
  }

  const title = (body.title ?? '').trim() || `Saved Video (${videoId})`;
  const channel = (body.channel ?? '').trim() || 'Added to chapter';
  const item = makeYouTubeVideoItem({ videoId, title, channel, pinned: true });
  const videos = await pinChapterVideo(chapterId, item);
  return NextResponse.json({ video: item, videos });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const chapterId = (sp.get('chapterId') ?? '').trim();
  const videoId = (sp.get('videoId') ?? '').trim();
  if (!chapterId || !videoId) {
    return NextResponse.json({ error: 'Provide chapterId and videoId' }, { status: 400 });
  }

  const videos = await removePinnedChapterVideo(chapterId, videoId);
  return NextResponse.json({ videos });
}
