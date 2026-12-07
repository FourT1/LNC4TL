// ============================================================================
// auth.ts — Engine thuần TypeScript xử lý Xác thực Cá nhân 1–1, Mã hóa Mật khẩu,
// Kiểm tra Hồ sơ Sinh (Trạch Nhật / Lá Số Tử Vi) & Đồng bộ Supabase `lnc_accounts`.
// Không import React.
// ============================================================================

import {
  UNKNOWN_BIRTH_TIME_INDEX,
  type AuthAccount,
  type PersonProfile,
  type ProfileRequirementLevel,
  type SupabaseAuthConfig,
} from './types';

export { UNKNOWN_BIRTH_TIME_INDEX };

/** Danh sách 13 khung giờ sinh Âm lịch (0..12) dùng trong form hồ sơ cá nhân */
export const BIRTH_HOUR_OPTIONS: { index: number; label: string }[] = [
  { index: 0, label: 'Giờ Tý Sớm (00:00 – 01:00)' },
  { index: 1, label: 'Giờ Sửu (01:00 – 03:00)' },
  { index: 2, label: 'Giờ Dần (03:00 – 05:00)' },
  { index: 3, label: 'Giờ Mão (05:00 – 07:00)' },
  { index: 4, label: 'Giờ Thìn (07:00 – 09:00)' },
  { index: 5, label: 'Giờ Tỵ (09:00 – 11:00)' },
  { index: 6, label: 'Giờ Ngọ (11:00 – 13:00)' },
  { index: 7, label: 'Giờ Mùi (13:00 – 15:00)' },
  { index: 8, label: 'Giờ Thân (15:00 – 17:00)' },
  { index: 9, label: 'Giờ Dậu (17:00 – 19:00)' },
  { index: 10, label: 'Giờ Tuất (19:00 – 21:00)' },
  { index: 11, label: 'Giờ Hợi (21:00 – 23:00)' },
  { index: 12, label: 'Giờ Tý Muộn (23:00 – 24:00)' },
];

/** Danh sách emoji đại diện gợi ý cho hồ sơ cá nhân */
export const SUGGESTED_AVATARS: string[] = [
  '🐉',
  '🦋',
  '🦁',
  '🐰',
  '🦊',
  '🐼',
  '🐯',
  '🌸',
  '🌟',
  '🌙',
  '👑',
  '🍀',
];

/** Chuẩn hóa username để so sánh không phân biệt chữ hoa/thường */
export function normalizeUsername(username: string): string {
  return (username || '').trim().toLowerCase();
}

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

