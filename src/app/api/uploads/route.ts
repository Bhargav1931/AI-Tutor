import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { UPLOADS_DIR } from '@/lib/store';
import { userUploadPrefix } from '@/lib/upload-utils';

const ALLOWED_MIME: Record<string, { ext: string; maxBytes: number; kind: 'image' | 'video' | 'audio' }> = {
  'image/png': { ext: 'png', maxBytes: 10 * 1024 * 1024, kind: 'image' },
  'image/jpeg': { ext: 'jpg', maxBytes: 10 * 1024 * 1024, kind: 'image' },
  'image/webp': { ext: 'webp', maxBytes: 10 * 1024 * 1024, kind: 'image' },
  'image/gif': { ext: 'gif', maxBytes: 8 * 1024 * 1024, kind: 'image' },
  'video/mp4': { ext: 'mp4', maxBytes: 25 * 1024 * 1024, kind: 'video' },
  'video/webm': { ext: 'webm', maxBytes: 25 * 1024 * 1024, kind: 'video' },
  'video/quicktime': { ext: 'mov', maxBytes: 25 * 1024 * 1024, kind: 'video' },
  'audio/webm': { ext: 'weba', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/ogg': { ext: 'ogg', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/mpeg': { ext: 'mp3', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/mp3': { ext: 'mp3', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/wav': { ext: 'wav', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/mp4': { ext: 'm4a', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/x-m4a': { ext: 'm4a', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
};

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file attached.' }, { status: 400 });
    }

    const baseMime = (file.type || '').split(';')[0].trim().toLowerCase();
    const spec = ALLOWED_MIME[baseMime];
    if (!spec) {
      return NextResponse.json(
        { error: `Unsupported file type (${baseMime || 'unknown'}). Upload PNG, JPG, WEBP, MP4, WEBM, MP3, WAV, or OGG.` },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > spec.maxBytes) {
      return NextResponse.json(
        { error: `File must be smaller than ${Math.round(spec.maxBytes / (1024 * 1024))} MB.` },
        { status: 400 }
      );
    }

    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const safeName = `${userUploadPrefix(user.id)}_${crypto.randomUUID()}.${spec.ext}`;
    const dest = path.join(UPLOADS_DIR, safeName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(dest, buffer);

    return NextResponse.json({
      id: `att_${crypto.randomUUID().slice(0, 10)}`,
      kind: spec.kind,
      name: file.name || `upload.${spec.ext}`,
      mimeType: baseMime,
      size: file.size,
      url: `/api/uploads/${safeName}`,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to save uploaded media.' }, { status: 500 });
  }
}
