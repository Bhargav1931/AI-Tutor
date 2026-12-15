import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { deleteSavedNote } from '@/lib/store';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const ok = await deleteSavedNote(user.id, id);
  if (!ok) return NextResponse.json({ error: 'Note not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
