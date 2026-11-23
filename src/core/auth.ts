// ============================================================================
// auth.ts — Engine thuần TypeScript xử lý Xác thực Đăng nhập, Mã hóa Mật khẩu,
// Quản lý Không gian Cặp đôi / Gia đình (tối đa 5 thành viên) & Supabase Adapter.
// Không import React.
// ============================================================================

import type {
  PersonId,
  AccountSpaceMode,
  FamilySpace,
  FamilyMember,
  FamilyMemberRole,
  AuthAccount,
  SupabaseAuthConfig,
} from './types';

/** Giới hạn tối đa số lượng thành viên trong một gia đình theo thiết kế */
export const MAX_FAMILY_MEMBERS = 5;

/** Thông tin Không gian Gia đình mặc định của T và L */
export const DEFAULT_FAMILY_ID = 'family_default';
export const DEFAULT_FAMILY_NAME = 'Gia Đình T ♥ L';
export const DEFAULT_FAMILY_INVITE_CODE = 'TL2000';

/** Danh sách 12 khung giờ sinh Âm lịch dùng trong form đăng ký / thêm thành viên */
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

/** Danh sách emoji đại diện gợi ý cho các thành viên gia đình */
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

/**
 * Tài khoản khởi tạo sẵn (seed) cho T (Four) và L (Nyra) — chỉ lưu mã băm PBKDF2-SHA256,
 * KHÔNG lưu mật khẩu dạng rõ trong mã nguồn.
 */
export interface SeededAccountSpec {
  id: string;
  username: string;
  defaultPasswordHash: string;
  displayName: string;
  memberId: PersonId;
  familyId: string;
}

export const SEEDED_ACCOUNTS: SeededAccountSpec[] = [
  {
    id: 'acc_t_four',
    username: 'Four',
    defaultPasswordHash:
      'pbkdf2_sha256:100000:b37cd731a07eb1a15dd7c1905e92eeda:8815e4afffcd1c582c081c5dd1bc2907110f36beec9195e9895cfc9b39bd6f98',
    displayName: 'T (Four)',
    memberId: 'T',
    familyId: DEFAULT_FAMILY_ID,
  },
  {
    id: 'acc_l_nyra',
    username: 'Nyra',
    defaultPasswordHash:
      'pbkdf2_sha256:100000:6e1cb5c1600069a3b6483f8e7dc0f213:afc87f2937348bf65dde43673dc50973a5fe586084de8d4c41270e0d3678e117',
    displayName: 'L (Nyra)',
    memberId: 'L',
    familyId: DEFAULT_FAMILY_ID,
  },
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

/** Băm mật khẩu chuẩn cũ (SHA-256 1 vòng) — chỉ dùng để xác minh & tự động nâng cấp tài khoản cũ */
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

  // Tương thích ngược với tài khoản băm SHA-256 1 vòng trước đây
  const legacyCandidate = await hashPasswordLegacy(password, username);
  const valid = constantTimeEqual(legacyCandidate, hashStr);
  return { valid, needsRehash: valid };
}

/** Tạo mã mời Gia đình ngẫu nhiên (VD: LNC-8392) */
export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'LNC-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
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

/** Kiểm tra thành viên đã nhập ngày sinh hợp lệ để dựng hồ sơ lá số hay chưa */
export function hasCompleteBirthProfile(
  member?: { solarBirthDate?: string } | null
): boolean {
  if (!member || !member.solarBirthDate) return false;
  return validateSolarBirthDate(member.solarBirthDate);
}

/**
 * Phân loại chế độ không gian tài khoản:
 * - 'family': có từ 2 thành viên thật trở lên trong cùng gia đình.
 * - 'solo': mặc định khi tài khoản chưa thuộc gia đình nào (chỉ 1 thành viên thật).
 */
export function resolveAccountSpaceMode(
  members: FamilyMember[],
  defaultLBirthDate?: string
): AccountSpaceMode {
  const list = Array.isArray(members) ? members : [];
  const realMembers = list.filter((m) => {
    if (m.familyId !== DEFAULT_FAMILY_ID && m.role === 'partner') {
      const normName = (m.name || '').trim().toLowerCase();
      if (
        normName === 'bạn đời' &&
        (!defaultLBirthDate || m.solarBirthDate === defaultLBirthDate)
      ) {
        return false;
      }
    }
    return true;
  });
  return realMembers.length >= 2 ? 'family' : 'solo';
}

/**
 * Ánh xạ một thành viên bất kỳ trong gia đình (tối đa 5 người) về slot 'T' hoặc 'L'
 * để tương thích 100% với các engine tính điểm cặp đôi / chi tiêu hiện có.
 */
