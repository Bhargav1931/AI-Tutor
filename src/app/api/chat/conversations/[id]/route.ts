import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { deleteConversation, getConversation } from '@/lib/store';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const conversation = await getConversation(user.id, id);
  if (!conversation) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
  return NextResponse.json({ conversation });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const ok = await deleteConversation(user.id, id);
  if (!ok) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
