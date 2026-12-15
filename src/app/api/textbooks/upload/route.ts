import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { addUploadedChapter, getAllChaptersForUser } from '@/lib/store';
import { chunkChapter, parseUploadedTextToChapter } from '@/lib/rag/chunker';
import { upsertChapterVectors } from '@/lib/rag/vector-store';
import { ALL_SUBJECT_SLUGS } from '@/lib/subjects';
import type { SubjectSlug } from '@/types';

const MAX_DOC_BYTES = 12 * 1024 * 1024; // 12 MB

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const contentType = req.headers.get('content-type') ?? '';
    let title = '';
    let bookTitle = '';
    let subjectSlug: SubjectSlug = 'science';
    let standard = user.standard;
    let rawText = '';
    let fileName = 'pasted-notes.txt';
    let isFileUpload = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      title = String(formData.get('title') ?? '').trim();
      bookTitle = String(formData.get('bookTitle') ?? '').trim();
      const rawSubject = String(formData.get('subjectSlug') ?? 'science').trim();
      subjectSlug = ALL_SUBJECT_SLUGS.includes(rawSubject as SubjectSlug)
        ? (rawSubject as SubjectSlug)
        : 'science';
      const parsedStd = parseInt(String(formData.get('standard') ?? user.standard), 10);
      standard = Number.isNaN(parsedStd) ? user.standard : Math.max(1, Math.min(12, parsedStd));

      const pastedText = String(formData.get('text') ?? '').trim();
      const file = formData.get('file');

      if (file instanceof File && file.size > 0) {
        isFileUpload = true;
        if (file.size > MAX_DOC_BYTES) {
          return NextResponse.json({ error: 'Textbook file must be under 12 MB.' }, { status: 400 });
        }
        fileName = file.name || 'textbook.txt';
        const lower = fileName.toLowerCase();
        const bytes = new Uint8Array(await file.arrayBuffer());

        if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
          const { extractText, getDocumentProxy } = await import('unpdf');
          const pdf = await getDocumentProxy(bytes);
          const result = await extractText(pdf, { mergePages: false });
          if (Array.isArray(result.text)) {
            rawText = result.text
              .map((pageText: string, idx: number) => `--- Page ${idx + 1} ---\n${pageText}`)
              .join('\n\n');
          } else {
            rawText = String(result.text ?? '');
          }
        } else if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
          rawText = new TextDecoder('utf-8').decode(bytes);
        } else {
          return NextResponse.json(
            { error: 'Please upload a PDF (.pdf), plain text (.txt), or Markdown (.md) file.' },
            { status: 400 }
          );
        }
      } else if (pastedText) {
        rawText = pastedText;
      }
    } else {
      const body = (await req.json()) as Record<string, unknown>;
      title = String(body.title ?? '').trim();
      bookTitle = String(body.bookTitle ?? '').trim();
      const rawSubject = String(body.subjectSlug ?? 'science');
      subjectSlug = ALL_SUBJECT_SLUGS.includes(rawSubject as SubjectSlug)
        ? (rawSubject as SubjectSlug)
        : 'science';
      const parsedStd = Number(body.standard ?? user.standard);
      standard = Number.isNaN(parsedStd) ? user.standard : Math.max(1, Math.min(12, Math.round(parsedStd)));
      rawText = String(body.text ?? '').trim();
      fileName = String(body.fileName ?? 'pasted-notes.txt');
    }

    if (rawText.trim().length < 40) {
      return NextResponse.json(
        { error: 'Could not extract enough readable text (at least 40 characters needed). If this is a scanned PDF, paste the chapter text or upload a text-based PDF.' },
        { status: 400 }
      );
    }

    const finalTitle =
      title ||
      fileName
        .replace(/\.(pdf|txt|md)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim() ||
      'Uploaded Chapter';

    const existing = await getAllChaptersForUser(user.id);
    const sameCount = existing.filter(
      (c) => c.standard === standard && c.subjectSlug === subjectSlug
    ).length;

    const chapter = parseUploadedTextToChapter({
      title: finalTitle.slice(0, 120),
      bookTitle: bookTitle.slice(0, 120) || `My Textbook · Class ${standard}`,
      subjectSlug,
      standard,
      rawText: rawText.slice(0, 250_000),
      fileName,
      userId: user.id,
      chapterNumber: sameCount + 1,
    });
    chapter.sourceKind = isFileUpload ? 'file' : 'paste';

    await addUploadedChapter(chapter);
    const chunks = chunkChapter(chapter);
    const vec = await upsertChapterVectors(chapter, chunks);

    return NextResponse.json(
      {
        chapter: { ...chapter, chunkCount: chunks.length, completed: false },
        chunkCount: chunks.length,
        sectionCount: chapter.sections.length,
        indexedVectors: vec.upserted,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to parse and index this file. Try a text-based PDF, .txt, or .md file.' },
      { status: 500 }
    );
  }
}
