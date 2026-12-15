import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Trash2 } from 'lucide-react';
import type { RememberedAccount } from '../../core/types';
import { isAndroidRuntime } from '../../core/shared/runtime';

export interface LoginFormPanelProps {
  rememberedList: RememberedAccount[];
  loginEmail: string;
  onLoginEmailChange: (val: string) => void;
  loginPassword: string;
  onLoginPasswordChange: (val: string) => void;
  rememberMe: boolean;
  onRememberMeChange: (val: boolean) => void;
  busy: boolean;
  onSelectRemembered: (acc: RememberedAccount) => void;
  onRemoveRemembered: (email: string, e: React.MouseEvent) => void;
  onSubmit: (e: React.FormEvent) => void;
  onSwitchToRegister: () => void;
  onForgotPassword: () => void;
}

/** Form Đăng nhập bằng Email & danh sách tài khoản cá nhân đã ghi nhớ trên thiết bị */
const LoginFormPanel: React.FC<LoginFormPanelProps> = ({
  rememberedList,
  loginEmail,
  onLoginEmailChange,
  loginPassword,
  onLoginPasswordChange,
  rememberMe,
  onRememberMeChange,
  busy,
  onSelectRemembered,
  onRemoveRemembered,
  onSubmit,
  onSwitchToRegister,
  onForgotPassword,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {rememberedList.length > 0 && (
        <div>
          <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-2">
            Tài khoản đã lưu trên thiết bị này
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {rememberedList.map((item) => {
              const itemEmail = item.email || item.username || '';
              const isSelected =
                Boolean(itemEmail) &&
                loginEmail.trim().toLowerCase() === itemEmail.toLowerCase();
              return (
                <div
                  key={item.accountId || itemEmail}
                  onClick={() => onSelectRemembered(item)}
                  className={`cursor-pointer p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                      : 'bg-[#131722] border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{item.avatar || '🐉'}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                        {item.displayName || itemEmail}
                      </p>
                      <p className="text-[11px] md:text-[10px] text-slate-400 truncate leading-normal py-[0.08em]">
                        {itemEmail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => onRemoveRemembered(itemEmail, e)}
                    title="Quên tài khoản này"
                    aria-label={`Quên tài khoản ${itemEmail}`}
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded-md text-slate-500 hover:text-red-400 transition-colors focus-ring shrink-0 inline-flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="email"
            autoComplete="email"
            value={loginEmail}
            onChange={(e) => onLoginEmailChange(e.target.value)}
            placeholder="Nhập địa chỉ email của bạn"
            className="input-field min-h-[44px] pl-10 text-base md:text-sm"
            autoFocus={!isAndroidRuntime()}
            required
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-medium text-slate-300">Mật khẩu</label>
          <button
            type="button"
            onClick={onForgotPassword}
            className="min-h-[36px] max-md:py-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors focus-ring rounded px-1 inline-flex items-center"
          >
            Quên mật khẩu?
          </button>
        </div>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={loginPassword}
            onChange={(e) => onLoginPasswordChange(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="input-field min-h-[44px] pl-10 pr-11 text-base md:text-sm"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-1 md:right-2.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1 text-slate-400 hover:text-amber-300 transition-colors focus-ring rounded inline-flex items-center justify-center"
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

      <div className="flex items-center justify-between pt-1">
        <label className="min-h-[44px] md:min-h-0 inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => onRememberMeChange(e.target.checked)}
            className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/40"
          />
          <span className="text-xs font-medium text-amber-300">
            Ghi nhớ đăng nhập (Tự động vào lại lần sau)
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[48px] py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50 focus-ring inline-flex items-center justify-center"
      >
        {busy ? 'Đang xác thực...' : 'Vào Lưu Nhật Các'}
      </button>

      <div className="pt-2 border-t border-slate-800/80 text-center text-xs text-slate-400">
        Chưa có tài khoản?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="text-amber-300 hover:text-amber-200 font-semibold underline"
        >
          Đăng ký ngay
        </button>
      </div>
    </form>
  );
};

export default LoginFormPanel;
