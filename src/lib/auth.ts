import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionSecret } from './env';
import type { AnswerMode, BoardType, ModelSelectionId, SafeUser, User } from '@/types';
import { ensureUserFromSnapshot, findUserById, isConfiguredDeveloperEmail } from './store';

export const SESSION_COOKIE_NAME = 'bookspark_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface SessionProfileClaim {
  name: string;
  email: string;
  standard: number;
  board: BoardType;
  preferredMode: AnswerMode;
  preferredModel?: ModelSelectionId;
  isDemo?: boolean;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _ignored, ...safe } = user;
  void _ignored;
  return {
    ...safe,
    role:
      user.role === 'developer' || isConfiguredDeveloperEmail(user.email)
        ? 'developer'
        : 'student',
  };
}

export function isDeveloper(user: SafeUser | User | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'developer' || isConfiguredDeveloperEmail(user.email);
}

export async function createSessionToken(
  userOrId: string | Pick<User, 'id' | 'name' | 'email' | 'standard' | 'board' | 'preferredMode' | 'preferredModel' | 'isDemo'>
): Promise<string> {
  if (typeof userOrId === 'string') {
    return new SignJWT({ sub: userOrId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(`${SESSION_MAX_AGE}s`)
      .sign(getSessionSecret());
  }

  const profile: SessionProfileClaim = {
    name: userOrId.name,
    email: userOrId.email,
    standard: userOrId.standard,
    board: userOrId.board,
    preferredMode: userOrId.preferredMode,
    preferredModel: userOrId.preferredModel,
    isDemo: userOrId.isDemo,
  };

  return new SignJWT({ sub: userOrId.id, profile })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; profile?: SessionProfileClaim } | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    if (typeof payload.sub === 'string' && payload.sub.length > 0) {
      const profile =
        payload.profile && typeof payload.profile === 'object'
          ? (payload.profile as SessionProfileClaim)
          : undefined;
      return { userId: payload.sub, profile };
    }
    return null;
  } catch {
    return null;
  }
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) {
    const first = proto.split(',')[0].trim().toLowerCase();
    if (first === 'https') return true;
  }
  const forwarded = req.headers.get('forwarded');
  if (forwarded && /proto=https/i.test(forwarded)) return true;

  const origin = req.headers.get('origin');
  if (origin && origin.toLowerCase().startsWith('https://')) return true;

  const referer = req.headers.get('referer');
  if (referer && referer.toLowerCase().startsWith('https://')) return true;

  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .split(':')[0];

  if (
    host.endsWith('.e2b.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.arena.ai')
  ) {
    return true;
  }

  if (process.env.VERCEL === '1') return true;

  try {
    return new URL(req.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function setSessionCookie(res: NextResponse, token: string, req: Request): void {
  const https = isHttpsRequest(req);
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    partitioned: https,
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
}

export function clearSessionCookie(res: NextResponse, req: Request): void {
  const https = isHttpsRequest(req);
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    partitioned: https,
    path: '/',
    maxAge: 0,
  });
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
}

async function resolveVerifiedUser(payload: {
  userId: string;
  profile?: SessionProfileClaim;
}): Promise<SafeUser | null> {
  const existing = await findUserById(payload.userId);
  if (existing) return toSafeUser(existing);
  // Seamless serverless rehydration if a cold Lambda starts with an empty /tmp
  if (payload.profile) {
    const restored = await ensureUserFromSnapshot({
      id: payload.userId,
      ...payload.profile,
    });
    return toSafeUser(restored);
  }
  return null;
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifySessionToken(token);
    if (!payload) return null;
    return resolveVerifiedUser(payload);
  } catch {
    return null;
  }
}

export async function getRequestUser(req: Request): Promise<SafeUser | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = await verifySessionToken(token);
    if (payload) {
      const user = await resolveVerifiedUser(payload);
      if (user) return user;
    }
  }
  return getCurrentUser();
}

export async function requireDeveloper(
  req: Request
): Promise<{ ok: true; user: SafeUser } | { ok: false; response: NextResponse }> {
  const user = await getRequestUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }
  if (!isDeveloper(user)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Developer access required. Sign in with a developer account.' },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}
