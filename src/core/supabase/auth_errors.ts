// ============================================================================
// supabase/auth_errors.ts — Nhận diện & dịch lỗi Supabase GoTrue sang tiếng Việt.
// Không import React.
// ============================================================================

import { EMAIL_NOT_CONFIRMED_CODE } from '../types';

/** Kiểm tra đối tượng lỗi có phải lỗi tài khoản chưa xác thực OTP Email hay không */
export function isEmailNotConfirmedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if ((err as any).code === EMAIL_NOT_CONFIRMED_CODE) return true;
  const msg = typeof (err as any).message === 'string' ? (err as any).message : '';
  return /email.*not.*confirmed|chưa được xác thực email/i.test(msg);
}

/** Dịch các thông báo lỗi tiếng Anh của Supabase GoTrue sang tiếng Việt rõ ràng */
export function translateSupabaseAuthError(
  rawMessage: string,
  status?: number,
  errorCode?: string
): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();
  const code = (errorCode || '').trim().toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Tài khoản chưa được xác thực email. Vui lòng nhập mã OTP 6 số đã gửi tới hộp thư của bạn.';
  }
  if (
    code === 'otp_expired' ||
    code === 'otp_disabled' ||
    /token has expired or is invalid|otp.*expired|invalid.*otp|token.*invalid/i.test(lower)
  ) {
    return 'Mã OTP 6 số không chính xác hoặc đã hết hạn (hiệu lực 10 phút). Vui lòng kiểm tra lại hoặc bấm Gửi lại mã.';
  }
  const waitSecMatch = /only request this after\s+(\d+)\s+second/i.exec(msg);
  if (waitSecMatch) {
    return `Vui lòng đợi ${waitSecMatch[1]} giây trước khi yêu cầu gửi lại mã OTP.`;
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    status === 429
  ) {
    return 'Bạn vừa yêu cầu gửi mã gần đây. Vui lòng đợi khoảng 60 giây rồi thử lại.';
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
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Địa chỉ Email không hợp lệ.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Không thể kết nối máy chủ xác thực. Vui lòng kiểm tra kết nối mạng.';
  }
  return msg || 'Xác thực không thành công. Vui lòng thử lại.';
}

/** Lấy thông điệp lỗi thô từ thân JSON của GoTrue (ưu tiên msg → error_description → message → error) */
export function extractAuthErrorMessage(parsed: any, fallbackText: string): string {
  if (!parsed || typeof parsed !== 'object') return fallbackText;
  return String(
    parsed.msg ||
      parsed.error_description ||
      parsed.message ||
      (typeof parsed.error === 'string' ? parsed.error : parsed.error?.message) ||
      fallbackText
  );
}

/** Lấy mã lỗi `error_code` của GoTrue (chuỗi rỗng nếu không có) */
export function extractAuthErrorCode(parsed: any): string {
  return typeof parsed?.error_code === 'string' ? parsed.error_code : '';
}
