import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSessionToken, hashPassword, setSessionCookie, toSafeUser } from '@/lib/auth';
import { normalizeAnswerMode } from '@/lib/standards';
import { createUser } from '@/lib/store';

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters long.').max(128),
  standard: z.coerce.number().int().min(1).max(12),
  board: z.enum(['CBSE / NCERT', 'ICSE', 'State Board', 'General K-12']).default('CBSE / NCERT'),
  preferredMode: z
    .enum(['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy'])
    .default('explain'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid signup details.' },
        { status: 400 }
      );
    }

    const { name, email, password, standard, board } = parsed.data;
    const preferredMode = normalizeAnswerMode(parsed.data.preferredMode);
    const passwordHash = hashPassword(password);
    const user = await createUser({ name, email, passwordHash, standard, board, preferredMode });
    const token = await createSessionToken(user);

    const res = NextResponse.json({ user: toSafeUser(user), token }, { status: 201 });
    setSessionCookie(res, token, req);
    return res;
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      return NextResponse.json(
        { error: 'An account with this email already exists. Try signing in instead.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Could not create account. Please try again.' }, { status: 500 });
  }
}
