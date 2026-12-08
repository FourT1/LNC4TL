// ============================================================================
// db/auth_repo.ts — Xác thực Email Supabase, Đồng bộ `role` Admin/User & Hồ sơ
// ============================================================================

import {
  EMAIL_NOT_CONFIRMED_CODE,
  UNKNOWN_BIRTH_TIME_INDEX,
  accountToPersonProfile,
  fetchOwnProfileFromSupabase,
  getSupabaseTokenBundle,
  getValidSupabaseAccessToken,
  isEmailNotConfirmedError,
  isValidBirthTimeIndex,
  normalizeAccountRole,
  normalizeEmail,
  normalizeSolarBirthDate,
  setSupabaseTokenBundle,
  subscribeSupabaseTokenChanges,
  supabaseRequestPasswordRecovery,
  supabaseResendSignupOtp,
  supabaseSignInWithPassword,
  supabaseSignOut,
  supabaseSignUpWithEmail,
  supabaseUpdateUserPassword,
  supabaseVerifyEmailOtp,
  upsertOwnProfileToSupabase,
  validateEmail,
  validateOtpToken,
  validatePassword,
  validateSolarBirthDate,
  type SupabaseTokenBundle,
} from '../../core/auth';
import type {
  AuthAccount,
  AuthSession,
  EmailRegisterResult,
  PersonProfile,
  ProfileRequirementLevel,
  RecoveryOtpSession,
} from '../../core/types';

export { EMAIL_NOT_CONFIRMED_CODE, isEmailNotConfirmedError };
import { getActiveProfile, setActiveProfile } from '../profile_store';
import { syncAiDataWithSupabase } from './ai_cache_repo';
import {
  AUTH_SESSION_STORAGE_KEY,
  AUTH_SESSION_TEMP_KEY,
  LOCAL_PROFILES_CACHE_KEY,
  getRememberedAccounts,
  mapProfileRowToAuthAccount,
  removeRememberedAccount,
  saveRememberedAccount,
  type AuthSessionRow,
  type ProfileCacheRow,
} from './auth_storage';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';
import { syncEventsAndJournalsWithSupabase } from './events_journals_repo';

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

