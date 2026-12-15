import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSessionToken, setSessionCookie, toSafeUser, verifyPassword } from '@/lib/auth';
import { findUserByEmail } from '@/lib/store';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid email or password.' },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: 'Incorrect email or password. Please check and try again.' },
        { status: 401 }
      );
    }

    const token = await createSessionToken(user);
    const res = NextResponse.json({ user: toSafeUser(user), token });
    setSessionCookie(res, token, req);
    return res;
  } catch {
    return NextResponse.json({ error: 'Could not sign in right now.' }, { status: 500 });
  }
}