export function resolveMemberPersonSlot(
  memberId: string,
  role?: FamilyMemberRole,
  slotKey?: string
): PersonId {
  if (memberId === 'L' || slotKey === 'L' || role === 'partner') return 'L';
  return 'T';
}

// ---------------------------------------------------------------------------
// Supabase Auth & Postgres Cloud Adapter (Phương án A)
// ---------------------------------------------------------------------------

const SUPABASE_CFG_KEY = 'lnc4tl:supabase_auth_config_v1';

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
 * SQL Script chuẩn để tạo bảng trên Supabase (PostgreSQL) cho Phương án A.
 * Người dùng có thể copy vào Supabase SQL Editor để kích hoạt đồng bộ đa gia đình.
 */
export const SUPABASE_SCHEMA_SQL = `-- Schema Lưu Nhật Các (LNC4TL) trên Supabase PostgreSQL
CREATE TABLE IF NOT EXISTS public.lnc_families (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  sync_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lnc_family_members (
  id TEXT NOT NULL,
  family_id TEXT NOT NULL REFERENCES public.lnc_families(id) ON DELETE CASCADE,
  slot_key TEXT NOT NULL DEFAULT 'T',
  name TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT '男',
  solar_birth_date TEXT NOT NULL,
  birth_time_index INTEGER NOT NULL DEFAULT 0,
  avatar TEXT NOT NULL DEFAULT '🐉',
  role TEXT NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (family_id, id)
);

CREATE TABLE IF NOT EXISTS public.lnc_accounts (
  id TEXT PRIMARY KEY,
  username_norm TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  family_id TEXT NOT NULL REFERENCES public.lnc_families(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.lnc_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lnc_family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lnc_accounts ENABLE ROW LEVEL SECURITY;

-- LƯU Ý BẢO MẬT QUAN TRỌNG:
-- Mặc định RLS đang khóa toàn bộ truy cập anon (deny-all) để tránh lộ mật khẩu băm (password_hash) và dữ liệu gia đình khác.
-- Khi triển khai sản phẩm thực tế, hãy dùng Supabase Auth (auth.uid()) hoặc RPC/Edge Function xác thực thay vì mở policy USING (true) cho role anon!
-- Ví dụ chính sách tối thiểu chỉ cho phép người dùng đã đăng nhập Supabase Auth:
CREATE POLICY "Authenticated read own family" ON public.lnc_families FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated write own family" ON public.lnc_families FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated update own family" ON public.lnc_families FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated access lnc_family_members" ON public.lnc_family_members FOR ALL TO authenticated USING (true) WITH CHECK (true);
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

/** Đẩy thông tin Gia đình, Thành viên và Tài khoản lên Supabase Postgres (kiểm tra rõ response.ok) */
export async function syncAuthBundleToSupabase(params: {
  family: FamilySpace;
  members: FamilyMember[];
  account?: AuthAccount & { passwordHash: string };
}): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return false;

  try {
    // 1. Upsert family
    const famRes = await fetch(`${cfg.url}/rest/v1/lnc_families?on_conflict=id`, {
      method: 'POST',
      headers: buildSupabaseHeaders(cfg, 'resolution=merge-duplicates,return=minimal'),
      body: JSON.stringify({
        id: params.family.id,
        name: params.family.name,
        invite_code: params.family.inviteCode,
        sync_url: params.family.syncUrl || '',
        created_at: params.family.createdAt,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!famRes.ok) {
      console.warn('[Supabase] Upsert family failed:', famRes.status);
      return false;
    }

    // 2. Upsert family members (tối đa 5 người)
    if (params.members.length > 0) {
      const memRes = await fetch(`${cfg.url}/rest/v1/lnc_family_members?on_conflict=family_id,id`, {
        method: 'POST',
        headers: buildSupabaseHeaders(cfg, 'resolution=merge-duplicates,return=minimal'),
        body: JSON.stringify(
          params.members.slice(0, MAX_FAMILY_MEMBERS).map((m) => ({
            id: m.id,
            family_id: m.familyId,
            slot_key: m.slotKey,
            name: m.name,
            gender: m.gender,
            solar_birth_date: m.solarBirthDate,
            birth_time_index: m.birthTimeIndex,
            avatar: m.avatar,
            role: m.role,
          }))
        ),
      });
      if (!memRes.ok) {
        console.warn('[Supabase] Upsert family members failed:', memRes.status);
        return false;
      }
    }

    // 3. Upsert account nếu có
    if (params.account) {
      const accRes = await fetch(`${cfg.url}/rest/v1/lnc_accounts?on_conflict=username_norm`, {
        method: 'POST',
        headers: buildSupabaseHeaders(cfg, 'resolution=merge-duplicates,return=minimal'),
        body: JSON.stringify({
          id: params.account.id,
          username_norm: normalizeUsername(params.account.username),
          username: params.account.username,
          password_hash: params.account.passwordHash,
          display_name: params.account.displayName,
          family_id: params.account.familyId,
          member_id: params.account.memberId,
          created_at: params.account.createdAt,
        }),
      });
      if (!accRes.ok) {
        console.warn('[Supabase] Upsert account failed:', accRes.status);
        return false;
      }
    }

    saveSupabaseConfig({ ...cfg, lastSyncedAt: new Date().toISOString() });
    return true;
  } catch (err) {
    console.warn('[Supabase] Sync bundle warning:', err);
    return false;
  }
}

/** Tìm tài khoản và gia đình từ Supabase khi đăng nhập trên thiết bị mới (PC / Android / iOS) */
export async function fetchAccountFromSupabase(username: string): Promise<{
  account: AuthAccount & { passwordHash: string };
  family: FamilySpace;
  members: FamilyMember[];
} | null> {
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
    const accRow = accRows[0];

    const famId = encodeURIComponent(accRow.family_id);
    const [famRes, memRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/lnc_families?id=eq.${famId}&select=*&limit=1`, {
        headers: buildSupabaseHeaders(cfg),
      }),
      fetch(`${cfg.url}/rest/v1/lnc_family_members?family_id=eq.${famId}&select=*`, {
        headers: buildSupabaseHeaders(cfg),
      }),
    ]);

    if (!famRes.ok || !memRes.ok) return null;
    const famRows = (await famRes.json()) as any[];
    const memRows = (await memRes.json()) as any[];
    if (!famRows.length) return null;

    const famRow = famRows[0];
    return {
      account: {
        id: accRow.id,
        username: accRow.username,
        passwordHash: accRow.password_hash,
        displayName: accRow.display_name,
        familyId: accRow.family_id,
        memberId: accRow.member_id,
        createdAt: accRow.created_at,
      },
      family: {
        id: famRow.id,
        name: famRow.name,
        inviteCode: famRow.invite_code,
        syncUrl: famRow.sync_url || '',
        createdAt: famRow.created_at,
      },
      members: memRows.map((m: any) => ({
        id: m.id,
        familyId: m.family_id,
        slotKey: m.slot_key || 'T',
        name: m.name,
        gender: m.gender === '女' ? '女' : '男',
        solarBirthDate: m.solar_birth_date,
        birthTimeIndex: Number(m.birth_time_index || 0),
        avatar: m.avatar || '🐉',
        role: m.role || 'member',
        createdAt: m.created_at,
      })),
    };
  } catch (err) {
    console.warn('[Supabase] Fetch account warning:', err);
    return null;
  }
}

