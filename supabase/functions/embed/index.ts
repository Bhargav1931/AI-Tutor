// Free open-source 384-dim embeddings using Supabase Edge Runtime's built-in gte-small model.
// Deploy: supabase functions deploy embed (or deployed via Supabase dashboard/API).
// No external API key or paid billing required.

// @ts-expect-error -- Supabase Edge Runtime global
const session = new Supabase.ai.Session('gte-small');

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as { input?: string | string[] };
    const raw = body?.input;
    const inputs = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
    if (inputs.length === 0 || inputs.length > 64) {
      return new Response(
        JSON.stringify({ error: 'Provide `input` as a non-empty string or array of 1..64 strings.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const embeddings: number[][] = [];
    for (const text of inputs) {
      const cleaned = String(text ?? '').trim().slice(0, 4000);
      const vec = (await session.run(cleaned || ' ', {
        mean_pool: true,
        normalize: true,
      })) as number[];
      embeddings.push(Array.from(vec));
    }

    return new Response(
      JSON.stringify({
        model: 'supabase/gte-small',
        dimensions: embeddings[0]?.length ?? 384,
        embeddings,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Embedding failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
