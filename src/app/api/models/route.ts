import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser, isHttpsRequest } from '@/lib/auth';
import {
  getSessionApiKeys,
  resolveApiKeys,
  setSessionApiKeysCookie,
  type CloudProviderKey,
} from '@/lib/api-keys';
import { buildEngineStatus } from '@/lib/env';

export async function GET(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { keys, sources } = await resolveApiKeys(req);
  return NextResponse.json(
    { engine: buildEngineStatus(keys, sources) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

const updateSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openrouter']),
  apiKey: z.string().max(400).nullable(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid provider key payload.' }, { status: 400 });
    }

    const { provider, apiKey } = parsed.data;
    const current = await getSessionApiKeys(req);
    const next = { ...current };
    const cleaned = apiKey?.trim() ?? '';
    if (cleaned) {
      next[provider as CloudProviderKey] = cleaned;
    } else {
      delete next[provider as CloudProviderKey];
    }

    const resolvedKeys = {
      gemini: next.gemini || process.env.GEMINI_API_KEY?.trim() || undefined,
      openai: next.openai || process.env.OPENAI_API_KEY?.trim() || undefined,
      anthropic: next.anthropic || process.env.ANTHROPIC_API_KEY?.trim() || undefined,
      openrouter: next.openrouter || process.env.OPENROUTER_API_KEY?.trim() || undefined,
    };
    const sources: Record<CloudProviderKey, 'env' | 'session' | 'none'> = {
      gemini: next.gemini ? 'session' : process.env.GEMINI_API_KEY?.trim() ? 'env' : 'none',
      openai: next.openai ? 'session' : process.env.OPENAI_API_KEY?.trim() ? 'env' : 'none',
      anthropic: next.anthropic ? 'session' : process.env.ANTHROPIC_API_KEY?.trim() ? 'env' : 'none',
      openrouter: next.openrouter ? 'session' : process.env.OPENROUTER_API_KEY?.trim() ? 'env' : 'none',
    };

    const res = NextResponse.json({ engine: buildEngineStatus(resolvedKeys, sources) });
    setSessionApiKeysCookie(res, next, isHttpsRequest(req));
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to update API key.' }, { status: 500 });
  }
}
