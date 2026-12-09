// ============================================================================
// supabase/session.ts — Trạng thái bộ token phiên Supabase trong bộ nhớ và
// danh sách lắng nghe thay đổi token. Không gọi mạng, không import React.
// ============================================================================

import type { SupabaseTokenBundle } from './types';

let activeTokenBundle: SupabaseTokenBundle | null = null;
const tokenListeners = new Set<(bundle: SupabaseTokenBundle | null) => void>();

/** Báo cho mọi listener biết token vừa đổi (lỗi của listener chỉ ghi cảnh báo) */
export function notifyTokenListeners(bundle: SupabaseTokenBundle | null): void {
  for (const fn of tokenListeners) {
    try {
      fn(bundle);
    } catch (err) {
      console.warn('[Supabase] Token listener error:', err);
    }
  }
}

/** Nội bộ: đọc trực tiếp tham chiếu bundle đang hoạt động (không sao chép) */
export function peekActiveTokenBundle(): SupabaseTokenBundle | null {
  return activeTokenBundle;
}

/** Nội bộ: gán trực tiếp bundle đang hoạt động (không sao chép, không báo listener) */
export function replaceActiveTokenBundle(bundle: SupabaseTokenBundle | null): void {
  activeTokenBundle = bundle;
}

/** Đặt hoặc xoá bộ token phiên Supabase đang hoạt động trong bộ nhớ */
export function setSupabaseTokenBundle(bundle: SupabaseTokenBundle | null): void {
  activeTokenBundle = bundle ? { ...bundle } : null;
}

/** Lấy nhanh bộ token phiên Supabase hiện tại trong bộ nhớ */
export function getSupabaseTokenBundle(): SupabaseTokenBundle | null {
  return activeTokenBundle ? { ...activeTokenBundle } : null;
}

/** Đăng ký lắng nghe khi token được tự động làm mới ngầm */
export function subscribeSupabaseTokenChanges(
  listener: (bundle: SupabaseTokenBundle | null) => void
): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}
