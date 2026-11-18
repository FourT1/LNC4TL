// ============================================================================
// scripts/ai-gateway/supabase-edge-index.ts
// Mã nguồn Supabase Edge Function Gateway cho Lưu Nhật Các (Dùng cho PC, Android & iOS)
// Deploy: supabase functions deploy lnc-ai-gateway --no-verify-jwt
// Secret: supabase secrets set UPSTREAM_GEMINI_KEY=your_google_account_key
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function resolveUpstreamModelName(requestedModel: string): string {
  const m = (requestedModel || 'gemini-argon').trim();
  if (m.toLowerCase() === 'gemini-argon') {
    return 'gemini-4-argon';
  }
  return m.replace(/^models\//i, '');
}

// @ts-ignore: Deno runtime on Supabase Edge Functions
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // @ts-ignore: Deno env
  const apiKey = (Deno.env.get('UPSTREAM_GEMINI_KEY') || '').trim();
  const url = new URL(req.url);

  if (req.method === 'GET' && url.pathname.endsWith('/health')) {
    return new Response(
      JSON.stringify({
        ok: true,
        gateway: 'lnc-supabase-edge-gateway',
        defaultModel: 'gemini-argon',
        mappedUpstreamModel: 'gemini-4-argon',
        authConfigured: Boolean(apiKey),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (req.method === 'GET' && url.pathname.endsWith('/v1/models')) {
    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Chưa cấu hình UPSTREAM_GEMINI_KEY trên Supabase Secrets.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    const data = await r.json();
    return new Response(JSON.stringify({ ok: r.ok, models: data.models || [] }), {
      status: r.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: { message: 'Chưa cấu hình UPSTREAM_GEMINI_KEY trong Supabase Secrets.' },
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const requestedModel = body.model || 'gemini-argon';
    const targetModel = resolveUpstreamModelName(requestedModel);
    const thinkingLevel = body.thinking_level || 'MEDIUM';

    const systemParts: Array<{ text: string }> = [];
    if (body.system_prompt) {
      systemParts.push({ text: String(body.system_prompt) });
    }

    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
    for (const msg of body.messages || []) {
      if (msg.role === 'system') {
        systemParts.push({ text: String(msg.content) });
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(msg.content) }],
        });
      }
    }

    const geminiBody: Record<string, unknown> = { contents };
    if (systemParts.length > 0) {
      geminiBody.systemInstruction = { parts: systemParts };
    }
    if (targetModel.includes('argon')) {
      geminiBody.generationConfig = {
        thinkingConfig: { thinkingLevel },
      };
    }

    const upRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        targetModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(geminiBody),
      }
    );

    const upText = await upRes.text();
    if (!upRes.ok) {
      return new Response(
        JSON.stringify({
          error: {
            message: `Upstream Google trả lỗi HTTP ${upRes.status} cho model "${targetModel}": ${upText}`,
          },
        }),
        { status: upRes.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const parsed = JSON.parse(upText);
    const parts = parsed?.candidates?.[0]?.content?.parts || [];
    const reply =
      parts
        .filter((p: any) => typeof p.text === 'string' && !p.thought)
        .map((p: any) => p.text)
        .join('\n')
        .trim() || '';

    return new Response(
      JSON.stringify({
        id: `chatcmpl_${Date.now()}`,
        object: 'chat.completion',
        model: requestedModel,
        upstream_model: targetModel,
        choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }],
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: { message: err?.message || String(err) } }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
