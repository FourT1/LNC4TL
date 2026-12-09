// ============================================================================
// auth.ts — Engine thuần TypeScript xử lý Xác thực Email Supabase, Phân quyền
// Admin/User, Kiểm tra Hồ sơ Sinh & Đồng bộ bảng `public.profiles`.
// Không import React.
// ============================================================================

import {
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_SUPABASE_URL,
  SUPABASE_CFG_KEY,
  callSupabaseEdgeFunction,
  callSupabaseRest,
  getSupabaseConfig,
  getSupabaseTokenBundle,
  getValidSupabaseAccessToken,
  isEmailNotConfirmedError,
  saveSupabaseConfig,
  setSupabaseTokenBundle,
  subscribeSupabaseTokenChanges,
  supabaseRefreshAccessToken,
  supabaseRequestPasswordRecovery,
  supabaseResendSignupOtp,
  supabaseSignInWithPassword,
  supabaseSignOut,
  supabaseSignUpWithEmail,
  supabaseUpdateUserPassword,
  supabaseVerifyEmailOtp,
  translateSupabaseAuthError,
  type SupabaseAuthUserPayload,
  type SupabaseHttpResult,
  type SupabaseTokenBundle,
} from './supabase_client';
import { supabaseFetch } from './supabase/http';
import { SUPABASE_SCHEMA_SQL } from './supabase/schema_sql';
import { safeTrim } from './shared/text';
import {
  EMAIL_NOT_CONFIRMED_CODE,
  UNKNOWN_BIRTH_TIME_INDEX,
  type AccountRole,
  type AuthAccount,
  type PersonProfile,
  type ProfileRequirementLevel,
  type RecoveryOtpSession,
  type SupabaseAuthConfig,
} from './types';

export {
  EMAIL_NOT_CONFIRMED_CODE,
  UNKNOWN_BIRTH_TIME_INDEX,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  SUPABASE_CFG_KEY,
  getSupabaseConfig,
  saveSupabaseConfig,
  setSupabaseTokenBundle,
  getSupabaseTokenBundle,
  subscribeSupabaseTokenChanges,
  getValidSupabaseAccessToken,
  isEmailNotConfirmedError,
  callSupabaseRest,
  callSupabaseEdgeFunction,
  supabaseSignUpWithEmail,
  supabaseSignInWithPassword,
  supabaseVerifyEmailOtp,
  supabaseResendSignupOtp,
  supabaseRequestPasswordRecovery,
  supabaseRefreshAccessToken,
  supabaseUpdateUserPassword,
  supabaseSignOut,
  translateSupabaseAuthError,
  SUPABASE_SCHEMA_SQL,
  type RecoveryOtpSession,
  type SupabaseAuthUserPayload,
  type SupabaseTokenBundle,
  type SupabaseHttpResult,
};

/** Danh sách 13 khung giờ sinh Âm lịch (0..12) dùng trong form hồ sơ cá nhân */
export const BIRTH_HOUR_OPTIONS: { index: number; label: string }[] = [
  { index: 0, label: 'Giờ Tý Sớm (00:00 – 01:00)' },
  { index: 1, label: 'Giờ Sửu (01:00 – 03:00)' },
  { index: 2, label: 'Giờ Dần (03:00 – 05:00)' },
  { index: 3, label: 'Giờ Mão (05:00 – 07:00)' },
  { index: 4, label: 'Giờ Thìn (07:00 – 09:00)' },
  { index: 5, label: 'Giờ Tỵ (09:00 – 11:00)' },
  { index: 6, label: 'Giờ Ngọ (11:00 – 13:00)' },
  { index: 7, label: 'Giờ Mùi (13:00 – 15:00)' },
  { index: 8, label: 'Giờ Thân (15:00 – 17:00)' },
  { index: 9, label: 'Giờ Dậu (17:00 – 19:00)' },
  { index: 10, label: 'Giờ Tuất (19:00 – 21:00)' },
  { index: 11, label: 'Giờ Hợi (21:00 – 23:00)' },
  { index: 12, label: 'Giờ Tý Muộn (23:00 – 24:00)' },
];

