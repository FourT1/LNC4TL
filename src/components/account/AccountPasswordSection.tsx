import React, { useState } from 'react';
import { changeCurrentAccountPassword } from '../../data/db';

interface AccountPasswordSectionProps {
  accountId: string;
  username: string;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

/** Tab Đổi mật khẩu của tài khoản đang đăng nhập */
const AccountPasswordSection: React.FC<AccountPasswordSectionProps> = ({
  accountId,
  username,
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    onBusyChange(true);
    onFeedback(null);
    try {
      await changeCurrentAccountPassword(accountId, oldPass, newPass);
      setOldPass('');
      setNewPass('');
      onFeedback({ ok: true, text: 'Đã cập nhật mật khẩu thành công.' });
    } catch (err) {
      onFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md mx-auto">
      <div>
        <label className="block text-xs text-slate-300 mb-1">
          Mật khẩu hiện tại của {username}
        </label>
        <input
          type="password"
          value={oldPass}
          onChange={(e) => setOldPass(e.target.value)}
          className="input-field text-sm"
          required
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 mb-1">Mật khẩu mới</label>
        <input
          type="password"
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          className="input-field text-sm"
          required
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs"
      >
        {busy ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
      </button>
    </form>
  );
};

export default AccountPasswordSection;
