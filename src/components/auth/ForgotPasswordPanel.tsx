import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from 'lucide-react';
import type { AuthSession, RecoveryOtpSession } from '../../core/types';
import { normalizeEmail, validateEmail, validatePassword } from '../../core/auth';
import {
  completePasswordResetWithRecovery,
  requestPasswordRecoveryOtp,
  verifyRecoveryOtp,
} from '../../data/db';
import OtpVerifyPanel from './OtpVerifyPanel';

export interface ForgotPasswordPanelProps {
  initialEmail?: string;
  rememberMe: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onAuthenticated: (session: AuthSession) => void;
  onBackToLogin: (prefillEmail?: string) => void;
}

type ForgotStep = 'request_email' | 'verify_otp' | 'reset_password';

const NEUTRAL_RECOVERY_NOTICE =
  'Nếu email đã đăng ký, mã OTP 6 số đã được gửi tới hộp thư của bạn.';

/**
 * Luồng Quên mật khẩu 3 bước qua mã OTP 6 chữ số:
 * (1) Nhập Email gửi yêu cầu -> (2) Xác thực OTP 6 số -> (3) Đặt mật khẩu mới & tự đăng nhập vào ứng dụng.
 */
const ForgotPasswordPanel: React.FC<ForgotPasswordPanelProps> = ({
  initialEmail = '',
  rememberMe,
  busy,
  onBusyChange,
  onAuthenticated,
  onBackToLogin,
}) => {
  const [step, setStep] = useState<ForgotStep>('request_email');
  const [email, setEmail] = useState(initialEmail);
  const [recoverySession, setRecoverySession] = useState<RecoveryOtpSession | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = normalizeEmail(email);
    const emailErr = validateEmail(cleanEmail);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }

    onBusyChange(true);
    try {
      await requestPasswordRecoveryOtp(cleanEmail);
      setEmail(cleanEmail);
      setStep('verify_otp');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      onBusyChange(false);
    }
  };

  const handleVerifyOtp = async (token: string) => {
    onBusyChange(true);
    try {
      const rec = await verifyRecoveryOtp({ email, token });
      setRecoverySession(rec);
      setErrorMsg(null);
      setStep('reset_password');
    } finally {
      onBusyChange(false);
    }
  };

  const handleResendOtp = async () => {
    await requestPasswordRecoveryOtp(email);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!recoverySession) {
      setErrorMsg('Phiên khôi phục mật khẩu không còn hiệu lực. Vui lòng xác thực lại mã OTP.');
      setStep('verify_otp');
      return;
    }

    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      setErrorMsg(pwErr);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu mới nhập lại chưa khớp.');
      return;
    }

    onBusyChange(true);
    try {
      const session = await completePasswordResetWithRecovery({
        recovery: recoverySession,
        newPassword,
        rememberMe,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      onBusyChange(false);
    }
  };

  if (step === 'verify_otp') {
    return (
      <OtpVerifyPanel
        purpose="recovery"
        email={email}
        busy={busy}
        initialCooldownSec={60}
        infoBanner={NEUTRAL_RECOVERY_NOTICE}
        onVerifyCode={handleVerifyOtp}
        onResendCode={handleResendOtp}
        onBack={() => {
          setErrorMsg(null);
          setStep('request_email');
        }}
        backLabel="Đổi email / Quay lại"
      />
    );
  }

  if (step === 'reset_password') {
    return (
      <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2 leading-relaxed">
          <CheckCircle2
            className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            Đã xác thực mã OTP cho <strong>{recoverySession?.email || email}</strong>. Vui lòng đặt mật khẩu mới để vào ngay Lưu Nhật Các.
          </span>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Mật khẩu mới *
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="input-field pl-10 pr-10 text-sm"
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300 transition-colors focus-ring rounded"
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Nhập lại mật khẩu mới *
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="input-field pl-10 text-sm"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50 focus-ring"
        >
          {busy ? 'Đang lưu mật khẩu mới...' : 'Đặt Mật Khẩu Mới & Vào Lưu Nhật Các'}
        </button>

        <div className="pt-2 border-t border-slate-800/80 text-center">
          <button
            type="button"
            onClick={() => onBackToLogin(email)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors focus-ring rounded px-2 py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Quay lại đăng nhập</span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestOtp} className="space-y-4">
      <div className="p-3.5 rounded-xl bg-[#131722] border border-slate-800 space-y-1">
        <h3 className="text-xs font-bold text-amber-300 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Khôi phục mật khẩu qua mã OTP 6 số</span>
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Nhập địa chỉ Email tài khoản của bạn. Hệ thống sẽ gửi mã OTP 6 chữ số có hiệu lực trong 10 phút tới hộp thư để đặt lại mật khẩu.
        </p>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">
          Email nhận mã khôi phục
        </label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Nhập địa chỉ email của bạn"
            className="input-field pl-10 text-sm"
            autoFocus
            required
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50 focus-ring"
      >
        {busy ? 'Đang gửi mã xác thực...' : 'Gửi mã xác thực'}
      </button>

      <div className="pt-2 border-t border-slate-800/80 text-center">
        <button
          type="button"
          onClick={() => onBackToLogin(email)}
          disabled={busy}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors focus-ring rounded px-2 py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Quay lại đăng nhập</span>
        </button>
      </div>
    </form>
  );
};

export default ForgotPasswordPanel;
