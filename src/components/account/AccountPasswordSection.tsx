import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { validatePassword } from '../../core/auth';
import { changeCurrentAccountPassword } from '../../data/db';

interface AccountPasswordSectionProps {
  accountId: string;
  email: string;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

/** Tab Đổi mật khẩu tài khoản Email đang đăng nhập qua Supabase Auth */
const AccountPasswordSection: React.FC<AccountPasswordSectionProps> = ({
  accountId,
  email,
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    onFeedback(null);

    if (!oldPass) {
      onFeedback({ ok: false, text: 'Vui lòng nhập mật khẩu hiện tại.' });
      return;
    }

    const pwErr = validatePassword(newPass);
    if (pwErr) {
      onFeedback({ ok: false, text: pwErr });
      return;
    }

    if (newPass !== confirmPass) {
      onFeedback({ ok: false, text: 'Mật khẩu mới nhập lại chưa khớp.' });
      return;
    }

    onBusyChange(true);
    try {
      await changeCurrentAccountPassword(email || accountId, oldPass, newPass);
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      onFeedback({
        ok: true,
        text: 'Đã xác thực mật khẩu hiện tại và cập nhật mật khẩu mới trên Supabase Auth thành công.',
      });
    } catch (err) {
      onFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <form
      onSubmit={handleChangePassword}
      className="p-4 rounded-xl bg-[#131722] border border-slate-800 space-y-3.5 max-w-md mx-auto"
    >
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
          Đổi Mật Khẩu Tài Khoản
        </h3>
        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
          Hệ thống sẽ xác thực lại mật khẩu hiện tại của <strong className="text-slate-200">{email}</strong> trước khi cập nhật mật khẩu mới trên Supabase Auth.
        </p>
      </div>

      <div>
        <label className="block text-xs text-slate-300 mb-1">Mật khẩu hiện tại</label>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type={showPass ? 'text' : 'password'}
            autoComplete="current-password"
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
            placeholder="Nhập mật khẩu hiện tại"
            className="input-field pl-10 pr-10 text-sm"
            required
          />
          <button
            type="button"
            onClick={() => setShowPass((prev) => !prev)}
            title={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300 transition-colors focus-ring rounded"
          >
            {showPass ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs text-slate-300 mb-1">Mật khẩu mới</label>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="Ít nhất 6 ký tự"
            className="input-field pl-10 text-sm"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-slate-300 mb-1">Nhập lại mật khẩu mới</label>
        <div className="relative">
          <Lock
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            className="input-field pl-10 text-sm"
            required
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-50 focus-ring"
      >
        {busy ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
      </button>
    </form>
  );
};

export default AccountPasswordSection;
