// ============================================================================
// db/auth_session.ts — Khôi phục phiên đăng nhập khi mở app, hồ sơ hiện hành & đăng xuất
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  accountToPersonProfile,
  fetchOwnProfileFromSupabase,
  getSupabaseTokenBundle,
  getValidSupabaseAccessToken,
  normalizeAccountRole,
  normalizeEmail,
  setSupabaseTokenBundle,
  supabaseSignOut,
} from '../../core/auth';
import type { AuthAccount, AuthSession, PersonProfile } from '../../core/types';
import { getActiveProfile, setActiveProfile } from '../profile_store';
import { syncUserDataFromSupabase } from './auth_hydrate';
import {
  persistSessionRecord,
  readCachedAccountById,
  upsertCachedAccount,
} from './auth_session_store';
import {
  AUTH_SESSION_STORAGE_KEY,
  AUTH_SESSION_TEMP_KEY,
  saveRememberedAccount,
  type AuthSessionRow,
} from './auth_storage';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';

function parseStoredCandidateSession(raw: Partial<AuthSession> | null): AuthSession | null {
  if (!raw || typeof raw.accountId !== 'string' || !raw.accountId.trim()) return null;
  const email = normalizeEmail(raw.email || raw.username || '');
  if (!email) return null;
  return {
    accountId: raw.accountId.trim(),
    email,
    username: email,
    displayName: String(raw.displayName || email.split('@')[0] || 'Người dùng'),
    avatar: String(raw.avatar || '🐉'),
    role: normalizeAccountRole(raw.role),
    rememberMe: Boolean(raw.rememberMe),
    loggedInAt: String(raw.loggedInAt || new Date().toISOString()),
    accessToken: typeof raw.accessToken === 'string' ? raw.accessToken : '',
    refreshToken: typeof raw.refreshToken === 'string' ? raw.refreshToken : '',
    expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : 0,
  };
}

/**
 * Khôi phục phiên đăng nhập khi mở ứng dụng:
 * - Tải nhanh từ `profiles_cache` cục bộ để sẵn sàng offline.
 * - Khi có mạng: tự động refresh JWT và đọc `public.profiles` để cập nhật ngay quyền `role` mới nhất từ Supabase Dashboard!
 */
