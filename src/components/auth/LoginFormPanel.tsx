import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Trash2, User } from 'lucide-react';
import type { RememberedAccount } from '../../core/types';

interface LoginFormPanelProps {
  rememberedList: RememberedAccount[];
  loginUsername: string;
  onLoginUsernameChange: (val: string) => void;
  loginPassword: string;
  onLoginPasswordChange: (val: string) => void;
  rememberMe: boolean;
  onRememberMeChange: (val: boolean) => void;
  busy: boolean;
  onSelectRemembered: (acc: RememberedAccount) => void;
  onRemoveRemembered: (username: string, e: React.MouseEvent) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenRegisterPrompt: () => void;
}

/** Form Đăng nhập & danh sách tài khoản đã ghi nhớ ("Nhớ tui") */
const LoginFormPanel: React.FC<LoginFormPanelProps> = ({
  rememberedList,
  loginUsername,
  onLoginUsernameChange,
  loginPassword,
  onLoginPasswordChange,
  rememberMe,
  onRememberMeChange,
  busy,
  onSelectRemembered,
  onRemoveRemembered,
  onSubmit,
  onOpenRegisterPrompt,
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
              const isSelected =
                loginUsername.trim().toLowerCase() === item.username.toLowerCase();
              return (
                <div
                  key={item.username}
                  onClick={() => onSelectRemembered(item)}
                  className={`cursor-pointer p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{item.avatar || '🐉'}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {item.displayName} ({item.username})
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">{item.familyName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => onRemoveRemembered(item.username, e)}
                    title="Quên tài khoản này"
                    className="p-1 rounded-md text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">Tên đăng nhập</label>
        <div className="relative">
          <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={loginUsername}
            onChange={(e) => onLoginUsernameChange(e.target.value)}
            placeholder="Nhập tên tài khoản (VD: Four hoặc Nyra)"
            className="input-field pl-10 text-sm"
            autoFocus
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">Mật khẩu</label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type={showPassword ? 'text' : 'password'}
            value={loginPassword}
            onChange={(e) => onLoginPasswordChange(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="input-field pl-10 pr-10 text-sm"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300"
            title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => onRememberMeChange(e.target.checked)}
            className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/40"
          />
          <span className="text-xs font-medium text-amber-300">
            Nhớ tui (Lưu tài khoản &amp; tự động đăng nhập lần sau)
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50"
      >
        {busy ? 'Đang xác thực...' : 'Vào Lưu Nhật Các'}
      </button>

      <div className="pt-2 border-t border-slate-800/80 text-center text-xs text-slate-400">
        Chưa có tài khoản?{' '}
        <button
          type="button"
          onClick={onOpenRegisterPrompt}
          className="text-amber-300 hover:text-amber-200 font-semibold underline"
        >
          Đăng ký ngay
        </button>
      </div>
    </form>
  );
};

export default LoginFormPanel;
