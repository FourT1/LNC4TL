// ============================================================================
// db/auth_hydrate.ts — Nạp hồ sơ `public.profiles` sau xác thực & đồng bộ dữ liệu người dùng
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  accountToPersonProfile,
  fetchOwnProfileFromSupabase,
  getSupabaseTokenBundle,
  getValidSupabaseAccessToken,
  setSupabaseTokenBundle,
  upsertOwnProfileToSupabase,
  type SupabaseTokenBundle,
} from '../../core/auth';
import type { AuthSession } from '../../core/types';
import { getActiveProfile, setActiveProfile } from '../profile_store';
import { syncAiDataWithSupabase } from './ai_sync_repo';
import { removeRememberedAccount, saveRememberedAccount } from './auth_storage';
import {
  persistSessionRecord,
  readCachedAccountById,
  upsertCachedAccount,
} from './auth_session_store';
import { getActiveAuthSessionSync } from './connection';
import { syncEventsAndJournalsWithSupabase } from './events_journals_sync';

/** Đồng bộ toàn bộ dữ liệu cá nhân (`events`, `journals`, `ai_readings`, `ai_chat_*`) từ Supabase */
export async function syncUserDataFromSupabase(userId?: string): Promise<void> {
  const uid = userId || getActiveAuthSessionSync()?.accountId || getActiveProfile()?.id;
  if (!uid) return;
  await Promise.allSettled([
    syncEventsAndJournalsWithSupabase(uid),
    syncAiDataWithSupabase(uid),
  ]);
}

/** Bí danh đồng bộ toàn bộ dữ liệu người dùng từ Supabase */
export const syncAllUserDataFromSupabase = syncUserDataFromSupabase;

/** Nạp `public.profiles` từ Supabase (hoặc khởi tạo nếu chưa có) sau khi có bộ token hợp lệ */
export async function hydrateAuthenticatedAccount(
  tokens: SupabaseTokenBundle,
  rememberMe: boolean,
  loggedInAt = new Date().toISOString()
): Promise<AuthSession> {
  setSupabaseTokenBundle(tokens);

  const fallbackName = tokens.email.split('@')[0] || 'Người dùng';
  let account = await fetchOwnProfileFromSupabase(tokens.userId, tokens.email, tokens.accessToken);

  if (!account) {
    const cached = await readCachedAccountById(tokens.userId);
    account =
      (await upsertOwnProfileToSupabase(
        {
          userId: tokens.userId,
          email: tokens.email,
          displayName: cached?.displayName || fallbackName,
          gender: cached?.gender || '男',
          solarBirthDate: cached?.solarBirthDate || '',
          birthTimeIndex: cached?.birthTimeIndex ?? UNKNOWN_BIRTH_TIME_INDEX,
          avatar: cached?.avatar || '🐉',
        },
        tokens.accessToken
      )) || {
        id: tokens.userId,
        email: tokens.email,
        username: tokens.email,
        displayName: cached?.displayName || fallbackName,
        gender: cached?.gender || '男',
        solarBirthDate: cached?.solarBirthDate || '',
        birthTimeIndex: cached?.birthTimeIndex ?? UNKNOWN_BIRTH_TIME_INDEX,
        avatar: cached?.avatar || '🐉',
        role: tokens.roleFromAppMeta,
        createdAt: loggedInAt,
        updatedAt: loggedInAt,
      };
  }

  // Nếu quyền `role` trên bảng `public.profiles` khác với `app_metadata.role` trong JWT hiện tại
  // (VD vừa được cấp quyền `admin` trên Supabase Dashboard), ép refresh JWT ngay để nhận claim mới!
  let activeTokens = tokens;
  if (account.role !== tokens.roleFromAppMeta) {
    await getValidSupabaseAccessToken(true);
    const refreshed = getSupabaseTokenBundle();
    if (refreshed && refreshed.userId === tokens.userId) {
      activeTokens = refreshed;
    }
  }

  await upsertCachedAccount(account);
  const profile = accountToPersonProfile(account);
  setActiveProfile(profile);

  const session: AuthSession = {
    accountId: account.id,
    email: account.email,
    username: account.email,
    displayName: account.displayName,
    avatar: account.avatar,
    role: account.role,
    rememberMe,
    loggedInAt,
    accessToken: activeTokens.accessToken,
    refreshToken: activeTokens.refreshToken,
    expiresAt: activeTokens.expiresAt,
  };

  await persistSessionRecord(session);

  if (rememberMe) {
    saveRememberedAccount({
      accountId: account.id,
      email: account.email,
      username: account.email,
      displayName: account.displayName,
      avatar: account.avatar,
      role: account.role,
      lastLoginAt: loggedInAt,
    });
  } else {
    removeRememberedAccount(account.email);
  }

  void syncUserDataFromSupabase(account.id);
  return session;
}
