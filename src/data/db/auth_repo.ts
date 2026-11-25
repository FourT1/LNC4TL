// ============================================================================
// db/auth_repo.ts — Xác thực, Phiên đăng nhập & Đăng ký / Gia nhập Gia đình
// ============================================================================

import type {
  AuthAccount,
  AuthSession,
  FamilyMember,
  FamilyMemberRole,
  FamilySpace,
  PersonId,
} from '../../core/types';
import {
  DEFAULT_FAMILY_ID,
  DEFAULT_FAMILY_INVITE_CODE,
  DEFAULT_FAMILY_NAME,
  MAX_FAMILY_MEMBERS,
  SEEDED_ACCOUNTS,
  fetchAccountFromSupabase,
  fetchFamilyByInviteCodeFromSupabase,
  generateInviteCode,
  hashPassword,
  normalizeSolarBirthDate,
  normalizeUsername,
  resolveMemberPersonSlot,
  syncAuthBundleToSupabase,
  validateSolarBirthDate,
  validateUsername,
  verifyPassword,
} from '../../core/auth';
import {
  DEFAULT_PROFILES,
  getDefaultFamilyMembers,
  setActiveFamilyMembers,
} from '../profile_store';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';
import {
  AUTH_SESSION_STORAGE_KEY,
  AUTH_SESSION_TEMP_KEY,
  LOCAL_ACCOUNTS_FALLBACK_KEY,
  LOCAL_FAMILIES_FALLBACK_KEY,
  LOCAL_MEMBERS_FALLBACK_KEY,
  removeRememberedAccount,
  saveRememberedAccount,
  type AuthAccountRow,
  type AuthSessionRow,
  type FamilyRow,
} from './auth_storage';
import { DEFAULT_GOOGLE_DRIVE_URL } from './gas_template';
import {
  getFamilyById,
  getFamilyMembersByFamilyId,
  persistFamilyAndAccountLocally,
} from './family_repo';

/**
 * Khởi tạo sẵn (seed) Không gian Gia đình mặc định (T & L) và 2 tài khoản bằng mã băm PBKDF2-SHA256.
 */
export async function seedDefaultFamilyAndAccounts(): Promise<void> {
  const nowIso = new Date().toISOString();
  const defaultMembers = getDefaultFamilyMembers(DEFAULT_FAMILY_ID);

  if (!isTauriRuntime()) {
    try {
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      if (!fams.some((f) => f.id === DEFAULT_FAMILY_ID)) {
        fams.push({
          id: DEFAULT_FAMILY_ID,
          name: DEFAULT_FAMILY_NAME,
          inviteCode: DEFAULT_FAMILY_INVITE_CODE,
          syncUrl: DEFAULT_GOOGLE_DRIVE_URL,
          createdAt: nowIso,
        });
        localStorage.setItem(LOCAL_FAMILIES_FALLBACK_KEY, JSON.stringify(fams));
      }

      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = memsRaw ? JSON.parse(memsRaw) : [];
      for (const dm of defaultMembers) {
        if (!mems.some((m) => m.familyId === DEFAULT_FAMILY_ID && m.id === dm.id)) {
          mems.push({ ...dm, createdAt: nowIso });
        }
      }
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));

      const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const accs: Array<AuthAccount & { usernameNorm: string; passwordHash: string }> = accsRaw
        ? JSON.parse(accsRaw)
        : [];
      for (const spec of SEEDED_ACCOUNTS) {
        const norm = normalizeUsername(spec.username);
        if (!accs.some((a) => a.usernameNorm === norm)) {
          accs.push({
            id: spec.id,
            usernameNorm: norm,
            username: spec.username,
            passwordHash: spec.defaultPasswordHash,
            displayName: spec.displayName,
            familyId: spec.familyId,
            memberId: spec.memberId,
            createdAt: nowIso,
          });
        }
      }
      localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
    } catch (err) {
      console.warn('[Auth] Browser seed warning:', err);
    }
    return;
  }

  const database = await getDb();

  await database.execute(
    `INSERT OR IGNORE INTO families (id, name, invite_code, sync_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`,
    [DEFAULT_FAMILY_ID, DEFAULT_FAMILY_NAME, DEFAULT_FAMILY_INVITE_CODE, DEFAULT_GOOGLE_DRIVE_URL]
  );

  for (const dm of defaultMembers) {
    await database.execute(
      `INSERT OR IGNORE INTO family_members
       (id, family_id, slot_key, name, gender, solar_birth_date, birth_time_index, avatar, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        dm.id,
        DEFAULT_FAMILY_ID,
        dm.slotKey,
        dm.name,
        dm.gender,
        dm.solarBirthDate,
        dm.birthTimeIndex,
        dm.avatar,
        dm.role,
      ]
    );
  }

  for (const spec of SEEDED_ACCOUNTS) {
    const norm = normalizeUsername(spec.username);
    await database.execute(
      `INSERT OR IGNORE INTO auth_accounts
       (id, username_norm, username, password_hash, display_name, family_id, member_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        spec.id,
        norm,
        spec.username,
        spec.defaultPasswordHash,
        spec.displayName,
        spec.familyId,
        spec.memberId,
      ]
    );
  }
}

