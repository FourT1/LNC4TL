// ============================================================================
// db/auth_repo.ts — Xác thực Cá nhân 1–1, Phiên đăng nhập & Cập nhật Hồ sơ Sinh
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  accountToPersonProfile,
  fetchAccountFromSupabase,
  hashPassword,
  isValidBirthTimeIndex,
  normalizeSolarBirthDate,
  normalizeUsername,
  syncAccountToSupabase,
  validatePassword,
  validateSolarBirthDate,
  validateUsername,
  verifyPassword,
} from '../../core/auth';
import type {
  AuthAccount,
  AuthSession,
  PersonProfile,
  ProfileRequirementLevel,
} from '../../core/types';
import { getActiveProfile, setActiveProfile } from '../profile_store';
import {
  AUTH_SESSION_STORAGE_KEY,
  AUTH_SESSION_TEMP_KEY,
  LOCAL_ACCOUNTS_FALLBACK_KEY,
  getRememberedAccounts,
  mapRowToAuthAccount,
  removeRememberedAccount,
  saveRememberedAccount,
  type AccountRow,
  type AuthSessionRow,
} from './auth_storage';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';

type StoredAccount = AuthAccount & { passwordHash: string };

function readBrowserAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBrowserAccounts(list: StoredAccount[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

async function findLocalAccountByUsername(username: string): Promise<StoredAccount | null> {
  const norm = normalizeUsername(username);
  if (!norm) return null;

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AccountRow[]>(
      'SELECT * FROM accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    return rows.length > 0 ? mapRowToAuthAccount(rows[0]) : null;
  }

  const found = readBrowserAccounts().find((a) => normalizeUsername(a.username) === norm);
  return found || null;
}

async function findLocalAccountById(accountId: string): Promise<StoredAccount | null> {
  if (!accountId) return null;

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AccountRow[]>(
      'SELECT * FROM accounts WHERE id = ? LIMIT 1',
      [accountId]
    );
    return rows.length > 0 ? mapRowToAuthAccount(rows[0]) : null;
  }

  const found = readBrowserAccounts().find((a) => a.id === accountId);
  return found || null;
}

async function upsertLocalAccount(account: StoredAccount): Promise<void> {
  const nowIso = new Date().toISOString();
  const createdAt = account.createdAt || nowIso;
  const updatedAt = account.updatedAt || nowIso;
  const birthTimeIndex = isValidBirthTimeIndex(account.birthTimeIndex)
    ? account.birthTimeIndex
    : UNKNOWN_BIRTH_TIME_INDEX;
  const gender = account.gender === '女' ? '女' : '男';
  const avatar = account.avatar || '🐉';
  const displayName = (account.displayName || account.username).trim();
  const solarBirthDate = (account.solarBirthDate || '').trim();

  if (isTauriRuntime()) {
    const database = await getDb();
    await database.execute(
      `INSERT INTO accounts
       (id, username_norm, username, password_hash, display_name, gender, solar_birth_date, birth_time_index, avatar, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(username_norm) DO UPDATE SET
         username = excluded.username,
         password_hash = excluded.password_hash,
         display_name = excluded.display_name,
         gender = excluded.gender,
         solar_birth_date = excluded.solar_birth_date,
         birth_time_index = excluded.birth_time_index,
         avatar = excluded.avatar,
         updated_at = excluded.updated_at`,
      [
        account.id,
        normalizeUsername(account.username),
        account.username,
        account.passwordHash,
        displayName,
        gender,
        solarBirthDate,
        birthTimeIndex,
        avatar,
        createdAt,
        updatedAt,
      ]
    );
    return;
  }

  const list = readBrowserAccounts();
  const norm = normalizeUsername(account.username);
  const nextItem: StoredAccount = {
    id: account.id,
    username: account.username,
    passwordHash: account.passwordHash,
    displayName,
    gender,
    solarBirthDate,
    birthTimeIndex,
    avatar,
    createdAt,
    updatedAt,
  };
  const idx = list.findIndex(
    (a) => a.id === account.id || normalizeUsername(a.username) === norm
  );
  if (idx >= 0) {
    list[idx] = nextItem;
  } else {
    list.push(nextItem);
  }
  writeBrowserAccounts(list);
}

async function persistAndActivateSession(
  session: AuthSession,
  profile: PersonProfile
): Promise<AuthSession> {
  setCachedAuthSession(session);
  setActiveProfile(profile);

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
           (id, account_id, username, display_name, avatar, remember_me, logged_in_at)
           VALUES (1, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(id) DO UPDATE SET
             account_id = excluded.account_id,
             username = excluded.username,
             display_name = excluded.display_name,
             avatar = excluded.avatar,
             remember_me = excluded.remember_me,
             logged_in_at = excluded.logged_in_at`,
          [
            session.accountId,
            session.username,
            session.displayName,
            session.avatar,
            session.loggedInAt,
          ]
        );
      } else {
        await database.execute('DELETE FROM auth_session WHERE id = 1');
      }
    } catch (err) {
      console.warn('[Auth] Save session to SQLite warning:', err);
    }
  }

  return session;
}

/**
 * Đăng ký tài khoản cá nhân tối giản chỉ với `username` và `password`.
 * Ngày giờ sinh chưa bắt buộc lúc đăng ký (`solarBirthDate = ''`, `birthTimeIndex = -1`) và tạo phiên ngay.
 */
export async function registerPersonalAccount(params: {
  username: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const username = (params.username || '').trim();
  const usernameErr = validateUsername(username);
  if (usernameErr) throw new Error(usernameErr);

  const passwordErr = validatePassword(params.password);
  if (passwordErr) throw new Error(passwordErr);

  const existing = await findLocalAccountByUsername(username);
  if (existing) {
    throw new Error(`Tên đăng nhập "${username}" đã được sử dụng.`);
  }

  const nowIso = new Date().toISOString();
  const passwordHash = await hashPassword(params.password, username);
  const account: StoredAccount = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username,
    passwordHash,
    displayName: username,
    gender: '男',
    solarBirthDate: '',
    birthTimeIndex: UNKNOWN_BIRTH_TIME_INDEX,
    avatar: '🐉',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await upsertLocalAccount(account);

  const rememberMe = params.rememberMe ?? true;
  const session: AuthSession = {
    accountId: account.id,
    username: account.username,
    displayName: account.displayName,
    avatar: account.avatar,
    rememberMe,
    loggedInAt: nowIso,
  };

  if (rememberMe) {
    saveRememberedAccount({
      accountId: account.id,
      username: account.username,
      displayName: account.displayName,
      avatar: account.avatar,
      lastLoginAt: nowIso,
    });
  } else {
    removeRememberedAccount(account.username);
  }

  const profile = accountToPersonProfile(account);
  await persistAndActivateSession(session, profile);
  void syncAccountToSupabase(account);

  return session;
}

/**
 * Đăng nhập tài khoản cá nhân bằng Tên đăng nhập & Mật khẩu (ưu tiên SQLite cục bộ, fallback Supabase Cloud).
 */
export async function loginWithPassword(params: {
  username: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const usernameTrimmed = (params.username || '').trim();
  const norm = normalizeUsername(usernameTrimmed);
  const rememberMe = params.rememberMe ?? true;

  if (!norm || !params.password) {
    throw new Error('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
  }

  let account = await findLocalAccountByUsername(usernameTrimmed);
  let verifiedFromRemote = false;

  if (!account) {
    const remote = await fetchAccountFromSupabase(usernameTrimmed);
    if (remote) {
      const checkRemote = await verifyPassword(
        params.password,
        remote.username,
        remote.passwordHash
      );
      if (!checkRemote.valid) {
        throw new Error('Mật khẩu không chính xác.');
      }
      const upgradedHash = checkRemote.needsRehash
        ? await hashPassword(params.password, remote.username)
        : remote.passwordHash;
      account = {
        ...remote,
        passwordHash: upgradedHash,
        updatedAt: new Date().toISOString(),
      };
      await upsertLocalAccount(account);
      verifiedFromRemote = true;
    }
  }

  if (!account) {
    throw new Error(
      'Tài khoản không tồn tại. Vui lòng kiểm tra lại tên đăng nhập hoặc tạo tài khoản mới.'
    );
  }

  if (!verifiedFromRemote) {
    const checkLocal = await verifyPassword(
      params.password,
      account.username,
      account.passwordHash
    );
    if (!checkLocal.valid) {
      throw new Error('Mật khẩu không chính xác.');
    }
    if (checkLocal.needsRehash) {
      account = {
        ...account,
        passwordHash: await hashPassword(params.password, account.username),
        updatedAt: new Date().toISOString(),
      };
      await upsertLocalAccount(account);
    }
  }

  const nowIso = new Date().toISOString();
  const session: AuthSession = {
    accountId: account.id,
    username: account.username,
    displayName: account.displayName,
    avatar: account.avatar,
    rememberMe,
    loggedInAt: nowIso,
  };

  if (rememberMe) {
    saveRememberedAccount({
      accountId: account.id,
      username: account.username,
      displayName: account.displayName,
      avatar: account.avatar,
      lastLoginAt: nowIso,
    });
  } else {
    removeRememberedAccount(account.username);
  }

  const profile = accountToPersonProfile(account);
  await persistAndActivateSession(session, profile);
  void syncAccountToSupabase(account);

  return session;
}

/** Bí danh đăng nhập theo 3 tham số rời để tiện tương thích ngược */
export async function loginWithCredentials(
  username: string,
  password: string,
  rememberMe = true
): Promise<AuthSession> {
  return loginWithPassword({ username, password, rememberMe });
}

/**
 * Khôi phục phiên đăng nhập hiện tại khi mở phần mềm & nạp `PersonProfile` vào `ProfileStore`.
 * Nếu chưa đăng nhập thì trả về `null` và đặt `setActiveProfile(null)`.
 */
export async function getCurrentAuthSession(): Promise<AuthSession | null> {
  const cached = getActiveAuthSessionSync();
  if (cached) {
    const active = getActiveProfile();
    if (!active || active.id !== cached.accountId) {
      const acc = await findLocalAccountById(cached.accountId);
      if (!acc) {
        await logoutAuthSession();
        return null;
      }
      setActiveProfile(accountToPersonProfile(acc));
    }
    return cached;
  }

  let candidate: AuthSession | null = null;

  try {
    const tempRaw = sessionStorage.getItem(AUTH_SESSION_TEMP_KEY);
    if (tempRaw) {
      const parsed = JSON.parse(tempRaw) as Partial<AuthSession>;
      if (parsed && typeof parsed.accountId === 'string' && parsed.accountId) {
        candidate = {
          accountId: parsed.accountId,
          username: String(parsed.username || ''),
          displayName: String(parsed.displayName || parsed.username || ''),
          avatar: String(parsed.avatar || '🐉'),
          rememberMe: Boolean(parsed.rememberMe),
          loggedInAt: String(parsed.loggedInAt || new Date().toISOString()),
        };
      }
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
        candidate = {
          accountId: r.account_id,
          username: r.username,
          displayName: r.display_name,
          avatar: r.avatar || '🐉',
          rememberMe: true,
          loggedInAt: r.logged_in_at,
        };
      }
    } catch (err) {
      console.warn('[Auth] Read SQLite session warning:', err);
    }
  }

  if (!candidate) {
    try {
      const localRaw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as Partial<AuthSession>;
        if (parsed && typeof parsed.accountId === 'string' && parsed.accountId && parsed.rememberMe) {
          candidate = {
            accountId: parsed.accountId,
            username: String(parsed.username || ''),
            displayName: String(parsed.displayName || parsed.username || ''),
            avatar: String(parsed.avatar || '🐉'),
            rememberMe: true,
            loggedInAt: String(parsed.loggedInAt || new Date().toISOString()),
          };
        }
      }
    } catch {
      // ignore
    }
  }

  if (!candidate) {
    setCachedAuthSession(null);
    setActiveProfile(null);
    return null;
  }

  const account = await findLocalAccountById(candidate.accountId);
  if (!account) {
    await logoutAuthSession();
    return null;
  }

  const hydratedSession: AuthSession = {
    ...candidate,
    username: account.username,
    displayName: account.displayName,
    avatar: account.avatar,
  };
  setCachedAuthSession(hydratedSession);
  setActiveProfile(accountToPersonProfile(account));
  return hydratedSession;
}

/** Lấy hồ sơ cá nhân hiện hành từ `ProfileStore` hoặc nạp từ bảng `accounts` */
export async function getCurrentPersonalProfile(): Promise<PersonProfile | null> {
  const active = getActiveProfile();
  if (active) return { ...active };

  const session = await getCurrentAuthSession();
  if (!session) return null;

  const loaded = getActiveProfile();
  if (loaded) return { ...loaded };

  const account = await findLocalAccountById(session.accountId);
  if (!account) return null;

  const profile = accountToPersonProfile(account);
  setActiveProfile(profile);
  return profile;
}

/**
 * Cập nhật thông tin hồ sơ sinh cá nhân (`accounts` + `auth_session` + `RememberedAccount` + `ProfileStore` + Supabase).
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
  if (!targetAccountId) {
    throw new Error('Bạn cần đăng nhập để cập nhật hồ sơ cá nhân.');
  }

  const existing = await findLocalAccountById(targetAccountId);
  if (!existing) {
    throw new Error('Không tìm thấy tài khoản cá nhân để cập nhật.');
  }

  const displayName = (params.name || '').trim() || existing.displayName || existing.username;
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

  const updatedAccount: StoredAccount = {
    ...existing,
    displayName,
    gender: finalGender,
    solarBirthDate: normalizedBirthDate,
    birthTimeIndex: finalBirthTimeIndex,
    avatar: finalAvatar,
    updatedAt: nowIso,
  };

  await upsertLocalAccount(updatedAccount);

  const profile = accountToPersonProfile(updatedAccount);
  const nextSession: AuthSession = {
    accountId: updatedAccount.id,
    username: updatedAccount.username,
    displayName: updatedAccount.displayName,
    avatar: updatedAccount.avatar,
    rememberMe: currentSession?.rememberMe ?? true,
    loggedInAt: currentSession?.loggedInAt || nowIso,
  };

  if (currentSession && currentSession.accountId === updatedAccount.id) {
    await persistAndActivateSession(nextSession, profile);
  } else {
    setActiveProfile(profile);
  }

  const remembered = getRememberedAccounts();
  const isRemembered =
    nextSession.rememberMe ||
    remembered.some(
      (item) =>
        item.accountId === updatedAccount.id ||
        normalizeUsername(item.username) === normalizeUsername(updatedAccount.username)
    );
  if (isRemembered) {
    saveRememberedAccount({
      accountId: updatedAccount.id,
      username: updatedAccount.username,
      displayName: updatedAccount.displayName,
      avatar: updatedAccount.avatar,
      lastLoginAt: nextSession.loggedInAt,
    });
  }

  void syncAccountToSupabase(updatedAccount);

  return { profile, session: nextSession };
}

/** Đổi mật khẩu của tài khoản cá nhân đang đăng nhập */
export async function changeAccountPassword(
  accountId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  const passwordErr = validatePassword(newPassword);
  if (passwordErr) throw new Error(passwordErr);

  const account = await findLocalAccountById(accountId);
  if (!account) {
    throw new Error('Không tìm thấy tài khoản.');
  }

  const checkOld = await verifyPassword(oldPassword, account.username, account.passwordHash);
  if (!checkOld.valid) {
    throw new Error('Mật khẩu hiện tại không đúng.');
  }

  const newHash = await hashPassword(newPassword, account.username);
  const updatedAccount: StoredAccount = {
    ...account,
    passwordHash: newHash,
    updatedAt: new Date().toISOString(),
  };

  await upsertLocalAccount(updatedAccount);
  void syncAccountToSupabase(updatedAccount);
}

/** Bí danh giữ tương thích cho `AccountPasswordSection.tsx` */
export const changeCurrentAccountPassword = changeAccountPassword;

/** Đăng xuất khỏi phiên hiện tại và xóa hồ sơ trong `ProfileStore` */
export async function logoutAuthSession(): Promise<void> {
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