/** So sánh 2 chuỗi hash theo thời gian hằng (chống timing attack) */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Băm mật khẩu dự phòng khi môi trường thiếu WebCrypto PBKDF2 */
async function hashPasswordLegacy(password: string, salt: string): Promise<string> {
  const raw = `lnc4tl_v1:${normalizeUsername(salt)}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(raw);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(buffer));
  }
  let h1 = 0xdeadbeef ^ raw.length;
  let h2 = 0x41c6ce57 ^ raw.length;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

async function derivePbkdf2Hex(
  password: string,
  saltBytes: Uint8Array,
  iterations: number
): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

/**
 * Băm mật khẩu an toàn bằng PBKDF2-SHA256 (100.000 vòng + salt ngẫu nhiên 16 byte).
 * Định dạng lưu trữ: pbkdf2_sha256:100000:<saltHex>:<hashHex>
 */
export async function hashPassword(password: string, saltFallback: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.getRandomValues === 'function') {
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    const derivedHex = await derivePbkdf2Hex(password, saltBytes, PBKDF2_ITERATIONS);
    return `pbkdf2_sha256:${PBKDF2_ITERATIONS}:${bytesToHex(saltBytes)}:${derivedHex}`;
  }
  return hashPasswordLegacy(password, saltFallback);
}

/**
 * Xác minh mật khẩu (hỗ trợ cả PBKDF2-SHA256 mới lẫn SHA-256 cũ).
 * Trả về needsRehash = true nếu tài khoản vẫn đang dùng hash cũ để tự động nâng cấp lên PBKDF2.
 */
export async function verifyPassword(
  password: string,
  username: string,
  storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  const hashStr = (storedHash || '').trim();
  if (!hashStr) return { valid: false, needsRehash: false };

  if (hashStr.startsWith('pbkdf2_sha256:')) {
    const parts = hashStr.split(':');
    if (parts.length !== 4) return { valid: false, needsRehash: false };
    const iterations = parseInt(parts[1], 10);
    const saltHex = parts[2];
    const expectedHex = parts[3];
    if (!iterations || iterations < 10_000 || !saltHex || !expectedHex) {
      return { valid: false, needsRehash: false };
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      return { valid: false, needsRehash: false };
    }
    const derivedHex = await derivePbkdf2Hex(password, hexToBytes(saltHex), iterations);
    return {
      valid: constantTimeEqual(derivedHex, expectedHex),
      needsRehash: iterations < PBKDF2_ITERATIONS,
    };
  }

  const legacyCandidate = await hashPasswordLegacy(password, username);
  const valid = constantTimeEqual(legacyCandidate, hashStr);
  return { valid, needsRehash: valid };
}

/** Kiểm tra tính hợp lệ của tên đăng nhập (>= 3 ký tự, chỉ chữ/số/_/.) */
export function validateUsername(username: string): string | null {
  const trimmed = (username || '').trim();
  if (trimmed.length < 3) {
    return 'Tên đăng nhập phải có ít nhất 3 ký tự.';
  }
  if (!/^[a-zA-Z0-9_.]+$/.test(trimmed)) {
    return 'Tên đăng nhập chỉ được gồm chữ cái không dấu, số, dấu gạch dưới (_) hoặc dấu chấm (.).';
  }
  return null;
}

/** Kiểm tra tính hợp lệ của mật khẩu (>= 6 ký tự) */
export function validatePassword(password: string): string | null {
  if (!password || password.length < 6) {
    return 'Mật khẩu phải có ít nhất 6 ký tự.';
  }
  return null;
}

/** Kiểm tra chuỗi ngày sinh dương lịch định dạng dd/mm/yyyy hợp lệ */
export function validateSolarBirthDate(dmy: string): boolean {
  const trimmed = (dmy || '').trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDays = new Date(year, month, 0).getDate();
  return day >= 1 && day <= maxDays;
}

/** Chuẩn hóa chuỗi ngày sinh về dạng dd/mm/yyyy (2 chữ số ngày & tháng) */
export function normalizeSolarBirthDate(dmy: string): string {
  const trimmed = (dmy || '').trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[1].padStart(2, '0')}/${match[2].padStart(2, '0')}/${match[3]}`;
}

// ---------------------------------------------------------------------------
// Kiểm tra mức độ hoàn thiện Hồ sơ Sinh Cá nhân
// ---------------------------------------------------------------------------

/** Kiểm tra chỉ số giờ sinh hợp lệ (0..12 tương ứng 13 khung giờ Âm lịch) */
export function isValidBirthTimeIndex(idx: unknown): idx is number {
  return typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx <= 12;
}

/** Lấy nhãn hiển thị cho chỉ số giờ sinh (trả về 'Chưa rõ giờ sinh' nếu = -1) */
export function getBirthHourLabel(birthTimeIndex: number): string {
  if (!isValidBirthTimeIndex(birthTimeIndex)) return 'Chưa rõ giờ sinh';
  return BIRTH_HOUR_OPTIONS.find((h) => h.index === birthTimeIndex)?.label || `Giờ #${birthTimeIndex}`;
}

/** Đã có ngày sinh Dương lịch hợp lệ — đủ để dùng Trạch Nhật */
export function hasBirthDateProfile(
  p: Pick<PersonProfile, 'solarBirthDate'> | null | undefined
): boolean {
  return Boolean(p && validateSolarBirthDate(p.solarBirthDate));
}

