// ============================================================================
// db/auth_session_store.ts — Bộ đệm hồ sơ `profiles_cache` & lưu phiên `auth_session`
// (Helper nội bộ dùng chung cho các file auth_*; không export qua barrel db.ts)
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  isValidBirthTimeIndex,
  normalizeAccountRole,
  normalizeEmail,
  subscribeSupabaseTokenChanges,
} from '../../core/auth';
import type { AuthAccount, AuthSession } from '../../core/types';
import {
  AUTH_SESSION_STORAGE_KEY,
  AUTH_SESSION_TEMP_KEY,
  LOCAL_PROFILES_CACHE_KEY,
  mapProfileRowToAuthAccount,
  type ProfileCacheRow,
} from './auth_storage';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';

// ---------------------------------------------------------------------------
// Bộ đệm hồ sơ cục bộ (`profiles_cache` trên SQLite / localStorage fallback)
// ---------------------------------------------------------------------------

function readBrowserProfilesCache(): AuthAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBrowserProfilesCache(list: AuthAccount[]): void {
  try {
    localStorage.setItem(LOCAL_PROFILES_CACHE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/** Đọc hồ sơ đã cache theo `user_id` (SQLite trên Tauri, localStorage trên trình duyệt) */
export async function readCachedAccountById(userId: string): Promise<AuthAccount | null> {
  if (!userId) return null;

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      const rows = await database.select<ProfileCacheRow[]>(
        'SELECT * FROM profiles_cache WHERE user_id = ? LIMIT 1',
        [userId]
      );
      return rows.length > 0 ? mapProfileRowToAuthAccount(rows[0]) : null;
    } catch {
      return null;
    }
  }

  return readBrowserProfilesCache().find((p) => p.id === userId) || null;
}

/** Ghi / cập nhật hồ sơ vào bộ đệm cục bộ `profiles_cache` */
export async function upsertCachedAccount(account: AuthAccount): Promise<void> {
  const nowIso = new Date().toISOString();
  const email = normalizeEmail(account.email || account.username);
  const defaultName = email ? email.split('@')[0] : 'Người dùng';
  const displayName = (account.displayName || defaultName).trim() || defaultName;
  const gender = account.gender === '女' ? '女' : '男';
  const solarBirthDate = (account.solarBirthDate || '').trim();
  const birthTimeIndex = isValidBirthTimeIndex(account.birthTimeIndex)
    ? account.birthTimeIndex
    : UNKNOWN_BIRTH_TIME_INDEX;
  const avatar = account.avatar || '🐉';
  const role = normalizeAccountRole(account.role);
  const createdAt = account.createdAt || nowIso;
  const updatedAt = account.updatedAt || nowIso;

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      await database.execute(
        `INSERT INTO profiles_cache
         (user_id, email, display_name, gender, solar_birth_date, birth_time_index, avatar, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           email = excluded.email,
           display_name = excluded.display_name,
           gender = excluded.gender,
           solar_birth_date = excluded.solar_birth_date,
           birth_time_index = excluded.birth_time_index,
           avatar = excluded.avatar,
           role = excluded.role,
           updated_at = excluded.updated_at`,
        [
          account.id,
          email,
          displayName,
          gender,
          solarBirthDate,
          birthTimeIndex,
          avatar,
          role,
          createdAt,
          updatedAt,
        ]
      );
      return;
    } catch (err) {
      console.warn('[Auth] Save profiles_cache warning:', err);
    }
  }

  const list = readBrowserProfilesCache();
  const nextItem: AuthAccount = {
    id: account.id,
    email,
    username: email,
    displayName,
    gender,
    solarBirthDate,
    birthTimeIndex,
    avatar,
    role,
    createdAt,
    updatedAt,
  };
  const idx = list.findIndex((p) => p.id === account.id);
  if (idx >= 0) list[idx] = nextItem;
  else list.push(nextItem);
  writeBrowserProfilesCache(list);
}

/** Lưu phiên đăng nhập vào bộ nhớ, Web Storage & SQLite `auth_session` */
export async function persistSessionRecord(session: AuthSession): Promise<void> {
  setCachedAuthSession(session);

  try {
    sessionStorage.setItem(AUTH_SESSION_TEMP_KEY, JSON.stringify(session));
    if (session.rememberMe) {
      localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      if (session.rememberMe) {
        await database.execute(
          `INSERT INTO auth_session
           (id, user_id, email, display_name, avatar, role, access_token, refresh_token, expires_at, remember_me, logged_in_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(id) DO UPDATE SET
             user_id = excluded.user_id,
             email = excluded.email,
             display_name = excluded.display_name,
             avatar = excluded.avatar,
             role = excluded.role,
             access_token = excluded.access_token,
             refresh_token = excluded.refresh_token,
             expires_at = excluded.expires_at,
             remember_me = excluded.remember_me,
             logged_in_at = excluded.logged_in_at`,
          [
            session.accountId,
            session.email,
            session.displayName,
            session.avatar,
            session.role,
            session.accessToken || '',
            session.refreshToken || '',
            session.expiresAt || 0,
            session.loggedInAt,
          ]
        );
      } else {
        await database.execute('DELETE FROM auth_session WHERE id = 1');
      }
    } catch (err) {
      console.warn('[Auth] Save auth_session to SQLite warning:', err);
    }
  }
}

// Tự động cập nhật token mới vào SQLite / localStorage mỗi khi supabase_client refresh JWT ngầm
subscribeSupabaseTokenChanges((bundle) => {
  const cur = getActiveAuthSessionSync();
  if (!cur) return;
  if (!bundle) {
    return;
  }
  if (bundle.userId === cur.accountId) {
    const nextRole =
      bundle.roleFromAppMeta === 'admin' || cur.role === 'admin' ? bundle.roleFromAppMeta : cur.role;
    void persistSessionRecord({
      ...cur,
      role: nextRole,
      accessToken: bundle.accessToken,
      refreshToken: bundle.refreshToken,
      expiresAt: bundle.expiresAt,
    });
  }
});
