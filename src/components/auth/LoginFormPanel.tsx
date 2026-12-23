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
          <p className="text-[11px] max-md:text-[12px] text-ink-soft uppercase tracking-wider mb-2">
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
                      ? 'bg-accent/15 border-accent/50 text-accent-fg'
                      : 'bg-paper-card/60 border-line hover:border-line text-ink-soft'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{item.avatar || '🐉'}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                        {item.displayName || itemEmail}
                      </p>
                      <p className="text-[10px] max-md:text-[12px] text-ink-soft truncate leading-normal py-[0.08em]">
                        {itemEmail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => onRemoveRemembered(itemEmail, e)}
                    title="Quên tài khoản này"
                    aria-label={`Quên tài khoản ${itemEmail}`}
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded-md text-ink-mute hover:text-red-700 transition-colors focus-ring shrink-0 inline-flex items-center justify-center"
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
        <label className="block text-xs font-medium text-ink-soft mb-1.5">Email</label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-ink-mute absolute left-3.5 top-1/2 -translate-y-1/2"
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
          <label className="block text-xs font-medium text-ink-soft">Mật khẩu</label>
          <button
            type="button"
            onClick={onForgotPassword}
            className="min-h-[36px] max-md:min-h-[44px] max-md:py-1.5 text-xs font-medium text-accent-fg hover:text-accent-fg transition-colors focus-ring rounded px-1 inline-flex items-center"
          >
            Quên mật khẩu?
          </button>
        </div>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-ink-mute absolute left-3.5 top-1/2 -translate-y-1/2"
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
            className="absolute right-1 md:right-2.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1 text-ink-soft hover:text-accent-fg transition-colors focus-ring rounded inline-flex items-center justify-center"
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
            className="w-4 h-4 rounded border-line-strong bg-paper-sunk text-accent-fg focus:ring-accent/40"
          />
          <span className="text-xs font-medium text-accent-fg">
            Ghi nhớ đăng nhập (Tự động vào lại lần sau)
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[48px] py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-on font-bold text-sm shadow-lg shadow-accent/15 transition-all disabled:opacity-50 focus-ring inline-flex items-center justify-center"
      >
        {busy ? 'Đang xác thực...' : 'Vào Lưu Nhật Các'}
      </button>

      <div className="pt-2 border-t border-line/80 text-center text-xs text-ink-soft">
        Chưa có tài khoản?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="tap-44 text-accent-fg hover:text-accent-fg font-semibold underline"
        >
          Đăng ký ngay
        </button>
      </div>
    </form>
  );
};

export default LoginFormPanel;
