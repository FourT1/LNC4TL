// ============================================================================
// supabase/functions.ts — Gọi Supabase Edge Functions (`/functions/v1/<slug>`)
// kèm JWT phiên đăng nhập, tự thử lại 1 lần khi gặp 401. Không import React.
// ============================================================================

import { getValidSupabaseAccessToken, refreshTokenForRetryAfter401 } from './access_token';
import { getSupabaseConfig } from './config';
import { networkErrorResult, parseJsonOrNull, supabaseFetch, supabaseJsonHeaders } from './http';
import type { SupabaseHttpResult } from './types';

/** Gọi Supabase Edge Function (`/functions/v1/<slug>`) kèm JWT của phiên đăng nhập hiện tại */
export async function callSupabaseEdgeFunction<T = any>(
  slug: string,
  body?: unknown,
  options?: {
    method?: 'POST' | 'GET';
    accessToken?: string;
    _retried401?: boolean;
  }
): Promise<SupabaseHttpResult<T>> {
  const cfg = getSupabaseConfig();
  const token = options?.accessToken ?? (await getValidSupabaseAccessToken(false));
  if (!token) {
    return {
      ok: false,
      status: 401,
      data: null,
      error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  const method = options?.method || 'POST';
  const headers = supabaseJsonHeaders(cfg, token);

  try {
    const res = await supabaseFetch(`${cfg.url}/functions/v1/${slug.replace(/^\/+/, '')}`, {
      method,
      headers,
      ...(method !== 'GET' ? { body: JSON.stringify(body ?? {}) } : {}),
    });

    const freshToken = await refreshTokenForRetryAfter401(res.status, options);
    if (freshToken) {
      return callSupabaseEdgeFunction<T>(slug, body, {
        ...options,
        accessToken: freshToken,
        _retried401: true,
      });
    }

    const rawText = await res.text();
    const parsed = parseJsonOrNull(rawText);

    if (!res.ok) {
      // Ưu tiên error/message trong JSON → 300 ký tự đầu của thân → câu mặc định
      const errMsg =
        (parsed && typeof parsed === 'object' && (parsed.error || parsed.message)) ||
        rawText.slice(0, 300) ||
        `Edge Function ${slug} trả lỗi HTTP ${res.status}.`;
      return {
        ok: false,
        status: res.status,
        data: parsed as T | null,
        error: String(errMsg),
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed as T,
    };
  } catch (err) {
    return networkErrorResult<T>(err);
  }
}
