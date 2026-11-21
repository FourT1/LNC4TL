// ============================================================================
// scripts/ai-gateway/supabase-edge-index.ts
// Mã nguồn Supabase Edge Function Gateway cho Lưu Nhật Các (Dùng cho PC, Android & iOS)
// Deploy (BẮT BUỘC bật xác thực JWT hoặc đặt LNC_GATEWAY_SECRET):
//   supabase functions deploy lnc-ai-gateway
// Secrets:
//   supabase secrets set UPSTREAM_GEMINI_KEY=your_google_account_key
//   supabase secrets set LNC_GATEWAY_SECRET=your_long_random_bearer_secret
//   supabase secrets set ALLOWED_ORIGIN=https://your-app-origin
// ============================================================================

function buildCorsHeaders(req: Request): Record<string, string> {
  // @ts-ignore: Deno env
  const allowedOrigin = (Deno.env.get('ALLOWED_ORIGIN') || 'tauri://localhost').trim();
  const reqOrigin = (req.headers.get('origin') || '').trim();
  const originHeader = reqOrigin && reqOrigin === allowedOrigin ? reqOrigin : allowedOrigin;
  return {
    'Access-Control-Allow-Origin': originHeader,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}

function resolveUpstreamModelName(requestedModel: string): string {
  const m = (requestedModel || '').trim();
  if (!m) return '';
  if (m.toLowerCase() === 'gemini-argon') {
    return 'gemini-4-argon';
  }
  return m.replace(/^models\//i, '');
}

// @ts-ignore: Deno runtime on Supabase Edge Functions
Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Bắt buộc xác thực Bearer token (LNC_GATEWAY_SECRET) — tuyệt đối không mở proxy công khai
  // @ts-ignore: Deno env
  const gatewaySecret = (Deno.env.get('LNC_GATEWAY_SECRET') || '').trim();
  if (!gatewaySecret) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Chưa cấu hình LNC_GATEWAY_SECRET trên Supabase Secrets.' }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
  const authHeader = (req.headers.get('authorization') || '').trim();
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token || token !== gatewaySecret) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Unauthorized: thiếu hoặc sai mã xác thực Gateway.' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // @ts-ignore: Deno env
  const apiKey = (Deno.env.get('UPSTREAM_GEMINI_KEY') || '').trim();
  const url = new URL(req.url);

  if (req.method === 'GET' && url.pathname.endsWith('/health')) {
    return new Response(
      JSON.stringify({
        ok: true,
        gateway: 'lnc-supabase-edge-gateway',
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
    const requestedModel = String(body.model || '').trim();
    const targetModel = resolveUpstreamModelName(requestedModel);
    if (!targetModel) {
      return new Response(
        JSON.stringify({ error: { message: 'Thiếu tham số model trong yêu cầu.' } }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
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
