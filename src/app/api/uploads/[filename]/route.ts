import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { UPLOADS_DIR } from '@/lib/store';
import { userUploadPrefix } from '@/lib/upload-utils';

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.weba': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

export async function GET(
  req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { filename } = await context.params;
  const safeBase = path.basename(filename);
  if (safeBase !== filename || !/^[a-f0-9]{14}_[a-f0-9-]+\.[a-z0-9]+$/i.test(safeBase)) {
    return NextResponse.json({ error: 'Invalid filename.' }, { status: 400 });
  }
  if (!safeBase.startsWith(`${userUploadPrefix(user.id)}_`)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const ext = path.extname(safeBase).toLowerCase();
  const mime = EXT_TO_MIME[ext];
  if (!mime) return NextResponse.json({ error: 'Unsupported media.' }, { status: 400 });

  const filePath = path.join(UPLOADS_DIR, safeBase);
  try {
    const data = await fs.readFile(filePath);
    const total = data.length;
    const range = req.headers.get('range');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;
        if (start >= 0 && start <= end && end < total) {
          const slice = data.subarray(start, end + 1);
          return new NextResponse(new Uint8Array(slice), {
            status: 206,
            headers: {
              'Content-Type': mime,
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(slice.length),
              'Cache-Control': 'private, max-age=3600',
            },
          });
        }
      }
    }

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  }
}
