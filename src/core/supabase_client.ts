// ============================================================================
// supabase_client.ts — HTTP Client thuần TypeScript cho Supabase Auth (/auth/v1),
// PostgREST (/rest/v1) & Edge Functions (/functions/v1) với tự động refresh JWT.
// Không import React.
// ============================================================================

import type { AccountRole, SupabaseAuthConfig } from './types';

/** Hằng kết nối mặc định của project Supabase `luunhatcac` (`awqzedkkgdyjfsdwmfgf`) */
export const DEFAULT_SUPABASE_URL = 'https://awqzedkkgdyjfsdwmfgf.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF3cXplZGtrZ2R5amZzZHdtZmdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1ODg0MjAsImV4cCI6MjExMjE2NDQyMH0.qHYuK-cLPbDnDyNzgionXJKco43tSoYiEpRmjoOLapQ';

export const SUPABASE_CFG_KEY = 'lnc4tl:supabase_auth_config_v1';

export interface SupabaseAuthUserPayload {
  id: string;
  email: string;
  roleFromAppMeta: AccountRole;
}

export interface SupabaseTokenBundle {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  /** Epoch giây UTC khi accessToken hết hạn */
  expiresAt: number;
  roleFromAppMeta: AccountRole;
}

export interface SupabaseHttpResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  isNetworkError?: boolean;
}

let activeTokenBundle: SupabaseTokenBundle | null = null;
let inflightRefreshPromise: Promise<SupabaseTokenBundle | null> | null = null;
const tokenListeners = new Set<(bundle: SupabaseTokenBundle | null) => void>();

function notifyTokenListeners(bundle: SupabaseTokenBundle | null): void {
  for (const fn of tokenListeners) {
    try {
      fn(bundle);
    } catch (err) {
      console.warn('[Supabase] Token listener error:', err);
    }
  }
}

/** Đọc cấu hình Supabase (mặc định trỏ vào project `luunhatcac` nếu chưa tuỳ chỉnh) */
export function getSupabaseConfig(): SupabaseAuthConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SUPABASE_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseAuthConfig>;
        const customUrl = (parsed.url || '').trim().replace(/\/+$/, '');
        const customKey = (parsed.anonKey || '').trim();
        if (customUrl && customKey && parsed.enabled !== false) {
          return {
            url: customUrl,
            anonKey: customKey,
            enabled: true,
            lastSyncedAt: parsed.lastSyncedAt,
          };
        }
      }
    }
  } catch {
    // ignore
  }

  const envUrl = ((import.meta as any).env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const envKey = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const url = envUrl || DEFAULT_SUPABASE_URL;
  const anonKey = envKey || DEFAULT_SUPABASE_ANON_KEY;

  return {
    url,
    anonKey,
    enabled: true,
  };
}

/** Lưu cấu hình Supabase (nếu để trống sẽ tự khôi phục về project mặc định `luunhatcac`) */
export function saveSupabaseConfig(cfg: SupabaseAuthConfig): SupabaseAuthConfig {
  const cleanUrl = (cfg.url || '').trim().replace(/\/+$/, '') || DEFAULT_SUPABASE_URL;
  const cleanKey = (cfg.anonKey || '').trim() || DEFAULT_SUPABASE_ANON_KEY;
  const normalized: SupabaseAuthConfig = {
    url: cleanUrl,
    anonKey: cleanKey,
    enabled: cfg.enabled !== false,
    lastSyncedAt: cfg.lastSyncedAt,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore
  }
  return normalized;
}

/** Đặt hoặc xoá bộ token phiên Supabase đang hoạt động trong bộ nhớ */
export function setSupabaseTokenBundle(bundle: SupabaseTokenBundle | null): void {
  activeTokenBundle = bundle ? { ...bundle } : null;
}

/** Lấy nhanh bộ token phiên Supabase hiện tại trong bộ nhớ */
export function getSupabaseTokenBundle(): SupabaseTokenBundle | null {
  return activeTokenBundle ? { ...activeTokenBundle } : null;
}

