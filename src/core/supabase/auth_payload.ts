// ============================================================================
// supabase/auth_payload.ts — Đọc thông tin người dùng & bộ token từ phản hồi
// GoTrue (/auth/v1/signup, /token, /verify). Không import React.
// ============================================================================

import type { SupabaseAuthUserPayload, SupabaseTokenBundle } from './types';

/** Lấy id, email (chữ thường) và vai trò `app_metadata.role` từ đối tượng user của GoTrue */
export function parseUserFromAuthPayload(
  rawUser: any,
  fallbackEmail = ''
): SupabaseAuthUserPayload | null {
  if (!rawUser || typeof rawUser !== 'object' || !rawUser.id) return null;
  const appRole = rawUser?.app_metadata?.role === 'admin' ? 'admin' : 'user';
  return {
    id: String(rawUser.id),
    email: String(rawUser.email || fallbackEmail || '').trim().toLowerCase(),
    roleFromAppMeta: appRole,
  };
}

/**
 * Dựng bộ token từ phản hồi GoTrue. Thiếu access/refresh token hoặc user → `null`.
 * `expiresAt` = `expires_at` nếu còn ở tương lai, ngược lại = bây giờ + `expires_in` (mặc định 3600 giây).
 */
export function parseTokenBundleFromAuthResponse(
  parsed: any,
  fallbackEmail = ''
): SupabaseTokenBundle | null {
  const accessToken = typeof parsed?.access_token === 'string' ? parsed.access_token.trim() : '';
  const refreshToken =
    typeof parsed?.refresh_token === 'string' ? parsed.refresh_token.trim() : '';
  const user = parseUserFromAuthPayload(parsed?.user, fallbackEmail);
  if (!accessToken || !refreshToken || !user) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof parsed?.expires_at === 'number' && parsed.expires_at > nowSec
      ? Math.floor(parsed.expires_at)
      : nowSec + (Number(parsed?.expires_in) || 3600);

  return {
    userId: user.id,
    email: user.email,
    accessToken,
    refreshToken,
    expiresAt,
    roleFromAppMeta: user.roleFromAppMeta,
  };
}
