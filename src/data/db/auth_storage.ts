// ============================================================================
// db/auth_storage.ts — Hằng số lưu trữ cục bộ, mapper & danh sách "Nhớ tài khoản"
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  isValidBirthTimeIndex,
  normalizeUsername,
} from '../../core/auth';
import type { AuthAccount, RememberedAccount } from '../../core/types';

export const AUTH_SESSION_STORAGE_KEY = 'lnc4tl:auth_session_v2';
export const AUTH_SESSION_TEMP_KEY = 'lnc4tl:auth_session_temp_v2';
export const REMEMBERED_ACCOUNTS_KEY = 'lnc4tl:remembered_accounts_v2';
export const LOCAL_ACCOUNTS_FALLBACK_KEY = 'lnc4tl:accounts_fallback_v2';

export interface AccountRow {
  id: string;
  username_norm: string;
  username: string;
  password_hash: string;
  display_name: string;
  gender: string;
  solar_birth_date: string;
  birth_time_index: number;
  avatar: string;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionRow {
  id: number;
  account_id: string;
  username: string;
  display_name: string;
  avatar: string;
  remember_me: number;
  logged_in_at: string;
}

export function mapRowToAuthAccount(row: AccountRow): AuthAccount & { passwordHash: string } {
  const rawIdx = Number(row.birth_time_index);
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    displayName: row.display_name || row.username,
    gender: row.gender === '女' ? '女' : '男',
    solarBirthDate: row.solar_birth_date || '',
    birthTimeIndex: isValidBirthTimeIndex(rawIdx) ? rawIdx : UNKNOWN_BIRTH_TIME_INDEX,
    avatar: row.avatar || '🐉',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Đọc danh sách tài khoản đã lưu ("Nhớ tài khoản") — tuyệt đối KHÔNG lưu mật khẩu dạng rõ */
export function getRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item: any) => item && typeof item.username === 'string' && item.username.trim())
      .map((item: any) => ({
        accountId: String(item.accountId || ''),
        username: String(item.username || '').trim(),
        displayName: String(item.displayName || item.username || '').trim(),
        avatar: String(item.avatar || '🐉'),
        lastLoginAt: String(item.lastLoginAt || ''),
      }));
  } catch {
    return [];
  }
}

/** Lưu hoặc cập nhật một tài khoản vào danh sách "Nhớ tài khoản" */
export function saveRememberedAccount(acc: RememberedAccount): void {
  try {
    const sanitized: RememberedAccount = {
      accountId: acc.accountId,
      username: acc.username.trim(),
      displayName: (acc.displayName || acc.username).trim(),
      avatar: acc.avatar || '🐉',
      lastLoginAt: acc.lastLoginAt || new Date().toISOString(),
    };
    const norm = normalizeUsername(sanitized.username);
    const list = getRememberedAccounts().filter(
      (item) =>
        item.accountId !== sanitized.accountId && normalizeUsername(item.username) !== norm
    );
    list.unshift(sanitized);
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore
  }
}

/** Xoá một tài khoản khỏi danh sách "Nhớ tài khoản" theo username hoặc accountId */
export function removeRememberedAccount(usernameOrAccountId: string): void {
  try {
    const target = (usernameOrAccountId || '').trim();
    if (!target) return;
    const norm = normalizeUsername(target);
    const list = getRememberedAccounts().filter(
      (item) => item.accountId !== target && normalizeUsername(item.username) !== norm
    );
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
