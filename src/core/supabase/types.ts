// ============================================================================
// supabase/types.ts — Kiểu dữ liệu dùng chung của client Supabase
// (Auth GoTrue, PostgREST, Edge Functions). Không import React.
// ============================================================================

import type { AccountRole } from '../types';

/** Thông tin người dùng rút gọn đọc từ phản hồi GoTrue */
export interface SupabaseAuthUserPayload {
  id: string;
  email: string;
  roleFromAppMeta: AccountRole;
}

/** Bộ token phiên đăng nhập Supabase */
export interface SupabaseTokenBundle {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  /** Epoch giây UTC khi accessToken hết hạn */
  expiresAt: number;
  roleFromAppMeta: AccountRole;
}

/** Kết quả gọi PostgREST / Edge Function (không ném lỗi, trả về cờ `ok`) */
export interface SupabaseHttpResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  isNetworkError?: boolean;
}
