// ============================================================================
// db/auth_storage.ts — Hằng số lưu trữ cục bộ, mapper & danh sách "Nhớ tui"
// ============================================================================

import type {
  FamilyMember,
  FamilyMemberRole,
  RememberedAccount,
} from '../../core/types';
import { normalizeUsername } from '../../core/auth';

export const AUTH_SESSION_STORAGE_KEY = 'lnc4tl:auth_session_v1';
export const AUTH_SESSION_TEMP_KEY = 'lnc4tl:auth_session_temp_v1';
export const REMEMBERED_ACCOUNTS_KEY = 'lnc4tl:remembered_accounts_v1';
export const LOCAL_FAMILIES_FALLBACK_KEY = 'lnc4tl:families_fallback_v1';
export const LOCAL_MEMBERS_FALLBACK_KEY = 'lnc4tl:family_members_fallback_v1';
export const LOCAL_ACCOUNTS_FALLBACK_KEY = 'lnc4tl:auth_accounts_fallback_v1';

export interface FamilyRow {
  id: string;
  name: string;
  invite_code: string;
  sync_url: string;
  created_at: string;
  updated_at?: string;
}

export interface FamilyMemberRow {
  id: string;
  family_id: string;
  slot_key: string;
  name: string;
  gender: string;
  solar_birth_date: string;
  birth_time_index: number;
  avatar: string;
  role: string;
  created_at: string;
}

export interface AuthAccountRow {
  id: string;
  username_norm: string;
  username: string;
  password_hash: string;
  display_name: string;
  family_id: string;
  member_id: string;
  created_at: string;
}

export interface AuthSessionRow {
  id: number;
  account_id: string;
  username: string;
  display_name: string;
  family_id: string;
  family_name: string;
  invite_code: string;
  member_id: string;
  mapped_person_id: string;
  remember_me: number;
  logged_in_at: string;
}

export function mapRowToFamilyMember(row: FamilyMemberRow): FamilyMember {
  return {
    id: row.id,
    familyId: row.family_id,
    slotKey: row.slot_key || 'T',
    name: row.name,
    gender: row.gender === '女' ? '女' : '男',
    solarBirthDate: row.solar_birth_date,
    birthTimeIndex: Number(row.birth_time_index || 0),
    avatar: row.avatar || '🐉',
    role: (row.role as FamilyMemberRole) || 'member',
    createdAt: row.created_at,
  };
}

/** Đọc danh sách tài khoản đã lưu ("Nhớ tui") — tự động xóa sạch mọi trường password dạng rõ cũ nếu từng tồn tại */
export function getRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let hadLegacyPassword = false;
    const cleaned: RememberedAccount[] = parsed.map((item: any) => {
      if (item && 'password' in item) hadLegacyPassword = true;
      return {
        username: String(item?.username || ''),
        displayName: String(item?.displayName || ''),
        avatar: String(item?.avatar || '🐉'),
        familyName: String(item?.familyName || ''),
        memberId: String(item?.memberId || 'T'),
        lastUsedAt: String(item?.lastUsedAt || ''),
      };
    });
    if (hadLegacyPassword) {
      localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

/** Lưu hoặc cập nhật một tài khoản vào danh sách "Nhớ tui" (tuyệt đối KHÔNG lưu mật khẩu dạng rõ) */
export function saveRememberedAccount(acc: RememberedAccount): void {
  try {
    const sanitized: RememberedAccount = {
      username: acc.username,
      displayName: acc.displayName,
      avatar: acc.avatar,
      familyName: acc.familyName,
      memberId: acc.memberId,
      lastUsedAt: acc.lastUsedAt,
    };
    const list = getRememberedAccounts().filter(
      (item) => normalizeUsername(item.username) !== normalizeUsername(sanitized.username)
    );
    list.unshift(sanitized);
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore
  }
}

/** Xoá một tài khoản khỏi danh sách "Nhớ tui" */
export function removeRememberedAccount(username: string): void {
  try {
    const list = getRememberedAccounts().filter(
      (item) => normalizeUsername(item.username) !== normalizeUsername(username)
    );
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
