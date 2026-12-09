// ============================================================================
// supabase/http.ts — Tầng HTTP dùng chung cho mọi lệnh gọi Supabase
// (GoTrue /auth/v1, PostgREST /rest/v1, Edge Functions /functions/v1).
// Bọc `fetchWithTimeout` của core/shared/http. Không import React.
// ============================================================================

import type { SupabaseAuthConfig } from '../types';
import { fetchWithTimeout, isHttpError } from '../shared/http';
import type { SupabaseHttpResult } from './types';

/**
 * Gọi `fetch` tới Supabase qua `fetchWithTimeout`.
 * - `timeoutMs: 0` = không giới hạn thời gian (client Supabase trước nay không đặt timeout).
 * - Lỗi mạng được ném lại bằng lỗi gốc của `fetch` (không bọc `HttpError`) để
 *   thông báo hiển thị & bước dịch lỗi tiếng Việt giữ nguyên như trước.
 */
export async function supabaseFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchWithTimeout(url, { ...init, timeoutMs: 0 });
  } catch (err) {
    if (isHttpError(err) && err.kind === 'network') {
      const cause = (err as { cause?: unknown }).cause;
      throw cause !== undefined ? cause : err;
    }
    throw err;
  }
}

/** Header JSON chuẩn của Supabase: `apikey` + `Authorization: Bearer <token>` (mặc định anon key) */
export function supabaseJsonHeaders(
  cfg: SupabaseAuthConfig,
  bearerToken: string = cfg.anonKey
): Record<string, string> {
  return {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${bearerToken}`,
    'Content-Type': 'application/json',
  };
}

/** Parse JSON từ chuỗi phản hồi; chuỗi rỗng hoặc JSON hỏng → `null` */
export function parseJsonOrNull(rawText: string): any {
  try {
    return rawText ? JSON.parse(rawText) : null;
  } catch {
    return null;
  }
}

/** Kết quả chuẩn khi lệnh gọi PostgREST / Edge Function lỗi mạng (status 0) */
export function networkErrorResult<T>(err: unknown): SupabaseHttpResult<T> {
  return {
    ok: false,
    status: 0,
    data: null,
    isNetworkError: true,
    error: err instanceof Error ? err.message : String(err),
  };
}
