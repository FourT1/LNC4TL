// ============================================================================
// supabase/index.ts — Barrel của client Supabase thuần TypeScript.
// Chỉ export API công khai (giống `core/supabase_client.ts` cũ).
// ============================================================================

export type { SupabaseAuthUserPayload, SupabaseTokenBundle, SupabaseHttpResult } from './types';
export {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  SUPABASE_CFG_KEY,
  getSupabaseConfig,
  saveSupabaseConfig,
} from './config';
export {
  setSupabaseTokenBundle,
  getSupabaseTokenBundle,
  subscribeSupabaseTokenChanges,
} from './session';
export { isEmailNotConfirmedError, translateSupabaseAuthError } from './auth_errors';
export {
  supabaseSignUpWithEmail,
  supabaseSignInWithPassword,
  supabaseVerifyEmailOtp,
  supabaseResendSignupOtp,
  supabaseRequestPasswordRecovery,
  supabaseRefreshAccessToken,
  supabaseUpdateUserPassword,
  supabaseSignOut,
} from './gotrue';
export { getValidSupabaseAccessToken } from './access_token';
export { callSupabaseRest } from './rest';
export { callSupabaseEdgeFunction } from './functions';