/** Đăng ký lắng nghe khi token được tự động làm mới ngầm */
export function subscribeSupabaseTokenChanges(
  listener: (bundle: SupabaseTokenBundle | null) => void
): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

/** Dịch các thông báo lỗi tiếng Anh của Supabase GoTrue sang tiếng Việt rõ ràng */
export function translateSupabaseAuthError(rawMessage: string, status?: number): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác thực. Vui lòng kiểm tra hộp thư (kể cả mục Spam) và bấm liên kết kích hoạt.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu phải có ít nhất 6 ký tự.';
  }
  if (lower.includes('new password should be different')) {
    return 'Mật khẩu mới phải khác với mật khẩu hiện tại.';
  }
  if (lower.includes('rate limit') || status === 429) {
    return 'Bạn thao tác quá nhanh. Vui lòng đợi ít phút rồi thử lại.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Địa chỉ Email không hợp lệ.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Không thể kết nối máy chủ xác thực. Vui lòng kiểm tra kết nối mạng.';
  }
  return msg || 'Xác thực không thành công. Vui lòng thử lại.';
}

function parseUserFromAuthPayload(rawUser: any, fallbackEmail = ''): SupabaseAuthUserPayload | null {
  if (!rawUser || typeof rawUser !== 'object' || !rawUser.id) return null;
  const appRole = rawUser?.app_metadata?.role === 'admin' ? 'admin' : 'user';
  return {
    id: String(rawUser.id),
    email: String(rawUser.email || fallbackEmail || '').trim().toLowerCase(),
    roleFromAppMeta: appRole,
  };
}

function parseTokenBundleFromAuthResponse(
  parsed: any,
  fallbackEmail = ''
): SupabaseTokenBundle | null {
  const accessToken = typeof parsed?.access_token === 'string' ? parsed.access_token.trim() : '';
  const refreshToken =
    typeof parsed?.refresh_token === 'string' ? parsed.refresh_token.trim() : '';
  const user = parseUserFromAuthPayload(parsed?.user, fallbackEmail);
  if (!accessToken || !refreshToken || !user) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof parsed?.expires_at === 'number' && parsed.expires_at > nowSec
      ? Math.floor(parsed.expires_at)
      : nowSec + (Number(parsed?.expires_in) || 3600);

  return {
    userId: user.id,
    email: user.email,
    accessToken,
    refreshToken,
    expiresAt,
    roleFromAppMeta: user.roleFromAppMeta,
  };
}

function extractAuthErrorMessage(parsed: any, fallbackText: string): string {
  if (!parsed || typeof parsed !== 'object') return fallbackText;
  return String(
    parsed.msg ||
      parsed.error_description ||
      parsed.message ||
      (typeof parsed.error === 'string' ? parsed.error : parsed.error?.message) ||
      fallbackText
  );
}

/** Đăng ký tài khoản mới bằng Email & Mật khẩu qua `POST /auth/v1/signup` */
export async function supabaseSignUpWithEmail(
  email: string,
  password: string
): Promise<
  | { kind: 'authenticated'; tokens: SupabaseTokenBundle }
  | { kind: 'confirmation_required'; userId?: string; email: string }
