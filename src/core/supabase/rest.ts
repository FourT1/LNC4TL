// ============================================================================
// supabase/rest.ts — Gọi PostgREST (`/rest/v1/<path>`) kèm JWT người dùng,
// tự thử lại 1 lần khi token vừa hết hạn (401). Không import React.
// ============================================================================

import { getValidSupabaseAccessToken, refreshTokenForRetryAfter401 } from './access_token';
import { getSupabaseConfig } from './config';
import { networkErrorResult, supabaseFetch } from './http';
import type { SupabaseHttpResult } from './types';

/** Gọi Supabase PostgREST (`/rest/v1/<path>`) kèm user JWT và tự retry 1 lần nếu token vừa hết hạn */
export async function callSupabaseRest<T = any>(
  pathAndQuery: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
    accessToken?: string;
    _retried401?: boolean;
  }
): Promise<SupabaseHttpResult<T>> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
    return { ok: false, status: 0, data: null, error: 'Supabase Cloud đang tắt.' };
  }

  const cleanPath = pathAndQuery.replace(/^\/+/, '');
  const method = options?.method || 'GET';
  const token = options?.accessToken ?? (await getValidSupabaseAccessToken(false));

  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${token || cfg.anonKey}`,
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.prefer) {
    headers['Prefer'] = options.prefer;
  }

  try {
    const res = await supabaseFetch(`${cfg.url}/rest/v1/${cleanPath}`, {
      method,
      headers,
      ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

    const freshToken = await refreshTokenForRetryAfter401(res.status, options);
    if (freshToken) {
      return callSupabaseRest<T>(cleanPath, {
        ...options,
        accessToken: freshToken,
        _retried401: true,
      });
    }

    // PostgREST: thân không phải JSON thì giữ nguyên chuỗi gốc
    const rawText = await res.text();
    let parsed: any = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    }

    if (!res.ok) {
      const errMsg =
        typeof parsed === 'object' && parsed
          ? String(parsed.message || parsed.error || parsed.details || `HTTP ${res.status}`)
          : `HTTP ${res.status}`;
      return { ok: false, status: res.status, data: null, error: errMsg };
    }

    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    return networkErrorResult<T>(err);
  }
}