/** Danh sách emoji đại diện gợi ý cho hồ sơ cá nhân */
export const SUGGESTED_AVATARS: string[] = [
  '🐉',
  '🦋',
  '🦁',
  '🐰',
  '🦊',
  '🐼',
  '🐯',
  '🌸',
  '🌟',
  '🌙',
  '👑',
  '🍀',
];

/** Chuẩn hóa địa chỉ email (viết thường & cắt khoảng trắng) */
export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase();
}

/** Chuẩn hóa chuỗi định danh đăng nhập không phân biệt hoa/thường */
export function normalizeUsername(usernameOrEmail: string): string {
  return (usernameOrEmail || '').trim().toLowerCase();
}

/** Kiểm tra tính hợp lệ của địa chỉ Email */
export function validateEmail(email: string): string | null {
  const trimmed = safeTrim(email);
  if (!trimmed) {
    return 'Vui lòng nhập địa chỉ Email.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return 'Địa chỉ Email không hợp lệ (VD: tenban@gmail.com).';
  }
  return null;
}

/** Kiểm tra tên đăng nhập hoặc email (giữ tương thích cho các lời gọi cũ) */
export function validateUsername(usernameOrEmail: string): string | null {
  const trimmed = safeTrim(usernameOrEmail);
  if (trimmed.includes('@')) return validateEmail(trimmed);
  if (trimmed.length < 3) {
    return 'Tên đăng nhập phải có ít nhất 3 ký tự.';
  }
  return null;
}

/** Kiểm tra tính hợp lệ của mật khẩu (>= 6 ký tự theo chuẩn Supabase Auth) */
export function validatePassword(password: string): string | null {
  if (!password || password.length < 6) {
    return 'Mật khẩu phải có ít nhất 6 ký tự.';
  }
  return null;
}

/** Kiểm tra mã OTP gồm đúng 6 chữ số */
export function validateOtpToken(token: string): string | null {
  const clean = (token || '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return 'Vui lòng nhập đủ mã OTP gồm 6 chữ số.';
  }
  return null;
}

/** Kiểm tra quyền Quản trị viên (`role === 'admin'`) */
export function isAdminRole(role: unknown): role is 'admin' {
  return role === 'admin';
}

/** Chuẩn hóa chuỗi `role` về `'admin' | 'user'` */
export function normalizeAccountRole(role: unknown): AccountRole {
  return role === 'admin' ? 'admin' : 'user';
}

/** Kiểm tra chuỗi ngày sinh dương lịch định dạng dd/mm/yyyy hợp lệ */
export function validateSolarBirthDate(dmy: string): boolean {
  const trimmed = safeTrim(dmy);
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDays = new Date(year, month, 0).getDate();
  return day >= 1 && day <= maxDays;
}

/** Chuẩn hóa chuỗi ngày sinh về dạng dd/mm/yyyy (2 chữ số ngày & tháng) */
export function normalizeSolarBirthDate(dmy: string): string {
  const trimmed = safeTrim(dmy);
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[1].padStart(2, '0')}/${match[2].padStart(2, '0')}/${match[3]}`;
}

// ---------------------------------------------------------------------------
// Kiểm tra mức độ hoàn thiện Hồ sơ Sinh Cá nhân
// ---------------------------------------------------------------------------

/** Kiểm tra chỉ số giờ sinh hợp lệ (0..12 tương ứng 13 khung giờ Âm lịch) */
export function isValidBirthTimeIndex(idx: unknown): idx is number {
  return typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx <= 12;
}

/** Lấy nhãn hiển thị cho chỉ số giờ sinh (trả về 'Chưa rõ giờ sinh' nếu = -1) */
export function getBirthHourLabel(birthTimeIndex: number): string {
  if (!isValidBirthTimeIndex(birthTimeIndex)) return 'Chưa rõ giờ sinh';
  return BIRTH_HOUR_OPTIONS.find((h) => h.index === birthTimeIndex)?.label || `Giờ #${birthTimeIndex}`;
}

