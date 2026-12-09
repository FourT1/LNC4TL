// ============================================================================
// db/auth_recovery.ts — Quên mật khẩu: gửi OTP, xác thực OTP & đặt mật khẩu mới
// ============================================================================

import {
  normalizeAccountRole,
  normalizeEmail,
  supabaseRequestPasswordRecovery,
  supabaseUpdateUserPassword,
  supabaseVerifyEmailOtp,
  validateEmail,
  validateOtpToken,
  validatePassword,
  type SupabaseTokenBundle,
} from '../../core/auth';
import type { AuthSession, RecoveryOtpSession } from '../../core/types';
import { hydrateAuthenticatedAccount } from './auth_hydrate';

/**
 * Yêu cầu gửi mã OTP 6 chữ số đặt lại mật khẩu (`POST /auth/v1/recover`).
 * Chống dò email: nếu tài khoản không tồn tại vẫn hoàn tất êm, chỉ báo lỗi khi mất mạng hoặc cooldown 60s.
 */
export async function requestPasswordRecoveryOtp(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  await supabaseRequestPasswordRecovery(cleanEmail);
}

/**
 * Xác thực mã OTP 6 chữ số cho luồng Quên mật khẩu (`POST /auth/v1/verify` với `type: 'recovery'`).
 * Chỉ trả về `RecoveryOtpSession` tạm trong bộ nhớ (CHƯA lưu `auth_session` chính cho tới khi đặt mật khẩu mới).
 */
export async function verifyRecoveryOtp(params: {
  email: string;
  token: string;
}): Promise<RecoveryOtpSession> {
  const cleanEmail = normalizeEmail(params.email);
  const emailErr = validateEmail(cleanEmail);
  if (emailErr) throw new Error(emailErr);

  const cleanToken = (params.token || '').trim();
  const otpErr = validateOtpToken(cleanToken);
  if (otpErr) throw new Error(otpErr);

  const { tokens, expiresIn } = await supabaseVerifyEmailOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'recovery',
  });

  return {
    email: tokens.email || cleanEmail,
    userId: tokens.userId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn,
    roleFromAppMeta: tokens.roleFromAppMeta,
  };
}

/**
 * Hoàn tất đặt lại mật khẩu mới bằng `RecoveryOtpSession` (`PUT /auth/v1/user`),
 * sau đó kích hoạt & lưu phiên đăng nhập đầy đủ (`AuthSession`, `profiles_cache`, `ProfileStore`) để vào thẳng app.
 */
export async function completePasswordResetWithRecovery(params: {
  recovery: RecoveryOtpSession;
  newPassword: string;
  rememberMe?: boolean;
}): Promise<AuthSession> {
  const { recovery, newPassword } = params;
  if (!recovery || !recovery.accessToken || !recovery.userId) {
    throw new Error('Phiên đặt lại mật khẩu đã hết hạn. Vui lòng xác thực lại mã OTP 6 số.');
  }

  const passwordErr = validatePassword(newPassword);
  if (passwordErr) throw new Error(passwordErr);

  await supabaseUpdateUserPassword(recovery.accessToken, newPassword);

  // Hạn token = thời điểm hiện tại (giây) + expiresIn (mặc định 3600 giây)
  const nowSec = Math.floor(Date.now() / 1000);
  const bundle: SupabaseTokenBundle = {
    userId: recovery.userId,
    email: normalizeEmail(recovery.email),
    accessToken: recovery.accessToken,
    refreshToken: recovery.refreshToken,
    expiresAt: nowSec + (Number(recovery.expiresIn) || 3600),
    roleFromAppMeta: normalizeAccountRole(recovery.roleFromAppMeta),
  };

  return hydrateAuthenticatedAccount(bundle, params.rememberMe ?? true);
}