> {
  const cfg = getSupabaseConfig();
  const cleanEmail = email.trim().toLowerCase();
  const defaultDisplayName = cleanEmail.split('@')[0] || 'Người dùng';

  let res: Response;
  try {
    res = await fetch(`${cfg.url}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: cleanEmail,
        password,
        data: { display_name: defaultDisplayName },
      }),
    });
  } catch (err) {
    throw new Error(
      translateSupabaseAuthError(err instanceof Error ? err.message : String(err))
    );
  }

  const rawText = await res.text();
  let parsed: any = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status)
    );
  }

  // Khi bật Confirm Email và email đã đăng ký từ trước, GoTrue trả về mảng identities rỗng
  const userObj = parsed?.user ?? (parsed?.id ? parsed : null);
  if (userObj && Array.isArray(userObj.identities) && userObj.identities.length === 0) {
    throw new Error('Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.');
  }

  const tokens = parseTokenBundleFromAuthResponse(parsed, cleanEmail);
  if (tokens) {
    return { kind: 'authenticated', tokens };
  }

  return {
    kind: 'confirmation_required',
    userId: userObj?.id ? String(userObj.id) : undefined,
    email: cleanEmail,
  };
}

/** Đăng nhập Email & Mật khẩu qua `POST /auth/v1/token?grant_type=password` */
export async function supabaseSignInWithPassword(
  email: string,
  password: string
): Promise<SupabaseTokenBundle> {
  const cfg = getSupabaseConfig();
  const cleanEmail = email.trim().toLowerCase();

  let res: Response;
  try {
    res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: cleanEmail, password }),
    });
  } catch (err) {
    throw new Error(
      translateSupabaseAuthError(err instanceof Error ? err.message : String(err))
    );
  }

  const rawText = await res.text();
  let parsed: any = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status)
    );
  }

  const tokens = parseTokenBundleFromAuthResponse(parsed, cleanEmail);
  if (!tokens) {
    throw new Error('Phản hồi phiên đăng nhập từ máy chủ không hợp lệ.');
  }
  return tokens;
}

/** Làm mới bộ token qua `POST /auth/v1/token?grant_type=refresh_token` */
export async function supabaseRefreshAccessToken(
  refreshToken: string,
  fallbackEmail = ''
): Promise<{
  bundle: SupabaseTokenBundle | null;
  invalidGrant: boolean;
  isNetworkError: boolean;
}> {
  const cfg = getSupabaseConfig();
  if (!refreshToken) {
    return { bundle: null, invalidGrant: true, isNetworkError: false };
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    const rawText = await res.text();
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const invalidGrant = res.status === 400 || res.status === 401 || res.status === 403;
      return { bundle: null, invalidGrant, isNetworkError: false };
    }

    const bundle = parseTokenBundleFromAuthResponse(parsed, fallbackEmail);
    return { bundle, invalidGrant: !bundle, isNetworkError: false };
  } catch {
    return { bundle: null, invalidGrant: false, isNetworkError: true };
  }
}

/** Cập nhật mật khẩu mới cho tài khoản đang đăng nhập qua `PUT /auth/v1/user` */
export async function supabaseUpdateUserPassword(
  accessToken: string,
  newPassword: string
): Promise<void> {
  const cfg = getSupabaseConfig();
  let res: Response;
  try {
    res = await fetch(`${cfg.url}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: newPassword }),
    });
  } catch (err) {
    throw new Error(
      translateSupabaseAuthError(err instanceof Error ? err.message : String(err))
    );
  }

  const rawText = await res.text();
  if (!res.ok) {
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status)
    );
  }
}

