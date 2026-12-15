import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createSessionToken,
  isDeveloper,
  setSessionCookie,
  toSafeUser,
  verifyPassword,
} from '@/lib/auth';
import { findUserByEmail } from '@/lib/store';

const schema = z.object({
  email: z.string().trim().email('Enter a valid developer email.'),
  password: z.string().min(1, 'Enter your password.'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid credentials.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: 'Incorrect email or password.' }, { status: 401 });
    }

    const safe = toSafeUser(user);
    if (!isDeveloper(safe)) {
      return NextResponse.json(
        {
          error:
            'This account is a student account. Use the Student Sign In page at /login, or grant this email the developer role first.',
        },
        { status: 403 }
      );
    }

    const token = await createSessionToken(user);
    const res = NextResponse.json({ user: safe, token });
    setSessionCookie(res, token, req);
    return res;
  } catch {
    return NextResponse.json({ error: 'Could not sign in right now.' }, { status: 500 });
  }
}
