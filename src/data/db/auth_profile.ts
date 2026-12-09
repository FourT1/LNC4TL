// ============================================================================
// db/auth_profile.ts — Cập nhật hồ sơ sinh cá nhân & đổi mật khẩu tài khoản đang đăng nhập
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  accountToPersonProfile,
  isValidBirthTimeIndex,
  normalizeEmail,
  normalizeSolarBirthDate,
  setSupabaseTokenBundle,
  supabaseSignInWithPassword,
  supabaseUpdateUserPassword,
  upsertOwnProfileToSupabase,
  validatePassword,
  validateSolarBirthDate,
  type SupabaseTokenBundle,
} from '../../core/auth';
import type {
  AuthAccount,
  AuthSession,
  PersonProfile,
  ProfileRequirementLevel,
} from '../../core/types';
import { getActiveProfile, setActiveProfile } from '../profile_store';
import { getCurrentAuthSession } from './auth_session';
import {
  persistSessionRecord,
  readCachedAccountById,
  upsertCachedAccount,
} from './auth_session_store';
import { getRememberedAccounts, saveRememberedAccount } from './auth_storage';
import { getActiveAuthSessionSync } from './connection';

/**
 * Cập nhật thông tin hồ sơ sinh cá nhân (`profiles_cache` SQLite + `PATCH /rest/v1/profiles` + `ProfileStore`).
 * Kiểm tra ràng buộc theo `requireLevel`:
 * - `'birth_date'`: bắt buộc ngày sinh Dương lịch hợp lệ, cho phép `birthTimeIndex === -1`.
 * - `'full_chart'`: bắt buộc cả ngày sinh Dương lịch hợp lệ và `birthTimeIndex` trong `0..12`.
 */
export async function updatePersonalProfile(params: {
  accountId?: string;
  name: string;
  gender: '男' | '女';
  solarBirthDate: string;
  birthTimeIndex: number;
  avatar: string;
  requireLevel?: ProfileRequirementLevel;
}): Promise<{ profile: PersonProfile; session: AuthSession }> {
  const currentSession = getActiveAuthSessionSync() || (await getCurrentAuthSession());
  const targetAccountId =
    params.accountId || currentSession?.accountId || getActiveProfile()?.id || '';
  if (!targetAccountId || !currentSession) {
    throw new Error('Bạn cần đăng nhập để cập nhật hồ sơ cá nhân.');
  }

  const existing = (await readCachedAccountById(targetAccountId)) || {
    id: targetAccountId,
    email: currentSession.email,
    username: currentSession.email,
    displayName: currentSession.displayName,
    gender: '男' as const,
    solarBirthDate: '',
    birthTimeIndex: UNKNOWN_BIRTH_TIME_INDEX,
    avatar: currentSession.avatar || '🐉',
    role: currentSession.role,
  };

  const displayName = (params.name || '').trim() || existing.displayName || existing.email.split('@')[0];
  const rawBirth = (params.solarBirthDate || '').trim();

  if (params.requireLevel === 'birth_date' || params.requireLevel === 'full_chart') {
    if (!validateSolarBirthDate(rawBirth)) {
      throw new Error(
        'Vui lòng nhập ngày sinh Dương lịch hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/1995).'
      );
    }
  } else if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error(
      'Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/1995).'
    );
  }

  const normalizedBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  if (params.requireLevel === 'full_chart') {
    if (!isValidBirthTimeIndex(params.birthTimeIndex)) {
      throw new Error('Vui lòng chọn giờ sinh Âm lịch cụ thể để lập Lá Số Tử Vi & Luận giải.');
    }
  } else if (
    params.birthTimeIndex !== UNKNOWN_BIRTH_TIME_INDEX &&
    !isValidBirthTimeIndex(params.birthTimeIndex)
  ) {
    throw new Error('Chỉ số giờ sinh Âm lịch không hợp lệ.');
  }

  const finalBirthTimeIndex = isValidBirthTimeIndex(params.birthTimeIndex)
    ? params.birthTimeIndex
    : UNKNOWN_BIRTH_TIME_INDEX;
  const finalAvatar = (params.avatar || '').trim() || existing.avatar || '🐉';
  const finalGender: '男' | '女' = params.gender === '女' ? '女' : '男';
  const nowIso = new Date().toISOString();

  // Đồng bộ lên `public.profiles` trên Supabase (không đụng cột `role`)
  const remoteSynced = await upsertOwnProfileToSupabase({
    userId: targetAccountId,
    email: existing.email || currentSession.email,
    displayName,
    gender: finalGender,
    solarBirthDate: normalizedBirthDate,
    birthTimeIndex: finalBirthTimeIndex,
    avatar: finalAvatar,
  });

  const updatedAccount: AuthAccount = remoteSynced || {
    ...existing,
    displayName,
    gender: finalGender,
    solarBirthDate: normalizedBirthDate,
    birthTimeIndex: finalBirthTimeIndex,
    avatar: finalAvatar,
    role: existing.role,
    updatedAt: nowIso,
  };

  await upsertCachedAccount(updatedAccount);

  const profile = accountToPersonProfile(updatedAccount);
  const nextSession: AuthSession = {
    ...currentSession,
    displayName: updatedAccount.displayName,
    avatar: updatedAccount.avatar,
    role: updatedAccount.role,
  };

  await persistSessionRecord(nextSession);
  setActiveProfile(profile);

  const remembered = getRememberedAccounts();
  const isRemembered =
    nextSession.rememberMe ||
    remembered.some(
      (item) =>
        item.accountId === updatedAccount.id ||
        normalizeEmail(item.email) === normalizeEmail(updatedAccount.email)
    );
  if (isRemembered) {
    saveRememberedAccount({
      accountId: updatedAccount.id,
      email: updatedAccount.email,
      username: updatedAccount.email,
      displayName: updatedAccount.displayName,
      avatar: updatedAccount.avatar,
      role: updatedAccount.role,
      lastLoginAt: nextSession.loggedInAt,
    });
  }

  return { profile, session: nextSession };
}