/** Thu hồi phiên đăng nhập hiện tại trên Supabase (`POST /auth/v1/logout?scope=local`) */
export async function supabaseSignOut(accessToken?: string): Promise<void> {
  const token = accessToken || activeTokenBundle?.accessToken;
  setSupabaseTokenBundle(null);
  if (!token) return;

  const cfg = getSupabaseConfig();
  try {
    await fetch(`${cfg.url}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Bỏ qua lỗi mạng khi đăng xuất cục bộ
  }
}

/**
 * Lấy `access_token` hợp lệ của phiên hiện tại; tự động refresh (có deduplicate chống đụng độ)
 * khi token sắp hết hạn trong vòng < 60 giây hoặc khi truyền `forceRefresh = true`.
 */
export async function getValidSupabaseAccessToken(forceRefresh = false): Promise<string | null> {
  const current = activeTokenBundle;
  if (!current) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceRefresh && current.accessToken && current.expiresAt - nowSec >= 60) {
    return current.accessToken;
  }

  if (!current.refreshToken) {
    return current.accessToken || null;
  }

  if (!inflightRefreshPromise) {
    const refreshTok = current.refreshToken;
    const emailFallback = current.email;
    inflightRefreshPromise = (async () => {
      const result = await supabaseRefreshAccessToken(refreshTok, emailFallback);
      if (result.bundle) {
        activeTokenBundle = result.bundle;
        notifyTokenListeners(result.bundle);
        return result.bundle;
      }
      if (result.invalidGrant) {
        activeTokenBundle = null;
        notifyTokenListeners(null);
        return null;
      }
      // Lỗi mạng tạm thời: giữ nguyên bundle cũ để thử lại sau
      return activeTokenBundle;
    })().finally(() => {
      inflightRefreshPromise = null;
    });
  }

  const refreshed = await inflightRefreshPromise;
  return refreshed?.accessToken || null;
}

/** Gọi Supabase PostgREST (`/rest/v1/<path>`) kèm user JWT và tự retry 1 lần nếu token vừa hết hạn */
export async function callSupabaseRest<T = any>(
  pathAndQuery: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
    accessToken?: string;
    _retried401?: boolean;
  }
): Promise<SupabaseHttpResult<T>> {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
    return { ok: false, status: 0, data: null, error: 'Supabase Cloud đang tắt.' };
  }

  const cleanPath = pathAndQuery.replace(/^\/+/, '');
  const method = options?.method || 'GET';
  const token = options?.accessToken ?? (await getValidSupabaseAccessToken(false));

  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${token || cfg.anonKey}`,
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.prefer) {
    headers['Prefer'] = options.prefer;
  }

  try {
    const res = await fetch(`${cfg.url}/rest/v1/${cleanPath}`, {
      method,
      headers,
      ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

    if (
      res.status === 401 &&
      !options?.accessToken &&
      !options?._retried401 &&
      activeTokenBundle?.refreshToken
    ) {
      const freshToken = await getValidSupabaseAccessToken(true);
      if (freshToken) {
        return callSupabaseRest<T>(cleanPath, {
          ...options,
          accessToken: freshToken,
          _retried401: true,
        });
      }
    }

    const rawText = await res.text();
    let parsed: any = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    }

    if (!res.ok) {
      const errMsg =
        typeof parsed === 'object' && parsed
          ? String(parsed.message || parsed.error || parsed.details || `HTTP ${res.status}`)
          : `HTTP ${res.status}`;
      return { ok: false, status: res.status, data: null, error: errMsg };
    }

    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      isNetworkError: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Gọi Supabase Edge Function (`/functions/v1/<slug>`) kèm JWT của phiên đăng nhập hiện tại */
export async function callSupabaseEdgeFunction<T = any>(
  slug: string,
  body?: unknown,
  options?: {
    method?: 'POST' | 'GET';
    accessToken?: string;
    _retried401?: boolean;
  }
): Promise<SupabaseHttpResult<T>> {
  const cfg = getSupabaseConfig();
  const token = options?.accessToken ?? (await getValidSupabaseAccessToken(false));
  if (!token) {
    return {
      ok: false,
      status: 401,
      data: null,
      error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  const method = options?.method || 'POST';
  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  try {
    const res = await fetch(`${cfg.url}/functions/v1/${slug.replace(/^\/+/, '')}`, {
      method,
      headers,
      ...(method !== 'GET' ? { body: JSON.stringify(body ?? {}) } : {}),
    });

    if (
      res.status === 401 &&
      !options?.accessToken &&
      !options?._retried401 &&
      activeTokenBundle?.refreshToken
    ) {
      const freshToken = await getValidSupabaseAccessToken(true);
      if (freshToken) {
        return callSupabaseEdgeFunction<T>(slug, body, {
          ...options,
          accessToken: freshToken,
          _retried401: true,
        });
      }
    }

    const rawText = await res.text();
    let parsed: any = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const errMsg =
        (parsed && typeof parsed === 'object' && (parsed.error || parsed.message)) ||
        rawText.slice(0, 300) ||
        `Edge Function ${slug} trả lỗi HTTP ${res.status}.`;
      return {
        ok: false,
        status: res.status,
        data: parsed as T | null,
        error: String(errMsg),
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed as T,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      isNetworkError: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
