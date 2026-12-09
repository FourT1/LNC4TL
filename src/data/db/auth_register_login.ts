// ============================================================================
// db/auth_register_login.ts — Đăng ký, đăng nhập Email & xác thực OTP kích hoạt tài khoản
// ============================================================================

import {
  normalizeEmail,
  supabaseResendSignupOtp,
  supabaseSignInWithPassword,
  supabaseSignUpWithEmail,
  supabaseVerifyEmailOtp,
  validateEmail,
  validateOtpToken,
  validatePassword,
} from '../../core/auth';
import type { AuthSession, EmailRegisterResult } from '../../core/types';
import { hydrateAuthenticatedAccount } from './auth_hydrate';

/**
 * Đăng ký tài khoản cá nhân bằng Email & Mật khẩu qua Supabase Auth.
 * Hỗ trợ cả 2 chế độ:
 * - Tắt Confirm Email: trả `{ status: 'authenticated', session }` vào thẳng ứng dụng.
 * - Bật Confirm Email: trả `{ status: 'email_confirmation_required', email }` để người dùng xác thực hộp thư.
 */
export async function registerWithEmail(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<EmailRegisterResult> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const passwordErr = validatePassword(params.password);
  if (passwordErr) throw new Error(passwordErr);

  const rememberMe = params.rememberMe ?? true;
  const signUpRes = await supabaseSignUpWithEmail(email, params.password);

  if (signUpRes.kind === 'authenticated') {
    const session = await hydrateAuthenticatedAccount(signUpRes.tokens, rememberMe);
    return { status: 'authenticated', session };
  }

  return {
    status: 'email_confirmation_required',
    email: signUpRes.email,
  };
}

/**
 * Đăng nhập tài khoản cá nhân bằng Email & Mật khẩu qua Supabase Auth.
 * Tự động tải hồ sơ & vai trò (`admin` / `user`) mới nhất từ `public.profiles` và đồng bộ dữ liệu về máy.
 */
export async function loginWithEmail(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  if (!params.password) {
    throw new Error('Vui lòng nhập mật khẩu.');
  }

  const rememberMe = params.rememberMe ?? true;
  const tokens = await supabaseSignInWithPassword(email, params.password);
  return hydrateAuthenticatedAccount(tokens, rememberMe);
}

/**
 * Xác thực mã OTP 6 chữ số kích hoạt tài khoản đăng ký (`POST /auth/v1/verify` với `type: 'signup'`).
 * Sau khi xác thực thành công sẽ nạp/tạo `profiles`, lưu phiên đăng nhập và đồng bộ dữ liệu ngay.
 */
export async function verifySignupOtp(params: {
  email: string;
  token: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const email = normalizeEmail(params.email);
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const cleanToken = (params.token || '').trim();
  const otpErr = validateOtpToken(cleanToken);
  if (otpErr) throw new Error(otpErr);

  const { tokens } = await supabaseVerifyEmailOtp({
    email,
    token: cleanToken,
    type: 'signup',
  });
  return hydrateAuthenticatedAccount(tokens, params.rememberMe ?? true);
}

/** Gửi lại mã OTP 6 chữ số xác thực tài khoản đăng ký (`POST /auth/v1/resend` với `type: 'signup'`). */
export async function resendSignupOtp(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  await supabaseResendSignupOtp(cleanEmail);
}

/** Bí danh tương thích tạm cho các lời gọi đăng ký cũ */
export async function registerPersonalAccount(params: {
  email?: string;
  username?: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const res = await registerWithEmail({
    email: params.email || params.username || '',
    password: params.password,
    rememberMe: params.rememberMe,
  });
  if (res.status === 'authenticated') {
    return res.session;
  }
  throw new Error(
    `Đã gửi email xác thực tới ${res.email}. Vui lòng mở hộp thư bấm liên kết kích hoạt rồi đăng nhập.`
  );
}

/** Bí danh tương thích tạm cho các lời gọi đăng nhập cũ */
export async function loginWithPassword(params: {
  email?: string;
  username?: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  return loginWithEmail({
    email: params.email || params.username || '',
    password: params.password,
    rememberMe: params.rememberMe,
  });
}

export async function loginWithCredentials(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthSession> {
  return loginWithEmail({ email, password, rememberMe });
}