/** Lưu phiên đăng nhập và nạp danh sách thành viên gia đình vào ProfileStore */
async function activateAuthSession(session: AuthSession): Promise<AuthSession> {
  setCachedAuthSession(session);
  const members = await getFamilyMembersByFamilyId(session.familyId);
  setActiveFamilyMembers(members);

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
           (id, account_id, username, display_name, family_id, family_name, invite_code, member_id, mapped_person_id, remember_me, logged_in_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(id) DO UPDATE SET
             account_id = excluded.account_id,
             username = excluded.username,
             display_name = excluded.display_name,
             family_id = excluded.family_id,
             family_name = excluded.family_name,
             invite_code = excluded.invite_code,
             member_id = excluded.member_id,
             mapped_person_id = excluded.mapped_person_id,
             remember_me = excluded.remember_me,
             logged_in_at = excluded.logged_in_at`,
          [
            session.accountId,
            session.username,
            session.displayName,
            session.familyId,
            session.familyName,
            session.inviteCode,
            session.memberId,
            session.mappedPersonId,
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
 * Đọc phiên đăng nhập hiện tại khi mở phần mềm.
 * Tự động nạp lại danh sách thành viên gia đình vào ProfileStore nếu đã đăng nhập.
 */
export async function getCurrentAuthSession(): Promise<AuthSession | null> {
  const cached = getActiveAuthSessionSync();
  if (cached) return cached;

  try {
    const tempRaw = sessionStorage.getItem(AUTH_SESSION_TEMP_KEY);
    if (tempRaw) {
      const parsed = JSON.parse(tempRaw) as AuthSession;
      if (parsed && parsed.accountId) {
        setCachedAuthSession(parsed);
        const members = await getFamilyMembersByFamilyId(parsed.familyId);
        setActiveFamilyMembers(members);
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      const rows = await database.select<AuthSessionRow[]>(
        'SELECT * FROM auth_session WHERE id = 1 LIMIT 1'
      );
      if (rows.length > 0 && rows[0].remember_me === 1) {
        const r = rows[0];
        const session: AuthSession = {
          accountId: r.account_id,
          username: r.username,
          displayName: r.display_name,
          familyId: r.family_id,
          familyName: r.family_name,
          inviteCode: r.invite_code,
          memberId: r.member_id,
          mappedPersonId: (r.mapped_person_id === 'L' ? 'L' : 'T') as PersonId,
          rememberMe: true,
          loggedInAt: r.logged_in_at,
        };
        setCachedAuthSession(session);
        const members = await getFamilyMembersByFamilyId(session.familyId);
        setActiveFamilyMembers(members);
        return session;
      }
    } catch (err) {
      console.warn('[Auth] Read SQLite session warning:', err);
    }
  }

  try {
    const localRaw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as AuthSession;
      if (parsed && parsed.accountId && parsed.rememberMe) {
        setCachedAuthSession(parsed);
        const members = await getFamilyMembersByFamilyId(parsed.familyId);
        setActiveFamilyMembers(members);
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/** Đăng xuất khỏi phiên hiện tại */
export async function logoutAuthSession(): Promise<void> {
  setCachedAuthSession(null);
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
  setActiveFamilyMembers(getDefaultFamilyMembers(DEFAULT_FAMILY_ID));
}

/** Đăng nhập bằng Tên đăng nhập & Mật khẩu (hỗ trợ cả Local SQLite và Supabase Cloud). */
export async function loginWithCredentials(
  usernameInput: string,
  passwordInput: string,
  rememberMe: boolean
): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const usernameTrimmed = (usernameInput || '').trim();
  const norm = normalizeUsername(usernameTrimmed);
  if (!norm || !passwordInput) {
    throw new Error('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
  }

  let accountRow: AuthAccountRow | null = null;

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AuthAccountRow[]>(
      'SELECT * FROM auth_accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    if (rows.length > 0) {
      accountRow = rows[0];
    }
  } else {
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      const found = list.find((a) => a.usernameNorm === norm);
      if (found) {
        accountRow = {
          id: found.id,
          username_norm: found.usernameNorm,
          username: found.username,
          password_hash: found.passwordHash,
          display_name: found.displayName,
          family_id: found.familyId,
          member_id: found.memberId,
          created_at: found.createdAt,
        };
      }
    } catch {
      // ignore
    }
  }

  if (!accountRow) {
    const remote = await fetchAccountFromSupabase(usernameTrimmed);
    if (remote) {
      const checkRemote = await verifyPassword(
        passwordInput,
        remote.account.username,
        remote.account.passwordHash
      );
      if (!checkRemote.valid) {
        throw new Error('Mật khẩu không chính xác.');
      }
      const upgradedHash = checkRemote.needsRehash
        ? await hashPassword(passwordInput, remote.account.username)
        : remote.account.passwordHash;
      await persistFamilyAndAccountLocally(remote.family, remote.members, {
        ...remote.account,
        passwordHash: upgradedHash,
      });
      accountRow = {
        id: remote.account.id,
        username_norm: normalizeUsername(remote.account.username),
        username: remote.account.username,
        password_hash: upgradedHash,
        display_name: remote.account.displayName,
        family_id: remote.account.familyId,
        member_id: remote.account.memberId,
        created_at: remote.account.createdAt,
      };
    }
  }

  if (!accountRow) {
    throw new Error('Tài khoản không tồn tại. Hãy kiểm tra lại tên đăng nhập (VD: Four hoặc Nyra).');
  }

  const checkLocal = await verifyPassword(
    passwordInput,
    accountRow.username,
    accountRow.password_hash
  );
  if (!checkLocal.valid) {
    throw new Error('Mật khẩu không chính xác.');
  }

  if (checkLocal.needsRehash) {
    const upgradedHash = await hashPassword(passwordInput, accountRow.username);
    accountRow.password_hash = upgradedHash;
    if (isTauriRuntime()) {
      const database = await getDb();
      await database
        .execute('UPDATE auth_accounts SET password_hash = ? WHERE id = ?', [
          upgradedHash,
          accountRow.id,
        ])
        .catch(() => {});
    } else {
      try {
        const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
        const accs: Array<AuthAccount & { usernameNorm: string; passwordHash: string }> = accsRaw
          ? JSON.parse(accsRaw)
          : [];
        const idx = accs.findIndex((a) => a.id === accountRow!.id);
        if (idx >= 0) {
          accs[idx].passwordHash = upgradedHash;
          localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
        }
      } catch {
        // ignore
      }
    }
  }

  const family = await getFamilyById(accountRow.family_id);
  const members = await getFamilyMembersByFamilyId(accountRow.family_id);
  const member =
    members.find((m) => m.id === accountRow!.member_id) ||
    members[0] || {
      ...DEFAULT_PROFILES.T,
      familyId: family.id,
      slotKey: 'T',
      role: 'owner' as FamilyMemberRole,
    };

  const mappedPersonId = resolveMemberPersonSlot(member.id, member.role, member.slotKey);

  const session: AuthSession = {
    accountId: accountRow.id,
    username: accountRow.username,
    displayName: member.name || accountRow.display_name,
    familyId: family.id,
    familyName: family.name,
    inviteCode: family.inviteCode,
    memberId: member.id,
    mappedPersonId,
    rememberMe,
    loggedInAt: new Date().toISOString(),
  };

  if (rememberMe) {
    saveRememberedAccount({
      username: accountRow.username,
      displayName: member.name || accountRow.display_name,
      avatar: member.avatar || '🐉',
      familyName: family.name,
      memberId: member.id,
      lastUsedAt: session.loggedInAt,
    });
  } else {
    removeRememberedAccount(accountRow.username);
  }

  void syncAuthBundleToSupabase({
    family,
    members,
    account: {
      id: accountRow.id,
      username: accountRow.username,
      displayName: accountRow.display_name,
      familyId: accountRow.family_id,
      memberId: accountRow.member_id,
      createdAt: accountRow.created_at,
      passwordHash: accountRow.password_hash,
    },
  });

  return activateAuthSession(session);
}

/** Kiểm tra trùng tên đăng nhập trên cả SQLite và localStorage */
async function ensureUsernameAvailable(username: string): Promise<void> {
  const norm = normalizeUsername(username);
  if (isTauriRuntime()) {
    const database = await getDb();
    const existing = await database.select<{ id: string }[]>(
      'SELECT id FROM auth_accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    if (existing.length > 0) {
      throw new Error(`Tên đăng nhập "${username}" đã được sử dụng.`);
    }
    return;
  }

  try {
    const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
    const accs: Array<{ usernameNorm?: string; username?: string }> = accsRaw
      ? JSON.parse(accsRaw)
      : [];
    if (accs.some((a) => normalizeUsername(a.usernameNorm || a.username || '') === norm)) {
      throw new Error(`Tên đăng nhập "${username}" đã được sử dụng.`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('đã được sử dụng')) throw err;
  }
}

/** Tạo Không gian Cặp đôi / Gia đình mới (hoặc tài khoản cá nhân) kèm tài khoản đăng nhập. */
export async function registerNewFamilyAndAccount(params: {
  familyName?: string;
  username: string;
  password: string;
  memberName: string;
  gender: '男' | '女';
  solarBirthDate?: string;
  birthTimeIndex: number;
  avatar: string;
  partnerName?: string;
  partnerGender?: '男' | '女';
  partnerBirthDate?: string;
  partnerBirthTimeIndex?: number;
  partnerAvatar?: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const username = params.username.trim();
  const usernameErr = validateUsername(username);
  if (usernameErr) throw new Error(usernameErr);
  if (!params.password || params.password.length < 6) {
    throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }

  const rawBirth = (params.solarBirthDate || '').trim();
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 05/01/2000).');
  }
  const finalBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  await ensureUsernameAvailable(username);

  const hasPartnerInput = params.partnerName !== undefined;
  const displayMemberName = params.memberName.trim() || username;
  const nowIso = new Date().toISOString();
  const familyId = `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inviteCode = generateInviteCode();
  const family: FamilySpace = {
    id: familyId,
    name:
      (params.familyName || '').trim() ||
      (hasPartnerInput ? `Gia đình ${displayMemberName}` : `Không gian của ${displayMemberName}`),
    inviteCode,
    syncUrl: '',
    createdAt: nowIso,
  };

  const memberT: FamilyMember = {
    id: 'T',
    familyId,
    slotKey: 'T',
    name: displayMemberName,
    gender: params.gender,
    solarBirthDate: finalBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🐉',
    role: 'owner',
    createdAt: nowIso,
  };

  const initialMembers: FamilyMember[] = [memberT];
  if (hasPartnerInput) {
    if (!params.partnerName || !params.partnerName.trim()) {
      throw new Error(
        'Vui lòng nhập tên Người yêu / Vợ / Chồng (hoặc bỏ tích nếu chưa nhập thông tin bạn đời).'
      );
    }
    const rawPartnerBirth = (params.partnerBirthDate || '').trim();
    if (rawPartnerBirth && !validateSolarBirthDate(rawPartnerBirth)) {
      throw new Error(
        'Ngày sinh của Người yêu / Vợ / Chồng không hợp lệ (định dạng chuẩn: dd/mm/yyyy).'
      );
    }
    initialMembers.push({
      id: 'L',
      familyId,
      slotKey: 'L',
      name: params.partnerName.trim(),
      gender: params.partnerGender || (params.gender === '男' ? '女' : '男'),
      solarBirthDate: rawPartnerBirth ? normalizeSolarBirthDate(rawPartnerBirth) : '',
      birthTimeIndex:
        typeof params.partnerBirthTimeIndex === 'number' ? params.partnerBirthTimeIndex : 6,
      avatar: params.partnerAvatar || '🦋',
      role: 'partner',
      createdAt: nowIso,
    });
  }

  const passwordHash = await hashPassword(params.password, username);
  const account: AuthAccount & { passwordHash: string } = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    passwordHash,
    displayName: memberT.name,
    familyId,
    memberId: 'T',
    createdAt: nowIso,
  };

  await persistFamilyAndAccountLocally(family, initialMembers, account);
  void syncAuthBundleToSupabase({ family, members: initialMembers, account });

  return loginWithCredentials(username, params.password, params.rememberMe);
}

