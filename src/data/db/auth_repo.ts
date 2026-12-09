// ============================================================================
// db/auth_repo.ts — Entry re-export: Xác thực Email Supabase, Đồng bộ `role` Admin/User & Hồ sơ
// Mã nguồn đã tách theo trách nhiệm:
// - auth_session_store.ts  : bộ đệm `profiles_cache` & lưu phiên `auth_session` (nội bộ)
// - auth_hydrate.ts        : nạp hồ sơ sau xác thực & đồng bộ dữ liệu người dùng
// - auth_register_login.ts : đăng ký / đăng nhập / OTP kích hoạt
// - auth_recovery.ts       : quên mật khẩu (OTP recovery)
// - auth_session.ts        : khôi phục phiên, hồ sơ hiện hành, đăng xuất
// - auth_profile.ts        : cập nhật hồ sơ sinh & đổi mật khẩu
// ============================================================================

export { EMAIL_NOT_CONFIRMED_CODE, isEmailNotConfirmedError } from '../../core/auth';

export { syncUserDataFromSupabase, syncAllUserDataFromSupabase } from './auth_hydrate';

export {
  registerWithEmail,
  loginWithEmail,
  verifySignupOtp,
  resendSignupOtp,
  registerPersonalAccount,
  loginWithPassword,
  loginWithCredentials,
} from './auth_register_login';

export {
  requestPasswordRecoveryOtp,
  verifyRecoveryOtp,
  completePasswordResetWithRecovery,
} from './auth_recovery';

export {
  getCurrentAuthSession,
  getCurrentPersonalProfile,
  logoutAuthSession,
} from './auth_session';

export {
  updatePersonalProfile,
  changeCurrentAccountPassword,
  changeAccountPassword,
} from './auth_profile';
