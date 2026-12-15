import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { isAndroidRuntime } from '../../core/shared/runtime';

export interface RegisterAccountPanelProps {
  regEmail: string;
  onRegEmailChange: (val: string) => void;
  regPassword: string;
  onRegPasswordChange: (val: string) => void;
  regConfirmPassword: string;
  onRegConfirmPasswordChange: (val: string) => void;
  rememberMe: boolean;
  onRememberMeChange: (val: boolean) => void;
  busy: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onSwitchToLogin?: () => void;
}

/**
 * Form Đăng ký tài khoản cá nhân bằng Email & Mật khẩu qua Supabase Auth.
 */
const RegisterAccountPanel: React.FC<RegisterAccountPanelProps> = ({
  regEmail,
  onRegEmailChange,
  regPassword,
  onRegPasswordChange,
  regConfirmPassword,
  onRegConfirmPasswordChange,
  rememberMe,
  onRememberMeChange,
  busy,
  onSubmit,
  onSwitchToLogin,
}) => {
  const [showRegPassword, setShowRegPassword] = useState(false);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">Email *</label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="email"
            autoComplete="email"
            value={regEmail}
            onChange={(e) => onRegEmailChange(e.target.value)}
            placeholder="Nhập địa chỉ email của bạn (VD: ten.ban@gmail.com)"
            className="input-field min-h-[44px] pl-10 text-base md:text-sm"
            autoFocus={!isAndroidRuntime()}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Mật khẩu *</label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type={showRegPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={regPassword}
              onChange={(e) => onRegPasswordChange(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="input-field min-h-[44px] pl-10 pr-11 text-base md:text-sm"
              required
            />
            <button
              type="button"
              onClick={() => setShowRegPassword((prev) => !prev)}
              className="absolute right-1 md:right-2.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1 text-slate-400 hover:text-amber-300 transition-colors focus-ring rounded inline-flex items-center justify-center"
              title={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              tabIndex={-1}
            >
              {showRegPassword ? (
                <EyeOff className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Nhập lại mật khẩu *
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type={showRegPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={regConfirmPassword}
              onChange={(e) => onRegConfirmPasswordChange(e.target.value)}
              placeholder="Nhập lại mật khẩu"
              className="input-field min-h-[44px] pl-10 text-base md:text-sm"
              required
            />
          </div>
        </div>
      </div>

      <label className="min-h-[44px] md:min-h-0 inline-flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => onRememberMeChange(e.target.checked)}
          className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/40"
        />
        <span className="text-xs font-medium text-amber-300">
          Ghi nhớ đăng nhập trên thiết bị này
        </span>
      </label>

      <div className="p-3 rounded-xl bg-[#131722] border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
        <Sparkles
          className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p>
          Thông tin ngày giờ sinh sẽ được nhập nhanh ngay khi bạn mở các tính năng Tử Vi hoặc Trạch Nhật, đồng thời tự động đồng bộ qua tài khoản Email của bạn.
        </p>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[48px] py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50 focus-ring inline-flex items-center justify-center"
      >
        {busy ? 'Đang tạo tài khoản...' : 'Tạo Tài Khoản & Vào Lưu Nhật Các'}
      </button>

      {onSwitchToLogin && (
        <div className="pt-2 border-t border-slate-800/80 text-center text-xs text-slate-400">
          Đã có tài khoản?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-amber-300 hover:text-amber-200 font-semibold underline"
          >
            Đăng nhập ngay
          </button>
        </div>
      )}
    </form>
  );
};

export default RegisterAccountPanel;
