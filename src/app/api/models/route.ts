import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isHttpsRequest, requireDeveloper } from '@/lib/auth';
import {
  getSessionApiKeys,
  resolveApiKeys,
  setSessionApiKeysCookie,
  type CloudProviderKey,
} from '@/lib/api-keys';
import {
  buildEngineStatus,
  getOllamaBaseUrl,
  getOllamaChatModel,
  normalizeOllamaBaseUrl,
} from '@/lib/env';
import { probeOllama } from '@/lib/rag/llm';

export async function GET(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;
  const { keys, sources } = await resolveApiKeys(req);
  const ollama = await probeOllama(keys.ollamaBaseUrl, keys.ollamaChatModel);
  return NextResponse.json(
    { engine: buildEngineStatus(keys, sources), ollama },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

const cloudUpdateSchema = z.object({
  provider: z.enum(['groq', 'gemini', 'openai', 'anthropic', 'openrouter']),
  apiKey: z.string().max(400).nullable(),
});

const ollamaUpdateSchema = z.object({
  provider: z.literal('ollama'),
  baseUrl: z.string().max(300).nullable().optional(),
  chatModel: z.string().max(120).nullable().optional(),
});

const updateSchema = z.union([cloudUpdateSchema, ollamaUpdateSchema]);

export async function POST(req: Request) {
  const gate = await requireDeveloper(req);
  if (!gate.ok) return gate.response;

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid provider configuration payload.' }, { status: 400 });
    }

    const current = await getSessionApiKeys(req);
    const next = { ...current };

    if (parsed.data.provider === 'ollama') {
      const rawUrl = parsed.data.baseUrl?.trim() ?? '';
      if (rawUrl) {
        const normalized = normalizeOllamaBaseUrl(rawUrl);
        if (!normalized) {
          return NextResponse.json(
            {
              error:
                'Invalid Ollama Base URL. Use http:// or https:// (e.g. http://127.0.0.1:11434 or https://ollama.example.com).',
            },
            { status: 400 }
          );
        }
        next.ollamaBaseUrl = normalized;
      } else if (parsed.data.baseUrl !== undefined) {
        delete next.ollamaBaseUrl;
      }

      const rawModel = parsed.data.chatModel?.trim() ?? '';
      if (rawModel) {
        next.ollamaChatModel = rawModel;
      } else if (parsed.data.chatModel !== undefined) {
        delete next.ollamaChatModel;
      }
    } else {
      const { provider, apiKey } = parsed.data;
      const cleaned = apiKey?.trim() ?? '';
      if (cleaned) {
        next[provider as CloudProviderKey] = cleaned;
      } else {
        delete next[provider as CloudProviderKey];
      }
    }

    const resolvedKeys = {
      groq: next.groq || process.env.GROQ_API_KEY?.trim() || undefined,
      gemini: next.gemini || process.env.GEMINI_API_KEY?.trim() || undefined,
      openai: next.openai || process.env.OPENAI_API_KEY?.trim() || undefined,
      anthropic: next.anthropic || process.env.ANTHROPIC_API_KEY?.trim() || undefined,
      openrouter: next.openrouter || process.env.OPENROUTER_API_KEY?.trim() || undefined,
      ollamaBaseUrl: normalizeOllamaBaseUrl(next.ollamaBaseUrl) || getOllamaBaseUrl(),
      ollamaChatModel: next.ollamaChatModel || getOllamaChatModel(),
    };
    const sources: Record<CloudProviderKey, 'env' | 'session' | 'none'> = {
      groq: next.groq ? 'session' : process.env.GROQ_API_KEY?.trim() ? 'env' : 'none',
      gemini: next.gemini ? 'session' : process.env.GEMINI_API_KEY?.trim() ? 'env' : 'none',
      openai: next.openai ? 'session' : process.env.OPENAI_API_KEY?.trim() ? 'env' : 'none',
      anthropic: next.anthropic ? 'session' : process.env.ANTHROPIC_API_KEY?.trim() ? 'env' : 'none',
      openrouter: next.openrouter ? 'session' : process.env.OPENROUTER_API_KEY?.trim() ? 'env' : 'none',
    };

    const ollama =
      parsed.data.provider === 'ollama'
        ? await probeOllama(resolvedKeys.ollamaBaseUrl, resolvedKeys.ollamaChatModel)
        : undefined;

    const res = NextResponse.json({ engine: buildEngineStatus(resolvedKeys, sources), ollama });
    setSessionApiKeysCookie(res, next, isHttpsRequest(req));
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to update provider settings.' }, { status: 500 });
  }
}