/** Đã có ngày sinh Dương lịch hợp lệ — đủ để dùng Trạch Nhật */
export function hasBirthDateProfile(
  p: Pick<PersonProfile, 'solarBirthDate'> | null | undefined
): boolean {
  return Boolean(p && validateSolarBirthDate(p.solarBirthDate));
}

/** Đã có đủ cả ngày sinh Dương lịch và giờ sinh Âm lịch (0..12) — đủ cho Tinh Bàn, Nhật Vận, Đại Sư AI */
export function hasFullNatalProfile(
  p: Pick<PersonProfile, 'solarBirthDate' | 'birthTimeIndex'> | null | undefined
): boolean {
  return Boolean(
    p && validateSolarBirthDate(p.solarBirthDate) && isValidBirthTimeIndex(p.birthTimeIndex)
  );
}

/** Kiểm tra hồ sơ có đáp ứng cấp độ yêu cầu của tính năng hay không */
export function meetsProfileRequirement(
  p: PersonProfile | null | undefined,
  level: ProfileRequirementLevel
): boolean {
  return level === 'full_chart' ? hasFullNatalProfile(p) : hasBirthDateProfile(p);
}

/** Chuyển đổi thông tin tài khoản cá nhân sang đối tượng PersonProfile dùng cho các Engine */
export function accountToPersonProfile(
  acc: Pick<
    AuthAccount,
    'id' | 'displayName' | 'gender' | 'solarBirthDate' | 'birthTimeIndex' | 'avatar'
  >
): PersonProfile {
  return {
    id: acc.id,
    name: (acc.displayName || '').trim() || 'Tôi',
    gender: acc.gender === '女' ? '女' : '男',
    solarBirthDate: (acc.solarBirthDate || '').trim(),
    birthTimeIndex: isValidBirthTimeIndex(acc.birthTimeIndex)
      ? acc.birthTimeIndex
      : UNKNOWN_BIRTH_TIME_INDEX,
    avatar: acc.avatar || '🐉',
  };
}

// ---------------------------------------------------------------------------
// `public.profiles` Cloud Helpers (SQL tham khảo đã chuyển sang ./supabase/schema_sql)
// ---------------------------------------------------------------------------

interface RemoteProfileRow {
  user_id: string;
  email?: string;
  display_name?: string;
  gender?: string;
  solar_birth_date?: string;
  birth_time_index?: number;
  avatar?: string;
  role?: string;
  created_at?: string;
  updated_at?: string;
}

