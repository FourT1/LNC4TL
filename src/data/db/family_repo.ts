// ============================================================================
// db/family_repo.ts — Quản lý Không gian Gia đình & Hồ sơ Thành viên (<= 5)
// ============================================================================

import type {
  AuthAccount,
  FamilyMember,
  FamilyMemberRole,
  FamilySpace,
} from '../../core/types';
import {
  DEFAULT_FAMILY_ID,
  DEFAULT_FAMILY_INVITE_CODE,
  DEFAULT_FAMILY_NAME,
  MAX_FAMILY_MEMBERS,
  hashPassword,
  normalizeSolarBirthDate,
  normalizeUsername,
  syncAuthBundleToSupabase,
  validateSolarBirthDate,
} from '../../core/auth';
import { isPlaceholderPartnerMember } from '../../core/synastry_engine';
import { getDefaultFamilyMembers, setActiveFamilyMembers } from '../profile_store';
import {
  getActiveAuthSessionSync,
  getDb,
  isTauriRuntime,
  setCachedAuthSession,
} from './connection';
import {
  LOCAL_ACCOUNTS_FALLBACK_KEY,
  LOCAL_FAMILIES_FALLBACK_KEY,
  LOCAL_MEMBERS_FALLBACK_KEY,
  mapRowToFamilyMember,
  type FamilyMemberRow,
  type FamilyRow,
} from './auth_storage';
import { DEFAULT_GOOGLE_DRIVE_URL } from './gas_template';

/** Lấy danh sách thành viên của một gia đình (tối đa 5 người) */
export async function getFamilyMembersByFamilyId(
  familyId: string = DEFAULT_FAMILY_ID
): Promise<FamilyMember[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const all: FamilyMember[] = raw ? JSON.parse(raw) : [];
      const filtered = all.filter((m) => m.familyId === familyId);
      return filtered.length > 0
        ? filtered.slice(0, MAX_FAMILY_MEMBERS)
        : getDefaultFamilyMembers(familyId);
    } catch {
      return getDefaultFamilyMembers(familyId);
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<FamilyMemberRow[]>(
      `SELECT * FROM family_members WHERE family_id = ? ORDER BY created_at ASC`,
      [familyId]
    );
    if (rows.length === 0) {
      return getDefaultFamilyMembers(familyId);
    }
    const mapped = rows.map(mapRowToFamilyMember);
    mapped.sort((a, b) => {
      const order = (id: string) => (id === 'T' ? 0 : id === 'L' ? 1 : 2);
      return order(a.id) - order(b.id);
    });
    return mapped.slice(0, MAX_FAMILY_MEMBERS);
  } catch (err) {
    console.error('[Auth] Failed to load family members:', err);
    return getDefaultFamilyMembers(familyId);
  }
}

/** Lấy thông tin Không gian Gia đình theo ID */
export async function getFamilyById(familyId: string = DEFAULT_FAMILY_ID): Promise<FamilySpace> {
  const fallback: FamilySpace = {
    id: DEFAULT_FAMILY_ID,
    name: DEFAULT_FAMILY_NAME,
    inviteCode: DEFAULT_FAMILY_INVITE_CODE,
    syncUrl: DEFAULT_GOOGLE_DRIVE_URL,
    createdAt: new Date().toISOString(),
  };

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const list: FamilySpace[] = raw ? JSON.parse(raw) : [];
      return list.find((f) => f.id === familyId) || fallback;
    } catch {
      return fallback;
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<FamilyRow[]>(
      'SELECT * FROM families WHERE id = ? LIMIT 1',
      [familyId]
    );
    if (rows.length > 0) {
      return {
        id: rows[0].id,
        name: rows[0].name,
        inviteCode: rows[0].invite_code,
        syncUrl: rows[0].sync_url,
        createdAt: rows[0].created_at,
        updatedAt: rows[0].updated_at,
      };
    }
  } catch (err) {
    console.error('[Auth] Failed to get family by id:', err);
  }
  return fallback;
}

