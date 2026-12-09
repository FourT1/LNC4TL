// ============================================================================
// supabase/gotrue.ts — Supabase Auth (GoTrue `/auth/v1`): đăng ký, đăng nhập,
// OTP 6 số, khôi phục / đổi mật khẩu, làm mới token, đăng xuất. Không import React.
// ============================================================================

import { EMAIL_NOT_CONFIRMED_CODE, type SupabaseAuthConfig } from '../types';
import {
  extractAuthErrorCode,
  extractAuthErrorMessage,
  translateSupabaseAuthError,
} from './auth_errors';
import { parseTokenBundleFromAuthResponse } from './auth_payload';
import { getSupabaseConfig } from './config';
import { parseJsonOrNull, supabaseFetch, supabaseJsonHeaders } from './http';
import { peekActiveTokenBundle, setSupabaseTokenBundle } from './session';
import type { SupabaseTokenBundle } from './types';

/**
 * Gửi yêu cầu JSON tới `/auth/v1/<path>`; lỗi mạng được dịch sang tiếng Việt rồi ném `Error`.
 * `bearerToken` mặc định là anon key.
 */
async function sendGotrueRequest(
  cfg: SupabaseAuthConfig,
  pathAndQuery: string,
  method: 'POST' | 'PUT',
  body: unknown,
  bearerToken?: string
): Promise<Response> {
  try {
    return await supabaseFetch(`${cfg.url}/auth/v1/${pathAndQuery}`, {
      method,
      headers: supabaseJsonHeaders(cfg, bearerToken),
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(
      translateSupabaseAuthError(err instanceof Error ? err.message : String(err))
    );
  }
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

  const res = await sendGotrueRequest(cfg, 'signup', 'POST', {
    email: cleanEmail,
    password,
    data: { display_name: defaultDisplayName },
  });

  const rawText = await res.text();
  const parsed = parseJsonOrNull(rawText);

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

  const res = await sendGotrueRequest(cfg, 'token?grant_type=password', 'POST', {
    email: cleanEmail,
    password,
  });

  const rawText = await res.text();
  const parsed = parseJsonOrNull(rawText);

  if (!res.ok) {
    const rawErrMsg = extractAuthErrorMessage(parsed, rawText);
    const errCode = extractAuthErrorCode(parsed);
    if (errCode === 'email_not_confirmed' || /email.*not.*confirmed/i.test(rawErrMsg)) {
      const notConfirmedErr = new Error(
        'Tài khoản chưa được xác thực email. Vui lòng nhập mã OTP 6 số đã gửi tới hộp thư của bạn.'
      );
      (notConfirmedErr as any).code = EMAIL_NOT_CONFIRMED_CODE;
      throw notConfirmedErr;
    }
    throw new Error(translateSupabaseAuthError(rawErrMsg, res.status, errCode));
  }

  const tokens = parseTokenBundleFromAuthResponse(parsed, cleanEmail);
  if (!tokens) {
    throw new Error('Phản hồi phiên đăng nhập từ máy chủ không hợp lệ.');
  }
  return tokens;
}

/** Xác thực mã OTP 6 chữ số cho Đăng ký (`type: 'signup'`) hoặc Khôi phục mật khẩu (`type: 'recovery'`) */
export async function supabaseVerifyEmailOtp(params: {
  email: string;
  token: string;
  type: 'signup' | 'recovery';
}): Promise<{ tokens: SupabaseTokenBundle; expiresIn: number }> {
  const cfg = getSupabaseConfig();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanToken = params.token.trim();

  const res = await sendGotrueRequest(cfg, 'verify', 'POST', {
    type: params.type,
    email: cleanEmail,
    token: cleanToken,
  });

  const rawText = await res.text();
  const parsed = parseJsonOrNull(rawText);

  if (!res.ok) {
    const errCode = extractAuthErrorCode(parsed);
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status, errCode)
    );
  }

  const tokens = parseTokenBundleFromAuthResponse(parsed, cleanEmail);
  if (!tokens) {
    throw new Error('Phản hồi xác thực mã OTP từ máy chủ không hợp lệ.');
  }
  const expiresIn = Number(parsed?.expires_in) || 3600;
  return { tokens, expiresIn };
}

/** Gửi lại mã OTP 6 chữ số kích hoạt tài khoản đăng ký qua `POST /auth/v1/resend` */
export async function supabaseResendSignupOtp(email: string): Promise<void> {
  const cfg = getSupabaseConfig();
  const cleanEmail = email.trim().toLowerCase();

  const res = await sendGotrueRequest(cfg, 'resend', 'POST', {
    type: 'signup',
    email: cleanEmail,
  });

  const rawText = await res.text();
  if (!res.ok) {
    const parsed = parseJsonOrNull(rawText);
    const errCode = extractAuthErrorCode(parsed);
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status, errCode)
    );
  }
}

/**
 * Yêu cầu gửi mã OTP 6 chữ số khôi phục mật khẩu qua `POST /auth/v1/recover`.
 * Chống dò email: nếu lỗi do không tồn tại tài khoản thì hoàn tất êm; chỉ ném lỗi khi mất mạng,
 * bị giới hạn tốc độ gửi 60 giây hoặc lỗi máy chủ.
 */
export async function supabaseRequestPasswordRecovery(email: string): Promise<void> {
  const cfg = getSupabaseConfig();
  const cleanEmail = email.trim().toLowerCase();

  const res = await sendGotrueRequest(cfg, 'recover', 'POST', { email: cleanEmail });

  if (res.ok) return;

  const rawText = await res.text();
  const parsed = parseJsonOrNull(rawText);

  const rawErrMsg = extractAuthErrorMessage(parsed, rawText);
  const errCode = extractAuthErrorCode(parsed);

  if (
    errCode === 'user_not_found' ||
    res.status === 404 ||
    /user.*not.*found|no user found|unable to find user/i.test(rawErrMsg)
  ) {
    // Hoàn tất êm để không lộ email đã đăng ký hay chưa
    return;
  }

  throw new Error(translateSupabaseAuthError(rawErrMsg, res.status, errCode));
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
    const res = await supabaseFetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: supabaseJsonHeaders(cfg),
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    const rawText = await res.text();
    const parsed = parseJsonOrNull(rawText);

    if (!res.ok) {
      // 400/401/403 = refresh token bị thu hồi / hết hạn → phải đăng nhập lại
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
  const res = await sendGotrueRequest(cfg, 'user', 'PUT', { password: newPassword }, accessToken);

  const rawText = await res.text();
  if (!res.ok) {
    const parsed = parseJsonOrNull(rawText);
    throw new Error(
      translateSupabaseAuthError(extractAuthErrorMessage(parsed, rawText), res.status)
    );
  }
}

/** Thu hồi phiên đăng nhập hiện tại trên Supabase (`POST /auth/v1/logout?scope=local`) */
export async function supabaseSignOut(accessToken?: string): Promise<void> {
  const token = accessToken || peekActiveTokenBundle()?.accessToken;
  setSupabaseTokenBundle(null);
  if (!token) return;

  const cfg = getSupabaseConfig();
  try {
    await supabaseFetch(`${cfg.url}/auth/v1/logout?scope=local`, {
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
