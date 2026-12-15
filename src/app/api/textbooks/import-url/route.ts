import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { addUploadedChapter, getAllChaptersForUser } from '@/lib/store';
import { chunkChapter, parseUploadedTextToChapter } from '@/lib/rag/chunker';
import { upsertChapterVectors } from '@/lib/rag/vector-store';
import { ALL_SUBJECT_SLUGS } from '@/lib/subjects';
import { fetchAndExtractTextbookUrl } from '@/lib/url-import';
import type { SubjectSlug } from '@/types';

const schema = z.object({
  url: z.string().trim().min(8, 'Please enter a valid URL.').max(2048),
  title: z.string().trim().max(120).optional(),
  bookTitle: z.string().trim().max(120).optional(),
  subjectSlug: z.string().default('science'),
  standard: z.coerce.number().int().min(1).max(12).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Please enter a valid textbook URL.' },
        { status: 400 }
      );
    }

    const subjectSlug: SubjectSlug = ALL_SUBJECT_SLUGS.includes(
      parsed.data.subjectSlug as SubjectSlug
    )
      ? (parsed.data.subjectSlug as SubjectSlug)
      : 'science';
    const standard = parsed.data.standard ?? user.standard;

    const extracted = await fetchAndExtractTextbookUrl(parsed.data.url);
    if (extracted.rawText.trim().length < 40) {
      return NextResponse.json(
        {
          error:
            'Fetched the URL, but could not find enough readable textbook text (at least 40 characters). If it is a scanned PDF or login-gated page, upload or paste the text directly.',
        },
        { status: 400 }
      );
    }

    const finalTitle = (parsed.data.title || extracted.suggestedTitle || 'Imported Chapter').slice(
      0,
      120
    );
    const hostname = (() => {
      try {
        return new URL(extracted.finalUrl).hostname.replace(/^www\./, '');
      } catch {
        return 'Web';
      }
    })();

    const existing = await getAllChaptersForUser(user.id);
    const sameCount = existing.filter(
      (c) => c.standard === standard && c.subjectSlug === subjectSlug
    ).length;

    const chapter = parseUploadedTextToChapter({
      title: finalTitle,
      bookTitle: (parsed.data.bookTitle || `Imported from ${hostname}`).slice(0, 120),
      subjectSlug,
      standard,
      rawText: extracted.rawText.slice(0, 250_000),
      fileName: extracted.fileName,
      userId: user.id,
      chapterNumber: sameCount + 1,
    });
    chapter.sourceKind = 'url';
    chapter.sourceUrl = extracted.finalUrl;

    await addUploadedChapter(chapter);
    const chunks = chunkChapter(chapter);
    const vec = await upsertChapterVectors(chapter, chunks);

    return NextResponse.json(
      {
        chapter: { ...chapter, chunkCount: chunks.length, completed: false },
        chunkCount: chunks.length,
        sectionCount: chapter.sections.length,
        indexedVectors: vec.upserted,
        detectedType: extracted.detectedType,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Could not import textbook from that URL. Please check the link and try again.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