/** Lưu thông tin Gia đình + Thành viên + Tài khoản vào SQLite cục bộ */
export async function persistFamilyAndAccountLocally(
  family: FamilySpace,
  members: FamilyMember[],
  account?: AuthAccount & { passwordHash: string }
): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      const fIdx = fams.findIndex((f) => f.id === family.id);
      if (fIdx >= 0) fams[fIdx] = family;
      else fams.push(family);
      localStorage.setItem(LOCAL_FAMILIES_FALLBACK_KEY, JSON.stringify(fams));

      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = (memsRaw ? JSON.parse(memsRaw) : []).filter(
        (m: FamilyMember) => m.familyId !== family.id
      );
      mems.push(...members.slice(0, MAX_FAMILY_MEMBERS));
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));

      if (account) {
        const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
        const accs: any[] = accsRaw ? JSON.parse(accsRaw) : [];
        const norm = normalizeUsername(account.username);
        const aIdx = accs.findIndex((a) => a.usernameNorm === norm);
        const item = { ...account, usernameNorm: norm };
        if (aIdx >= 0) accs[aIdx] = item;
        else accs.push(item);
        localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
      }
    } catch {
      // ignore
    }
    return;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO families (id, name, invite_code, sync_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       invite_code = excluded.invite_code,
       sync_url = excluded.sync_url,
       updated_at = datetime('now')`,
    [family.id, family.name, family.inviteCode, family.syncUrl || '', family.createdAt]
  );

  for (const m of members.slice(0, MAX_FAMILY_MEMBERS)) {
    await database.execute(
      `INSERT INTO family_members
       (id, family_id, slot_key, name, gender, solar_birth_date, birth_time_index, avatar, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(family_id, id) DO UPDATE SET
         slot_key = excluded.slot_key,
         name = excluded.name,
         gender = excluded.gender,
         solar_birth_date = excluded.solar_birth_date,
         birth_time_index = excluded.birth_time_index,
         avatar = excluded.avatar,
         role = excluded.role`,
      [
        m.id,
        family.id,
        m.slotKey,
        m.name,
        m.gender,
        m.solarBirthDate,
        m.birthTimeIndex,
        m.avatar,
        m.role,
      ]
    );
  }

  if (account) {
    await database.execute(
      `INSERT INTO auth_accounts
       (id, username_norm, username, password_hash, display_name, family_id, member_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(username_norm) DO UPDATE SET
         username = excluded.username,
         password_hash = excluded.password_hash,
         display_name = excluded.display_name,
         family_id = excluded.family_id,
         member_id = excluded.member_id`,
      [
        account.id,
        normalizeUsername(account.username),
        account.username,
        account.passwordHash,
        account.displayName,
        account.familyId,
        account.memberId,
        account.createdAt,
      ]
    );
  }
}

/**
 * Thêm hoặc cập nhật một thành viên trong gia đình hiện tại (tối đa 5 thành viên).
 * Có thể tạo kèm tài khoản đăng nhập riêng cho thành viên đó.
 */
export async function upsertFamilyMemberInDb(params: {
  familyId: string;
  memberId?: string;
  name: string;
  gender: '男' | '女';
  solarBirthDate: string;
  birthTimeIndex: number;
  avatar: string;
  role?: FamilyMemberRole;
  slotKey?: 'T' | 'L';
  username?: string;
  password?: string;
  requireBirthDate?: boolean;
}): Promise<FamilyMember[]> {
  if (!params.name.trim()) {
    throw new Error('Vui lòng nhập tên thành viên.');
  }
  const rawBirth = (params.solarBirthDate || '').trim();
  if (params.requireBirthDate && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Vui lòng nhập ngày sinh Dương lịch hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  const normalizedBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  const family = await getFamilyById(params.familyId);
  const current = await getFamilyMembersByFamilyId(params.familyId);
  const existingIdx = params.memberId
    ? current.findIndex((m) => m.id === params.memberId)
    : -1;

  if (existingIdx < 0 && current.length >= MAX_FAMILY_MEMBERS) {
    throw new Error(`Gia đình chỉ được phép có tối đa ${MAX_FAMILY_MEMBERS} thành viên.`);
  }

  const usedIds = new Set(current.map((m) => m.id));
  let targetId = params.memberId || '';
  if (!targetId) {
    for (const candidate of ['T', 'L', 'M3', 'M4', 'M5']) {
      if (!usedIds.has(candidate)) {
        targetId = candidate;
        break;
      }
    }
    if (!targetId) {
      targetId = `M_${Date.now().toString(36).toUpperCase()}`;
    }
  }

  const resolvedRole: FamilyMemberRole =
    params.role ||
    (existingIdx >= 0
      ? current[existingIdx].role
      : targetId === 'T'
      ? 'owner'
      : 'member');

  if (resolvedRole === 'partner') {
    const anotherPartner = current.find(
      (m) =>
        m.id !== targetId &&
        m.role === 'partner' &&
        !isPlaceholderPartnerMember(m)
    );
    if (anotherPartner) {
      throw new Error(
        `Gia đình đã có ${anotherPartner.name} giữ vai trò Người yêu / Vợ / Chồng. Hãy đổi vai trò thành viên cũ trước khi gán người mới.`
      );
    }
  }
  if (resolvedRole === 'owner') {
    const anotherOwner = current.find((m) => m.id !== targetId && m.role === 'owner');
    if (anotherOwner) {
      throw new Error(`Gia đình đã có ${anotherOwner.name} giữ vai trò Chủ hộ.`);
    }
  }

  const member: FamilyMember = {
    id: targetId,
    familyId: params.familyId,
    slotKey:
      params.slotKey ||
      (resolvedRole === 'partner' || targetId === 'L'
        ? 'L'
        : existingIdx >= 0
        ? current[existingIdx].slotKey
        : 'T'),
    name: params.name.trim(),
    gender: params.gender,
    solarBirthDate: normalizedBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🌟',
    role: resolvedRole,
    createdAt: existingIdx >= 0 ? current[existingIdx].createdAt : new Date().toISOString(),
  };

  const nextList = [...current];
  if (existingIdx >= 0) {
    nextList[existingIdx] = member;
  } else {
    nextList.push(member);
  }

  let optionalAccount: (AuthAccount & { passwordHash: string }) | undefined;
  if (params.username && params.username.trim() && params.password && params.password.trim()) {
    const uname = params.username.trim();
    const passwordHash = await hashPassword(params.password, uname);
    optionalAccount = {
      id: `acc_${params.familyId}_${targetId.toLowerCase()}`,
      username: uname,
      passwordHash,
      displayName: member.name,
      familyId: params.familyId,
      memberId: targetId,
      createdAt: new Date().toISOString(),
    };
  }

  await persistFamilyAndAccountLocally(family, nextList, optionalAccount);
  setActiveFamilyMembers(nextList);

  const cached = getActiveAuthSessionSync();
  if (cached && cached.memberId === targetId) {
    setCachedAuthSession({
      ...cached,
      displayName: member.name,
    });
  }

  void syncAuthBundleToSupabase({
    family,
    members: nextList,
    account: optionalAccount,
  });

  return nextList;
}

/** Xoá một thành viên khỏi gia đình (không cho xoá thành viên duy nhất hoặc tài khoản đang đăng nhập) */
export async function deleteFamilyMemberFromDb(
  familyId: string,
  memberId: string
): Promise<FamilyMember[]> {
  const current = await getFamilyMembersByFamilyId(familyId);
  if (current.length <= 1) {
    throw new Error('Không thể xoá thành viên duy nhất còn lại trong gia đình.');
  }
  const cached = getActiveAuthSessionSync();
  if (cached && cached.familyId === familyId && cached.memberId === memberId) {
    throw new Error('Không thể xoá hồ sơ của tài khoản đang đăng nhập.');
  }

  const nextList = current.filter((m) => m.id !== memberId);

  if (isTauriRuntime()) {
    const database = await getDb();
    await database.execute(
      'DELETE FROM family_members WHERE family_id = ? AND id = ?',
      [familyId, memberId]
    );
    await database.execute(
      'DELETE FROM auth_accounts WHERE family_id = ? AND member_id = ?',
      [familyId, memberId]
    );
  } else {
    try {
      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = (memsRaw ? JSON.parse(memsRaw) : []).filter(
        (m: FamilyMember) => !(m.familyId === familyId && m.id === memberId)
      );
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));
    } catch {
      // ignore
    }
  }

  setActiveFamilyMembers(nextList);
  const family = await getFamilyById(familyId);
  void syncAuthBundleToSupabase({ family, members: nextList });
  return nextList;
}
