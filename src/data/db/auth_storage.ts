// ============================================================================
// db/auth_storage.ts — Hằng số lưu trữ cục bộ, mapper & danh sách Email đã nhớ
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  isValidBirthTimeIndex,
  normalizeAccountRole,
  normalizeEmail,
} from '../../core/auth';
import type { AuthAccount, RememberedAccount } from '../../core/types';

export const AUTH_SESSION_STORAGE_KEY = 'lnc4tl:auth_session_v3';
export const AUTH_SESSION_TEMP_KEY = 'lnc4tl:auth_session_temp_v3';
export const REMEMBERED_ACCOUNTS_KEY = 'lnc4tl:remembered_accounts_v3';
export const LOCAL_PROFILES_CACHE_KEY = 'lnc4tl:profiles_cache_v3';

export interface ProfileCacheRow {
  user_id: string;
  email: string;
  display_name: string;
  gender: string;
  solar_birth_date: string;
  birth_time_index: number;
  avatar: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionRow {
  id: number;
  user_id: string;
  email: string;
  display_name: string;
  avatar: string;
  role: string;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  remember_me: number;
  logged_in_at: string;
}

export function mapProfileRowToAuthAccount(row: ProfileCacheRow): AuthAccount {
  const rawIdx = Number(row.birth_time_index);
  const email = normalizeEmail(row.email);
  const defaultName = email ? email.split('@')[0] : 'Người dùng';
  return {
    id: row.user_id,
    email,
    username: email,
    displayName: (row.display_name || defaultName).trim() || defaultName,
    gender: row.gender === '女' ? '女' : '男',
    solarBirthDate: row.solar_birth_date || '',
    birthTimeIndex: isValidBirthTimeIndex(rawIdx) ? rawIdx : UNKNOWN_BIRTH_TIME_INDEX,
    avatar: row.avatar || '🐉',
    role: normalizeAccountRole(row.role),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Đọc danh sách tài khoản Email đã lưu ("Ghi nhớ đăng nhập") — KHÔNG lưu mật khẩu */
export function getRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item: any) => item && typeof item.email === 'string' && item.email.trim())
      .map((item: any) => {
        const email = normalizeEmail(item.email);
        const fallbackName = email.split('@')[0] || 'Người dùng';
        return {
          accountId: item.accountId ? String(item.accountId) : undefined,
          email,
          username: email,
          displayName: String(item.displayName || fallbackName).trim() || fallbackName,
          avatar: String(item.avatar || '🐉'),
          role: item.role ? normalizeAccountRole(item.role) : undefined,
          lastLoginAt: String(item.lastLoginAt || ''),
        };
      });
  } catch {
    return [];
  }
}

/** Lưu hoặc cập nhật một tài khoản Email vào danh sách "Ghi nhớ đăng nhập" */
export function saveRememberedAccount(acc: RememberedAccount): void {
  try {
    const email = normalizeEmail(acc.email || acc.username || '');
    if (!email) return;
    const fallbackName = email.split('@')[0] || 'Người dùng';
    const sanitized: RememberedAccount = {
      accountId: acc.accountId,
      email,
      username: email,
      displayName: (acc.displayName || fallbackName).trim() || fallbackName,
      avatar: acc.avatar || '🐉',
      role: acc.role ? normalizeAccountRole(acc.role) : undefined,
      lastLoginAt: acc.lastLoginAt || new Date().toISOString(),
    };
    const list = getRememberedAccounts().filter(
      (item) =>
        normalizeEmail(item.email) !== email &&
        (!sanitized.accountId || item.accountId !== sanitized.accountId)
    );
    list.unshift(sanitized);
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore
  }
}

/** Xoá một tài khoản khỏi danh sách "Ghi nhớ đăng nhập" theo email hoặc accountId */
export function removeRememberedAccount(emailOrAccountId: string): void {
  try {
    const target = (emailOrAccountId || '').trim();
    if (!target) return;
    const norm = normalizeEmail(target);
    const list = getRememberedAccounts().filter(
      (item) => item.accountId !== target && normalizeEmail(item.email) !== norm
    );
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