function mapRemoteProfileToAccount(row: RemoteProfileRow, fallbackEmail = ''): AuthAccount {
  const email = normalizeEmail(row.email || fallbackEmail);
  const rawIdx = Number(row.birth_time_index);
  const defaultName = email ? email.split('@')[0] : 'Người dùng';
  return {
    id: String(row.user_id),
    email,
    username: email,
    displayName: String(row.display_name || defaultName).trim() || defaultName,
    gender: row.gender === '女' ? '女' : '男',
    solarBirthDate: typeof row.solar_birth_date === 'string' ? row.solar_birth_date : '',
    birthTimeIndex: isValidBirthTimeIndex(rawIdx) ? rawIdx : UNKNOWN_BIRTH_TIME_INDEX,
    avatar: String(row.avatar || '🐉'),
    role: normalizeAccountRole(row.role),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

/** Kiểm tra kết nối tới bảng `public.profiles` trên Supabase Cloud */
export async function testSupabaseConnection(
  customCfg?: SupabaseAuthConfig
): Promise<{ ok: boolean; error?: string }> {
  const cfg = customCfg ?? getSupabaseConfig();
  const url = (cfg.url || '').trim().replace(/\/+$/, '');
  const anonKey = (cfg.anonKey || '').trim();
  if (!url || !anonKey) {
    return { ok: false, error: 'Chưa cấu hình URL hoặc Anon Key của Supabase.' };
  }

  try {
    const token = (await getValidSupabaseAccessToken(false)) || anonKey;
    const res = await supabaseFetch(`${url}/rest/v1/profiles?select=user_id&limit=1`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      return { ok: false, error: `Supabase phản hồi mã HTTP ${res.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Đọc hồ sơ cá nhân & `role` mới nhất của tài khoản đang đăng nhập từ `public.profiles` */
export async function fetchOwnProfileFromSupabase(
  userId: string,
  fallbackEmail = '',
  accessToken?: string
): Promise<AuthAccount | null> {
  if (!userId) return null;
  const uid = encodeURIComponent(userId);
  const res = await callSupabaseRest<RemoteProfileRow[]>(
    `profiles?user_id=eq.${uid}&select=*&limit=1`,
    { method: 'GET', accessToken }
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
    return null;
  }
  saveSupabaseConfig({ ...getSupabaseConfig(), lastSyncedAt: new Date().toISOString() });
  return mapRemoteProfileToAccount(res.data[0], fallbackEmail);
}

/**
 * Cập nhật thông tin hồ sơ cá nhân lên `public.profiles` (KHÔNG gửi cột `role` từ client
 * để tuân thủ tuyệt đối trigger bảo mật `private.guard_profile_role_change`).
 */
export async function upsertOwnProfileToSupabase(
  params: {
    userId: string;
    email: string;
    displayName: string;
    gender: '男' | '女';
    solarBirthDate: string;
    birthTimeIndex: number;
    avatar: string;
  },
  accessToken?: string
): Promise<AuthAccount | null> {
  if (!params.userId) return null;
  const nowIso = new Date().toISOString();
  const cleanEmail = normalizeEmail(params.email);
  const safeIdx = isValidBirthTimeIndex(params.birthTimeIndex)
    ? params.birthTimeIndex
    : UNKNOWN_BIRTH_TIME_INDEX;

  // 1. Ưu tiên PATCH dòng đã có (không đụng cột `role` để giữ nguyên quyền 'admin' hoặc 'user')
  const uid = encodeURIComponent(params.userId);
  const patchRes = await callSupabaseRest<RemoteProfileRow[]>(`profiles?user_id=eq.${uid}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    accessToken,
    body: {
      ...(cleanEmail ? { email: cleanEmail } : {}),
      display_name: params.displayName,
      gender: params.gender === '女' ? '女' : '男',
      solar_birth_date: params.solarBirthDate || '',
      birth_time_index: safeIdx,
      avatar: params.avatar || '🐉',
      updated_at: nowIso,
    },
  });

  if (patchRes.ok && Array.isArray(patchRes.data) && patchRes.data.length > 0) {
    saveSupabaseConfig({ ...getSupabaseConfig(), lastSyncedAt: nowIso });
    return mapRemoteProfileToAccount(patchRes.data[0], cleanEmail);
  }

  // 2. Chỉ INSERT nếu dòng chưa tồn tại (không gửi `role`, trigger tự gán 'user')
  const insertRes = await callSupabaseRest<RemoteProfileRow[]>('profiles', {
    method: 'POST',
    prefer: 'return=representation',
    accessToken,
    body: {
      user_id: params.userId,
      email: cleanEmail,
      display_name: params.displayName,
      gender: params.gender === '女' ? '女' : '男',
      solar_birth_date: params.solarBirthDate || '',
      birth_time_index: safeIdx,
      avatar: params.avatar || '🐉',
      updated_at: nowIso,
    },
  });

  if (insertRes.ok && Array.isArray(insertRes.data) && insertRes.data.length > 0) {
    saveSupabaseConfig({ ...getSupabaseConfig(), lastSyncedAt: nowIso });
    return mapRemoteProfileToAccount(insertRes.data[0], cleanEmail);
  }

  return null;
}