/** Đã có đủ cả ngày sinh Dương lịch và giờ sinh Âm lịch (0..12) — đủ cho Tinh Bàn, Nhật Vận, Đại Sư AI */
export function hasFullNatalProfile(
  p: Pick<PersonProfile, 'solarBirthDate' | 'birthTimeIndex'> | null | undefined
): boolean {
  return Boolean(
    p && validateSolarBirthDate(p.solarBirthDate) && isValidBirthTimeIndex(p.birthTimeIndex)
  );
}

/** Kiểm tra hồ sơ có đáp ứng cấp độ yêu cầu của tính năng hay không */
export function meetsProfileRequirement(
  p: PersonProfile | null | undefined,
  level: ProfileRequirementLevel
): boolean {
  return level === 'full_chart' ? hasFullNatalProfile(p) : hasBirthDateProfile(p);
}

/** Chuyển đổi thông tin tài khoản cá nhân sang đối tượng PersonProfile dùng cho các Engine */
export function accountToPersonProfile(
  acc: Pick<
    AuthAccount,
    'id' | 'displayName' | 'gender' | 'solarBirthDate' | 'birthTimeIndex' | 'avatar'
  >
): PersonProfile {
  return {
    id: acc.id,
    name: (acc.displayName || '').trim() || 'Tôi',
    gender: acc.gender === '女' ? '女' : '男',
    solarBirthDate: (acc.solarBirthDate || '').trim(),
    birthTimeIndex: isValidBirthTimeIndex(acc.birthTimeIndex)
      ? acc.birthTimeIndex
      : UNKNOWN_BIRTH_TIME_INDEX,
    avatar: acc.avatar || '🐉',
  };
}

// ---------------------------------------------------------------------------
// Supabase Auth & Postgres Cloud Adapter (Cá nhân 1–1 trên bảng `lnc_accounts`)
// ---------------------------------------------------------------------------

export const SUPABASE_CFG_KEY = 'lnc4tl:supabase_auth_config_v1';