/** Tìm Gia đình từ Supabase bằng Mã mời (Invite Code) khi người thân tham gia từ máy khác */
export async function fetchFamilyByInviteCodeFromSupabase(inviteCode: string): Promise<{
  family: FamilySpace;
  members: FamilyMember[];
} | null> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return null;

  try {
    const code = encodeURIComponent(inviteCode.trim().toUpperCase());
    const famRes = await fetch(
      `${cfg.url}/rest/v1/lnc_families?invite_code=eq.${code}&select=*&limit=1`,
      { headers: buildSupabaseHeaders(cfg) }
    );
    if (!famRes.ok) return null;
    const famRows = (await famRes.json()) as any[];
    if (!famRows.length) return null;

    const famRow = famRows[0];
    const famId = encodeURIComponent(famRow.id);
    const memRes = await fetch(
      `${cfg.url}/rest/v1/lnc_family_members?family_id=eq.${famId}&select=*`,
      { headers: buildSupabaseHeaders(cfg) }
    );
    const memRows = memRes.ok ? ((await memRes.json()) as any[]) : [];

    return {
      family: {
        id: famRow.id,
        name: famRow.name,
        inviteCode: famRow.invite_code,
        syncUrl: famRow.sync_url || '',
        createdAt: famRow.created_at,
      },
      members: memRows.map((m: any) => ({
        id: m.id,
        familyId: m.family_id,
        slotKey: m.slot_key || 'T',
        name: m.name,
        gender: m.gender === '女' ? '女' : '男',
        solarBirthDate: m.solar_birth_date,
        birthTimeIndex: Number(m.birth_time_index || 0),
        avatar: m.avatar || '🐉',
        role: m.role || 'member',
        createdAt: m.created_at,
      })),
    };
  } catch {
    return null;
  }
}
