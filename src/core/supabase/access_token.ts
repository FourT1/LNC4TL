// ============================================================================
// supabase/access_token.ts — Lấy access_token hợp lệ, tự refresh (chống gọi
// trùng) và hỗ trợ thử lại 1 lần khi máy chủ trả 401. Không import React.
// ============================================================================

import { supabaseRefreshAccessToken } from './gotrue';
import {
  notifyTokenListeners,
  peekActiveTokenBundle,
  replaceActiveTokenBundle,
} from './session';
import type { SupabaseTokenBundle } from './types';

let inflightRefreshPromise: Promise<SupabaseTokenBundle | null> | null = null;

/**
 * Lấy `access_token` hợp lệ của phiên hiện tại; tự động refresh (có deduplicate chống đụng độ)
 * khi token sắp hết hạn trong vòng < 60 giây hoặc khi truyền `forceRefresh = true`.
 */
export async function getValidSupabaseAccessToken(forceRefresh = false): Promise<string | null> {
  const current = peekActiveTokenBundle();
  if (!current) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceRefresh && current.accessToken && current.expiresAt - nowSec >= 60) {
    return current.accessToken;
  }

  if (!current.refreshToken) {
    return current.accessToken || null;
  }

  if (!inflightRefreshPromise) {
    const refreshTok = current.refreshToken;
    const emailFallback = current.email;
    inflightRefreshPromise = (async () => {
      const result = await supabaseRefreshAccessToken(refreshTok, emailFallback);
      if (result.bundle) {
        replaceActiveTokenBundle(result.bundle);
        notifyTokenListeners(result.bundle);
        return result.bundle;
      }
      if (result.invalidGrant) {
        replaceActiveTokenBundle(null);
        notifyTokenListeners(null);
        return null;
      }
      // Lỗi mạng tạm thời: giữ nguyên bundle cũ để thử lại sau
      return peekActiveTokenBundle();
    })().finally(() => {
      inflightRefreshPromise = null;
    });
  }

  const refreshed = await inflightRefreshPromise;
  return refreshed?.accessToken || null;
}

/**
 * Sau khi máy chủ trả 401: nếu lệnh gọi dùng token của phiên (không truyền `accessToken` riêng),
 * chưa thử lại và phiên có refresh token → ép refresh và trả về token mới để gọi lại 1 lần.
 * Ngược lại trả `null` (không thử lại).
 */
export async function refreshTokenForRetryAfter401(
  status: number,
  options?: { accessToken?: string; _retried401?: boolean }
): Promise<string | null> {
  if (
    status === 401 &&
    !options?.accessToken &&
    !options?._retried401 &&
    peekActiveTokenBundle()?.refreshToken
  ) {
    return getValidSupabaseAccessToken(true);
  }
  return null;
}
