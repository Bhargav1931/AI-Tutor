import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { probeOllama, testProviderConnection } from '@/lib/rag/llm';

const schema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openrouter', 'ollama']),
  apiKey: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid test request.' }, { status: 400 });
    }
    if (parsed.data.provider === 'ollama') {
      const status = await probeOllama();
      if (!status.configured) {
        return NextResponse.json(
          {
            ok: false,
            ollama: status,
            message: 'OLLAMA_BASE_URL is not set. Run "docker compose up --build" or set OLLAMA_BASE_URL=http://127.0.0.1:11434.',
          },
          { status: 400 }
        );
      }
      if (!status.live) {
        return NextResponse.json(
          {
            ok: false,
            ollama: status,
            message: `Could not reach Ollama at ${status.baseUrl} (${status.error || 'offline'}).`,
          },
          { status: 400 }
        );
      }
      const missing: string[] = [];
      if (!status.chatModelInstalled) missing.push(status.chatModel);
      if (!status.embedModelInstalled) missing.push(status.embedModel);
      return NextResponse.json({
        ok: true,
        ollama: status,
        message:
          missing.length === 0
            ? `Connected to Ollama (${status.latencyMs}ms). Models ready: ${status.chatModel}, ${status.embedModel}.`
            : `Connected to Ollama (${status.latencyMs}ms), but pull missing model(s): ollama pull ${missing.join(' && ollama pull ')}.`,
      });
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