async function readCachedAccountById(userId: string): Promise<AuthAccount | null> {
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

async function upsertCachedAccount(account: AuthAccount): Promise<void> {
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
async function persistSessionRecord(session: AuthSession): Promise<void> {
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
async function hydrateAuthenticatedAccount(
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

/**
 * Đăng ký tài khoản cá nhân bằng Email & Mật khẩu qua Supabase Auth.
 * Hỗ trợ cả 2 chế độ:
 * - Tắt Confirm Email: trả `{ status: 'authenticated', session }` vào thẳng ứng dụng.
 * - Bật Confirm Email: trả `{ status: 'email_confirmation_required', email }` để người dùng xác thực hộp thư.
 */
export async function registerWithEmail(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<EmailRegisterResult> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const passwordErr = validatePassword(params.password);
  if (passwordErr) throw new Error(passwordErr);

  const rememberMe = params.rememberMe ?? true;
  const signUpRes = await supabaseSignUpWithEmail(email, params.password);

  if (signUpRes.kind === 'authenticated') {
    const session = await hydrateAuthenticatedAccount(signUpRes.tokens, rememberMe);
    return { status: 'authenticated', session };
  }

  return {
    status: 'email_confirmation_required',
    email: signUpRes.email,
  };
}

/**
 * Đăng nhập tài khoản cá nhân bằng Email & Mật khẩu qua Supabase Auth.
 * Tự động tải hồ sơ & vai trò (`admin` / `user`) mới nhất từ `public.profiles` và đồng bộ dữ liệu về máy.
 */
export async function loginWithEmail(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  if (!params.password) {
    throw new Error('Vui lòng nhập mật khẩu.');
  }

  const rememberMe = params.rememberMe ?? true;
  const tokens = await supabaseSignInWithPassword(email, params.password);
  return hydrateAuthenticatedAccount(tokens, rememberMe);
}

/**
 * Xác thực mã OTP 6 chữ số kích hoạt tài khoản đăng ký (`POST /auth/v1/verify` với `type: 'signup'`).
 * Sau khi xác thực thành công sẽ nạp/tạo `profiles`, lưu phiên đăng nhập và đồng bộ dữ liệu ngay.
 */
export async function verifySignupOtp(params: {
  email: string;
  token: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const cleanToken = (params.token || '').trim();
  const otpErr = validateOtpToken(cleanToken);
  if (otpErr) throw new Error(otpErr);

  const { tokens } = await supabaseVerifyEmailOtp({
    email,
    token: cleanToken,
    type: 'signup',
  });
  return hydrateAuthenticatedAccount(tokens, params.rememberMe ?? true);
}

/** Gửi lại mã OTP 6 chữ số xác thực tài khoản đăng ký (`POST /auth/v1/resend` với `type: 'signup'`). */
export async function resendSignupOtp(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  await supabaseResendSignupOtp(cleanEmail);
}

/**
 * Yêu cầu gửi mã OTP 6 chữ số đặt lại mật khẩu (`POST /auth/v1/recover`).
 * Chống dò email: nếu tài khoản không tồn tại vẫn hoàn tất êm, chỉ báo lỗi khi mất mạng hoặc cooldown 60s.
 */
export async function requestPasswordRecoveryOtp(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  await supabaseRequestPasswordRecovery(cleanEmail);
}

/**
 * Xác thực mã OTP 6 chữ số cho luồng Quên mật khẩu (`POST /auth/v1/verify` với `type: 'recovery'`).
 * Chỉ trả về `RecoveryOtpSession` tạm trong bộ nhớ (CHƯA lưu `auth_session` chính cho tới khi đặt mật khẩu mới).
 */
export async function verifyRecoveryOtp(params: {
  email: string;
  token: string;
}): Promise<RecoveryOtpSession> {
  const cleanEmail = normalizeEmail(params.email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  const cleanToken = (params.token || '').trim();
  const otpErr = validateOtpToken(cleanToken);
  if (otpErr) throw new Error(otpErr);

  const { tokens, expiresIn } = await supabaseVerifyEmailOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'recovery',
  });

  return {
    email: tokens.email || cleanEmail,
    userId: tokens.userId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn,
    roleFromAppMeta: tokens.roleFromAppMeta,
  };
}

/**
 * Hoàn tất đặt lại mật khẩu mới bằng `RecoveryOtpSession` (`PUT /auth/v1/user`),
 * sau đó kích hoạt & lưu phiên đăng nhập đầy đủ (`AuthSession`, `profiles_cache`, `ProfileStore`) để vào thẳng app.
 */
export async function completePasswordResetWithRecovery(params: {
  recovery: RecoveryOtpSession;
  newPassword: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const { recovery, newPassword } = params;
  if (!recovery || !recovery.accessToken || !recovery.userId) {
    throw new Error('Phiên đặt lại mật khẩu đã hết hạn. Vui lòng xác thực lại mã OTP 6 số.');
  }

  const passwordErr = validatePassword(newPassword);
  if (passwordErr) throw new Error(passwordErr);

  await supabaseUpdateUserPassword(recovery.accessToken, newPassword);

  const nowSec = Math.floor(Date.now() / 1000);
  const bundle: SupabaseTokenBundle = {
    userId: recovery.userId,
    email: normalizeEmail(recovery.email),
    accessToken: recovery.accessToken,
    refreshToken: recovery.refreshToken,
    expiresAt: nowSec + (Number(recovery.expiresIn) || 3600),
    roleFromAppMeta: normalizeAccountRole(recovery.roleFromAppMeta),
  };

  return hydrateAuthenticatedAccount(bundle, params.rememberMe ?? true);
}

/** Bí danh tương thích tạm cho các lời gọi đăng ký cũ */
export async function registerPersonalAccount(params: {
  email?: string;
  username?: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const res = await registerWithEmail({
    email: params.email || params.username || '',
    password: params.password,
    rememberMe: params.rememberMe,
  });
  if (res.status === 'authenticated') {
    return res.session;
  }
  throw new Error(
    `Đã gửi email xác thực tới ${res.email}. Vui lòng mở hộp thư bấm liên kết kích hoạt rồi đăng nhập.`
  );
}

/** Bí danh tương thích tạm cho các lời gọi đăng nhập cũ */
export async function loginWithPassword(params: {
  email?: string;
  username?: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  return loginWithEmail({
    email: params.email || params.username || '',
    password: params.password,
    rememberMe: params.rememberMe,
  });
}

export async function loginWithCredentials(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthSession> {
  return loginWithEmail({ email, password, rememberMe });
}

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