/** Tham gia vào một Gia đình đã có bằng Mã Mời (Invite Code), kiểm tra giới hạn tối đa 5 thành viên. */
export async function joinFamilyWithInviteCode(params: {
  inviteCode: string;
  username: string;
  password: string;
  memberName: string;
  gender: '男' | '女';
  solarBirthDate?: string;
  birthTimeIndex: number;
  avatar: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const code = params.inviteCode.trim().toUpperCase();
  const username = params.username.trim();
  if (!code) throw new Error('Vui lòng nhập Mã Gia Đình (VD: TL2000).');
  const usernameErr = validateUsername(username);
  if (usernameErr) throw new Error(usernameErr);
  if (!params.password || params.password.length < 6) {
    throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }

  const rawBirth = (params.solarBirthDate || '').trim();
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  const finalBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  await ensureUsernameAvailable(username);

  let targetFamily: FamilySpace | null = null;
  let existingMembers: FamilyMember[] = [];

  if (isTauriRuntime()) {
    const database = await getDb();
    const famRows = await database.select<FamilyRow[]>(
      'SELECT * FROM families WHERE UPPER(invite_code) = ? LIMIT 1',
      [code]
    );
    if (famRows.length > 0) {
      targetFamily = {
        id: famRows[0].id,
        name: famRows[0].name,
        inviteCode: famRows[0].invite_code,
        syncUrl: famRows[0].sync_url,
        createdAt: famRows[0].created_at,
      };
      existingMembers = await getFamilyMembersByFamilyId(targetFamily.id);
    }
  } else {
    try {
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      const foundFam = fams.find((f) => (f.inviteCode || '').trim().toUpperCase() === code);
      if (foundFam) {
        targetFamily = foundFam;
        existingMembers = await getFamilyMembersByFamilyId(foundFam.id);
      }
    } catch {
      // ignore
    }
  }

  if (!targetFamily) {
    const remote = await fetchFamilyByInviteCodeFromSupabase(code);
    if (remote) {
      targetFamily = remote.family;
      existingMembers = remote.members;
    }
  }

  if (!targetFamily) {
    throw new Error(`Không tìm thấy Gia đình có mã mời "${code}".`);
  }

  if (existingMembers.length >= MAX_FAMILY_MEMBERS) {
    throw new Error(
      `Gia đình "${targetFamily.name}" đã đủ tối đa ${MAX_FAMILY_MEMBERS} thành viên.`
    );
  }

  const nextIndex = existingMembers.length + 1;
  const newMemberId =
    !existingMembers.some((m) => m.id === 'L')
      ? 'L'
      : `M${nextIndex}_${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

  const newMember: FamilyMember = {
    id: newMemberId,
    familyId: targetFamily.id,
    slotKey: newMemberId === 'L' ? 'L' : nextIndex % 2 === 0 ? 'L' : 'T',
    name: params.memberName.trim() || username,
    gender: params.gender,
    solarBirthDate: finalBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🌟',
    role: newMemberId === 'L' ? 'partner' : 'member',
    createdAt: new Date().toISOString(),
  };

  const passwordHash = await hashPassword(params.password, username);
  const account: AuthAccount & { passwordHash: string } = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    passwordHash,
    displayName: newMember.name,
    familyId: targetFamily.id,
    memberId: newMember.id,
    createdAt: new Date().toISOString(),
  };

  const updatedMembers = [...existingMembers, newMember].slice(0, MAX_FAMILY_MEMBERS);
  await persistFamilyAndAccountLocally(targetFamily, updatedMembers, account);
  void syncAuthBundleToSupabase({ family: targetFamily, members: updatedMembers, account });

  return loginWithCredentials(username, params.password, params.rememberMe);
}

/** Đổi mật khẩu của tài khoản đang đăng nhập */
export async function changeCurrentAccountPassword(
  accountId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  if (!newPassword || newPassword.length < 4) {
    throw new Error('Mật khẩu mới phải có ít nhất 4 ký tự.');
  }

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AuthAccountRow[]>(
      'SELECT * FROM auth_accounts WHERE id = ? LIMIT 1',
      [accountId]
    );
    if (rows.length === 0) throw new Error('Không tìm thấy tài khoản.');
    const acc = rows[0];
    const checkOld = await verifyPassword(oldPassword, acc.username, acc.password_hash);
    if (!checkOld.valid) {
      throw new Error('Mật khẩu hiện tại không đúng.');
    }
    const newHash = await hashPassword(newPassword, acc.username);
    await database.execute(
      'UPDATE auth_accounts SET password_hash = ? WHERE id = ?',
      [newHash, accountId]
    );
  }
}