/** Đọc cấu hình Supabase từ localStorage hoặc biến môi trường Vite */
export function getSupabaseConfig(): SupabaseAuthConfig {
  try {
    const raw = localStorage.getItem(SUPABASE_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseAuthConfig>;
      const url = (parsed.url || '').trim().replace(/\/+$/, '');
      const anonKey = (parsed.anonKey || '').trim();
      return {
        url,
        anonKey,
        enabled: Boolean(url && anonKey && parsed.enabled !== false),
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
  } catch {
    // ignore
  }

  const envUrl = ((import.meta as any).env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const envKey = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();
  return {
    url: envUrl,
    anonKey: envKey,
    enabled: Boolean(envUrl && envKey),
  };
}

/** Lưu cấu hình Supabase */
export function saveSupabaseConfig(cfg: SupabaseAuthConfig): SupabaseAuthConfig {
  const normalized: SupabaseAuthConfig = {
    url: (cfg.url || '').trim().replace(/\/+$/, ''),
    anonKey: (cfg.anonKey || '').trim(),
    enabled: Boolean(cfg.url && cfg.anonKey && cfg.enabled),
    lastSyncedAt: cfg.lastSyncedAt,
  };
  try {
    localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(normalized));
  } catch {
    // ignore
  }
  return normalized;
}

/**
 * SQL Script chuẩn để tạo bảng `lnc_accounts` cá nhân 1–1 trên Supabase (PostgreSQL).
 */
export const SUPABASE_SCHEMA_SQL = `-- Schema Lưu Nhật Các (Cá nhân 1–1) trên Supabase PostgreSQL
CREATE TABLE IF NOT EXISTS public.lnc_accounts (
  id TEXT PRIMARY KEY,
  username_norm TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT '男',
  solar_birth_date TEXT NOT NULL DEFAULT '',
  birth_time_index INTEGER NOT NULL DEFAULT -1,
  avatar TEXT NOT NULL DEFAULT '🐉',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.lnc_accounts ENABLE ROW LEVEL SECURITY;

-- LƯU Ý BẢO MẬT:
-- Mặc định RLS khóa truy cập anon. Khi triển khai thực tế, hãy cấu hình Supabase Auth hoặc RPC xác thực phù hợp:
CREATE POLICY "Authenticated access lnc_accounts" ON public.lnc_accounts FOR ALL TO authenticated USING (true) WITH CHECK (true);`;

function buildSupabaseHeaders(cfg: SupabaseAuthConfig, prefer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers['Prefer'] = prefer;
  return headers;
}

/** Kiểm tra kết nối tới bảng `lnc_accounts` trên Supabase */
export async function testSupabaseConnection(
  customCfg?: SupabaseAuthConfig
): Promise<{ ok: boolean; error?: string }> {
  const cfg = customCfg ?? getSupabaseConfig();
  const url = (cfg.url || '').trim().replace(/\/+$/, '');
  const anonKey = (cfg.anonKey || '').trim();
  if (!url || !anonKey) {
    return { ok: false, error: 'Chưa cấu hình URL hoặc Anon Key của Supabase.' };
  }

  try {
    const res = await fetch(`${url}/rest/v1/lnc_accounts?select=id&limit=1`, {
      headers: buildSupabaseHeaders({ ...cfg, url, anonKey }),
    });
    if (!res.ok) {
      return { ok: false, error: `Supabase phản hồi mã HTTP ${res.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Đồng bộ tài khoản & hồ sơ cá nhân lên bảng `lnc_accounts` của Supabase */
export async function syncAccountToSupabase(
  account: AuthAccount & { passwordHash: string }
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return false;

  const nowIso = new Date().toISOString();
  try {
    const accRes = await fetch(`${cfg.url}/rest/v1/lnc_accounts?on_conflict=username_norm`, {
      method: 'POST',
      headers: buildSupabaseHeaders(cfg, 'resolution=merge-duplicates,return=minimal'),
      body: JSON.stringify({
        id: account.id,
        username_norm: normalizeUsername(account.username),
        username: account.username,
        password_hash: account.passwordHash,
        display_name: account.displayName,
        gender: account.gender === '女' ? '女' : '男',
        solar_birth_date: account.solarBirthDate || '',
        birth_time_index: isValidBirthTimeIndex(account.birthTimeIndex)
          ? account.birthTimeIndex
          : UNKNOWN_BIRTH_TIME_INDEX,
        avatar: account.avatar || '🐉',
        created_at: account.createdAt || nowIso,
        updated_at: account.updatedAt || nowIso,
      }),
    });
    if (!accRes.ok) {
      console.warn('[Supabase] Upsert lnc_accounts failed:', accRes.status);
      return false;
    }

    saveSupabaseConfig({ ...cfg, lastSyncedAt: nowIso });
    return true;
  } catch (err) {
    console.warn('[Supabase] Sync account warning:', err);
    return false;
  }
}

/** Tải tài khoản & hồ sơ cá nhân từ bảng `lnc_accounts` của Supabase khi đăng nhập trên máy mới */
export async function fetchAccountFromSupabase(
  username: string
): Promise<(AuthAccount & { passwordHash: string }) | null> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return null;

  try {
    const norm = encodeURIComponent(normalizeUsername(username));
    const accRes = await fetch(
      `${cfg.url}/rest/v1/lnc_accounts?username_norm=eq.${norm}&select=*&limit=1`,
      { headers: buildSupabaseHeaders(cfg) }
    );
    if (!accRes.ok) return null;
    const accRows = (await accRes.json()) as any[];
    if (!Array.isArray(accRows) || accRows.length === 0) return null;
    const row = accRows[0];
    const rawTimeIdx = Number(row.birth_time_index);

    return {
      id: String(row.id),
      username: String(row.username),
      passwordHash: String(row.password_hash),
      displayName: String(row.display_name || row.username),
      gender: row.gender === '女' ? '女' : '男',
      solarBirthDate: typeof row.solar_birth_date === 'string' ? row.solar_birth_date : '',
      birthTimeIndex: isValidBirthTimeIndex(rawTimeIdx) ? rawTimeIdx : UNKNOWN_BIRTH_TIME_INDEX,
      avatar: String(row.avatar || '🐉'),
      createdAt: row.created_at ? String(row.created_at) : undefined,
      updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    };
  } catch (err) {
    console.warn('[Supabase] Fetch account warning:', err);
    return null;
  }
}