/**
 * Đổi mật khẩu tài khoản Email đang đăng nhập trên Supabase Auth:
 * Xác thực lại mật khẩu hiện tại qua `grant_type=password`, sau đó gọi `PUT /auth/v1/user`.
 * Hỗ trợ cả chữ ký 2 tham số `(oldPassword, newPassword)` và 3 tham số `(accountIdOrEmail, oldPassword, newPassword)`.
 */
export async function changeCurrentAccountPassword(
  oldPassword: string,
  newPassword: string
): Promise<void>;
export async function changeCurrentAccountPassword(
  accountIdOrEmail: string,
  oldPassword: string,
  newPassword: string
): Promise<void>;
export async function changeCurrentAccountPassword(
  arg1: string,
  arg2: string,
  arg3?: string
): Promise<void> {
  const hasThreeArgs = typeof arg3 === 'string';
  const oldPassword = hasThreeArgs ? arg2 : arg1;
  const newPassword = hasThreeArgs ? arg3 : arg2;

  if (!oldPassword) {
    throw new Error('Vui lòng nhập mật khẩu hiện tại.');
  }
  const passwordErr = validatePassword(newPassword);
  if (passwordErr) throw new Error(passwordErr);

  const currentSession = getActiveAuthSessionSync() || (await getCurrentAuthSession());
  const email = normalizeEmail(
    currentSession?.email || (hasThreeArgs && arg1.includes('@') ? arg1 : '')
  );
  if (!email) {
    throw new Error('Không xác định được Email của phiên đăng nhập hiện tại.');
  }

  // 1. Xác thực lại mật khẩu hiện tại với Supabase Auth
  let verifiedTokens: SupabaseTokenBundle;
  try {
    verifiedTokens = await supabaseSignInWithPassword(email, oldPassword);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Email hoặc mật khẩu không chính xác')) {
      throw new Error('Mật khẩu hiện tại không đúng.');
    }
    throw err;
  }

  // 2. Cập nhật mật khẩu mới trên Supabase Auth
  await supabaseUpdateUserPassword(verifiedTokens.accessToken, newPassword);

  // 3. Giữ phiên hiện tại thông suốt bằng bộ token mới
  setSupabaseTokenBundle(verifiedTokens);
  if (currentSession) {
    await persistSessionRecord({
      ...currentSession,
      accessToken: verifiedTokens.accessToken,
      refreshToken: verifiedTokens.refreshToken,
      expiresAt: verifiedTokens.expiresAt,
    });
  }
}

/** Bí danh đổi mật khẩu tài khoản cá nhân */
export const changeAccountPassword = changeCurrentAccountPassword;