export async function getCurrentAuthSession(): Promise<AuthSession | null> {
  const cached = getActiveAuthSessionSync();
  if (cached) {
    const active = getActiveProfile();
    if (!active || active.id !== cached.accountId) {
      const localAcc = await readCachedAccountById(cached.accountId);
      if (localAcc) {
        setActiveProfile(accountToPersonProfile(localAcc));
      }
    }
    return cached;
  }

  let candidate: AuthSession | null = null;

  try {
    const tempRaw = sessionStorage.getItem(AUTH_SESSION_TEMP_KEY);
    if (tempRaw) {
      candidate = parseStoredCandidateSession(JSON.parse(tempRaw));
    }
  } catch {
    // ignore
  }

  if (!candidate && isTauriRuntime()) {
    try {
      const database = await getDb();
      const rows = await database.select<AuthSessionRow[]>(
        'SELECT * FROM auth_session WHERE id = 1 LIMIT 1'
      );
      if (rows.length > 0 && rows[0].remember_me === 1) {
        const r = rows[0];
        candidate = parseStoredCandidateSession({
          accountId: r.user_id,
          email: r.email,
          username: r.email,
          displayName: r.display_name,
          avatar: r.avatar || '🐉',
          role: normalizeAccountRole(r.role),
          rememberMe: true,
          loggedInAt: r.logged_in_at,
          accessToken: r.access_token || '',
          refreshToken: r.refresh_token || '',
          expiresAt: Number(r.expires_at) || 0,
        });
      }
    } catch (err) {
      console.warn('[Auth] Read SQLite auth_session warning:', err);
    }
  }

  if (!candidate) {
    try {
      const localRaw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (localRaw) {
        const parsed = parseStoredCandidateSession(JSON.parse(localRaw));
        if (parsed && parsed.rememberMe) {
          candidate = parsed;
        }
      }
    } catch {
      // ignore
    }
  }

  if (!candidate || (!candidate.accessToken && !candidate.refreshToken)) {
    setSupabaseTokenBundle(null);
    setCachedAuthSession(null);
    setActiveProfile(null);
    return null;
  }

  // Nạp token vào supabase_client
  setSupabaseTokenBundle({
    userId: candidate.accountId,
    email: candidate.email,
    accessToken: candidate.accessToken || '',
    refreshToken: candidate.refreshToken || '',
    expiresAt: candidate.expiresAt || 0,
    roleFromAppMeta: candidate.role,
  });

  // Nạp trước hồ sơ từ cache cục bộ để hoạt động mượt kể cả khi offline
  const cachedAccount = await readCachedAccountById(candidate.accountId);
  if (cachedAccount) {
    setActiveProfile(accountToPersonProfile(cachedAccount));
    candidate = {
      ...candidate,
      displayName: cachedAccount.displayName,
      avatar: cachedAccount.avatar,
      role: cachedAccount.role,
    };
  }
  setCachedAuthSession(candidate);

  // Thử làm mới JWT & đồng bộ `role` mới nhất từ `public.profiles` trên Supabase Cloud
  const validToken = await getValidSupabaseAccessToken(false);
  if (!validToken) {
    // Nếu refresh_token đã bị máy chủ từ chối (bundle bị xoá về null) thì đăng xuất sạch
    if (!getSupabaseTokenBundle()) {
      await logoutAuthSession();
      return null;
    }
    // Mất mạng tạm thời: dùng tiếp phiên offline từ cache cục bộ
    return candidate;
  }

  const remoteAccount = await fetchOwnProfileFromSupabase(
    candidate.accountId,
    candidate.email,
    validToken
  );

  if (remoteAccount) {
    let latestBundle = getSupabaseTokenBundle();
    // Nếu quyền `role` vừa được nâng cấp trên Supabase Dashboard (VD từ 'user' lên 'admin'),
    // force refresh JWT ngay để claim `app_metadata.role` trong token khớp với DB!
    if (latestBundle && remoteAccount.role !== latestBundle.roleFromAppMeta) {
      await getValidSupabaseAccessToken(true);
      latestBundle = getSupabaseTokenBundle();
    }

    await upsertCachedAccount(remoteAccount);
    setActiveProfile(accountToPersonProfile(remoteAccount));

    const syncedSession: AuthSession = {
      ...candidate,
      email: remoteAccount.email || candidate.email,
      username: remoteAccount.email || candidate.email,
      displayName: remoteAccount.displayName,
      avatar: remoteAccount.avatar,
      role: remoteAccount.role,
      accessToken: latestBundle?.accessToken || validToken,
      refreshToken: latestBundle?.refreshToken || candidate.refreshToken,
      expiresAt: latestBundle?.expiresAt || candidate.expiresAt,
    };

    await persistSessionRecord(syncedSession);
    if (syncedSession.rememberMe) {
      saveRememberedAccount({
        accountId: syncedSession.accountId,
        email: syncedSession.email,
        username: syncedSession.email,
        displayName: syncedSession.displayName,
        avatar: syncedSession.avatar,
        role: syncedSession.role,
        lastLoginAt: syncedSession.loggedInAt,
      });
    }

    void syncUserDataFromSupabase(syncedSession.accountId);
    return syncedSession;
  }

  // Trường hợp mất mạng không đọc được `public.profiles` nhưng token vẫn còn hạn
  if (!cachedAccount) {
    const fallbackAcc: AuthAccount = {
      id: candidate.accountId,
      email: candidate.email,
      username: candidate.email,
      displayName: candidate.displayName,
      gender: '男',
      solarBirthDate: '',
      birthTimeIndex: UNKNOWN_BIRTH_TIME_INDEX,
      avatar: candidate.avatar || '🐉',
      role: candidate.role,
    };
    await upsertCachedAccount(fallbackAcc);
    setActiveProfile(accountToPersonProfile(fallbackAcc));
  }

  return candidate;
}

/** Lấy hồ sơ cá nhân hiện hành từ `ProfileStore` hoặc nạp từ `profiles_cache` */
export async function getCurrentPersonalProfile(): Promise<PersonProfile | null> {
  const active = getActiveProfile();
  if (active) return { ...active };

  const session = await getCurrentAuthSession();
  if (!session) return null;

  const loaded = getActiveProfile();
  if (loaded) return { ...loaded };

  const account = await readCachedAccountById(session.accountId);
  if (!account) return null;

  const profile = accountToPersonProfile(account);
  setActiveProfile(profile);
  return profile;
}

/** Đăng xuất khỏi Supabase Auth (`/auth/v1/logout`) và xoá toàn bộ phiên cục bộ */
export async function logoutAuthSession(): Promise<void> {
  const cur = getActiveAuthSessionSync();
  const token = cur?.accessToken || getSupabaseTokenBundle()?.accessToken;
  await supabaseSignOut(token);

  setCachedAuthSession(null);
  setActiveProfile(null);

  try {
    sessionStorage.removeItem(AUTH_SESSION_TEMP_KEY);
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      await database.execute('DELETE FROM auth_session WHERE id = 1');
    } catch {
      // ignore
    }
  }
}
