import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { testProviderConnection } from '@/lib/rag/llm';

const schema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openrouter']),
  apiKey: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const user = await getRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid test request.' }, { status: 400 });
    }
    const { keys } = await resolveApiKeys(req);
    const keyToTest = parsed.data.apiKey?.trim() || keys[parsed.data.provider] || '';
    const result = await testProviderConnection(
      parsed.data.provider,
      keyToTest,
      keys.openrouterModel
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, message: 'Connection test failed.' }, { status: 500 });
  }
}
