import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { normalizeOllamaBaseUrl } from '@/lib/env';
import { probeOllama, testProviderConnection } from '@/lib/rag/llm';

const schema = z.object({
  provider: z.enum(['groq', 'gemini', 'openai', 'anthropic', 'openrouter', 'ollama']),
  apiKey: z.string().max(400).optional(),
  baseUrl: z.string().max(300).optional(),
  chatModel: z.string().max(120).optional(),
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
    const { keys } = await resolveApiKeys(req);

    if (parsed.data.provider === 'ollama') {
      const requestedUrl = parsed.data.baseUrl?.trim();
      if (requestedUrl && !normalizeOllamaBaseUrl(requestedUrl)) {
        return NextResponse.json(
          { ok: false, message: 'Invalid Ollama Base URL. Use http:// or https://.' },
          { status: 400 }
        );
      }
      const targetUrl = requestedUrl
        ? normalizeOllamaBaseUrl(requestedUrl)
        : keys.ollamaBaseUrl;
      const targetModel = parsed.data.chatModel?.trim() || keys.ollamaChatModel;
      const status = await probeOllama(targetUrl, targetModel);
      if (!status.configured) {
        return NextResponse.json(
          {
            ok: false,
            ollama: status,
            message:
              'Enter an Ollama Base URL (e.g. http://127.0.0.1:11434) or use a free Groq / Gemini API key for cloud deployments.',
          },
          { status: 400 }
        );
      }
      if (!status.live) {
        return NextResponse.json(
          {
            ok: false,
            ollama: status,
            message: `Could not reach Ollama at ${status.baseUrl} (${status.error || 'offline'}). Start Ollama locally ("ollama serve") or via "docker compose up --build".`,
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
            ? `Connected to Ollama at ${status.baseUrl} (${status.latencyMs}ms). Models ready: ${status.chatModel}, ${status.embedModel}.`
            : `Connected to Ollama (${status.latencyMs}ms), but pull missing model(s): ollama pull ${missing.join(' && ollama pull ')}.`,
      });
    }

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
