import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeveloper } from '@/lib/auth';
import { updateUserRole } from '@/lib/store';

const schema = z.object({
  role: z.enum(['student', 'developer']),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (id === gate.user.id) {
    return NextResponse.json(
      { error: 'You cannot demote your own active developer session.' },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Role must be student or developer.' }, { status: 400 });
  }

  const ok = await updateUserRole(id, parsed.data.role);
  if (!ok) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id, role: parsed.data.role });
}
