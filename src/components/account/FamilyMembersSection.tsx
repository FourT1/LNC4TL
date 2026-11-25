import React, { useState } from 'react';
import { Edit3, Trash2, UserPlus } from 'lucide-react';
import type {
  AccountSpaceMode,
  AuthSession,
  FamilyMember,
  FamilyMemberRole,
} from '../../core/types';
import {
  BIRTH_HOUR_OPTIONS,
  MAX_FAMILY_MEMBERS,
  SUGGESTED_AVATARS,
  hasCompleteBirthProfile,
} from '../../core/auth';
import { isPlaceholderPartnerMember } from '../../core/synastry_engine';
import { deleteFamilyMemberFromDb, upsertFamilyMemberInDb } from '../../data/db';
import AvatarPicker from '../shared/AvatarPicker';

const ROLE_LABEL: Record<FamilyMemberRole, string> = {
  owner: 'Chủ hộ',
  partner: 'Người yêu / Vợ / Chồng',
  member: 'Thành viên',
};

const ROLE_BADGE_CLASS: Record<FamilyMemberRole, string> = {
  owner: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  partner: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  member: 'bg-slate-800 text-slate-300 border border-slate-700',
};

interface FamilyMembersSectionProps {
  session: AuthSession;
  accountMode: AccountSpaceMode;
  members: FamilyMember[];
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onMembersUpdated: (updated: FamilyMember[]) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

/**
 * Tab Quản lý Hồ sơ Cá nhân & Thành viên Gia đình (tối đa 5 người) trong AccountSwitchModal.
 */
const FamilyMembersSection: React.FC<FamilyMembersSectionProps> = ({
  session,
  accountMode,
  members,
  busy,
  onBusyChange,
  onMembersUpdated,
  onFeedback,
}) => {
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [mName, setMName] = useState('');
  const [mGender, setMGender] = useState<'男' | '女'>('男');
  const [mBirthDate, setMBirthDate] = useState('01/01/2000');
  const [mBirthHour, setMBirthHour] = useState(0);
  const [mAvatar, setMAvatar] = useState('🌟');
  const [mRole, setMRole] = useState<FamilyMemberRole>('member');
  const [mSlotKey, setMSlotKey] = useState<'T' | 'L'>('T');
  const [mUsername, setMUsername] = useState('');
  const [mPassword, setMPassword] = useState('');

  const openAddMemberForm = () => {
    onFeedback(null);
    setEditingMemberId(null);
    setMName('');
    setMGender('男');
    setMBirthDate('01/01/2000');
    setMBirthHour(0);
    setMAvatar(SUGGESTED_AVATARS[members.length % SUGGESTED_AVATARS.length] || '🌟');
    const hasRealPartner = members.some(
      (m) => m.role === 'partner' && !isPlaceholderPartnerMember(m)
    );
    setMRole(hasRealPartner ? 'member' : 'partner');
    setMSlotKey(hasRealPartner ? 'T' : 'L');
    setMUsername('');
    setMPassword('');
    setShowMemberForm(true);
  };

  const openEditMemberForm = (m: FamilyMember) => {
    onFeedback(null);
    setEditingMemberId(m.id);
    setMName(m.name);
    setMGender(m.gender);
    setMBirthDate(m.solarBirthDate);
    setMBirthHour(m.birthTimeIndex);
    setMAvatar(m.avatar);
    setMRole(m.role);
    setMSlotKey(m.slotKey === 'L' ? 'L' : 'T');
    setMUsername('');
    setMPassword('');
    setShowMemberForm(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    onBusyChange(true);
    onFeedback(null);
    try {
      const updated = await upsertFamilyMemberInDb({
        familyId: session.familyId,
        memberId: editingMemberId || undefined,
        name: mName,
        gender: mGender,
        solarBirthDate: mBirthDate,
        birthTimeIndex: mBirthHour,
        avatar: mAvatar,
        role: mRole,
        slotKey: mSlotKey,
        username: mUsername.trim() || undefined,
        password: mPassword.trim() || undefined,
      });
      onMembersUpdated(updated);
      setShowMemberForm(false);
      setEditingMemberId(null);
      onFeedback({
        ok: true,
        text: editingMemberId
          ? 'Đã cập nhật thông tin thành viên.'
          : `Đã thêm thành viên mới (${updated.length}/${MAX_FAMILY_MEMBERS}).`,
      });
    } catch (err) {
      onFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      onBusyChange(false);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    onBusyChange(true);
    onFeedback(null);
    try {
      const updated = await deleteFamilyMemberFromDb(session.familyId, memberId);
      onMembersUpdated(updated);
      onFeedback({ ok: true, text: 'Đã xoá thành viên khỏi gia đình.' });
    } catch (err) {
      onFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-slate-400">
          {accountMode === 'solo' ? (
            <>
              Bạn đang ở <strong className="text-amber-300">Chế độ Cá nhân</strong>. Thêm Vợ / Chồng / Người yêu để mở không gian Gia đình và tự động đối chiếu Duyên Phận.
            </>
          ) : (
            <>
              Mỗi gia đình được phép thêm tối đa{' '}
              <strong className="text-amber-300">{MAX_FAMILY_MEMBERS} thành viên</strong> để xem Lá Số Tử Vi, Trạch Nhật và Quản Lý Chi Tiêu.
            </>
          )}
        </p>
        {members.length < MAX_FAMILY_MEMBERS && !showMemberForm && (
          <button
            type="button"
            onClick={openAddMemberForm}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>
              {accountMode === 'solo'
                ? 'Lập Gia Đình / Thêm Người Yêu · Vợ'
                : `Thêm Thành Viên (${members.length}/${MAX_FAMILY_MEMBERS})`}
            </span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {members.map((m) => {
          const isCurrent = m.id === session.memberId;
          const hourLabel =
            BIRTH_HOUR_OPTIONS.find((h) => h.index === m.birthTimeIndex)?.label ||
            `Giờ #${m.birthTimeIndex}`;
          return (
            <div
              key={m.id}
              className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                isCurrent ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="text-2xl shrink-0">{m.avatar}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-white truncate">{m.name}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                      {m.gender === '男' ? 'Nam' : 'Nữ'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${ROLE_BADGE_CLASS[m.role]}`}>
                      {ROLE_LABEL[m.role]}
                    </span>
                    {isCurrent && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-semibold">
                        Đang dùng
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {hasCompleteBirthProfile(m) ? (
                      <>Sinh: {m.solarBirthDate}</>
                    ) : (
                      <span className="text-amber-300/90">Chưa nhập hồ sơ lá số</span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {hasCompleteBirthProfile(m) ? hourLabel : 'Bấm biểu tượng bút để bổ sung'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditMemberForm(m)}
                  title="Sửa thông tin thành viên"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                {members.length > 1 && m.id !== session.memberId && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteMember(m.id)}
                    title="Xoá thành viên"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showMemberForm && (
        <form
          onSubmit={handleSaveMember}
          className="p-4 rounded-xl bg-slate-950/90 border border-amber-500/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              {editingMemberId
                ? `Chỉnh sửa thành viên (${editingMemberId})`
                : 'Thêm thành viên mới vào gia đình'}
            </h4>
            <button
              type="button"
              onClick={() => setShowMemberForm(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Huỷ
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tên thành viên</label>
              <input
                type="text"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder="VD: Bé An / Ông Nội"
                className="input-field text-xs py-1.5"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Ngày sinh Dương lịch (nhập sau được)
              </label>
              <input
                type="text"
                value={mBirthDate}
                onChange={(e) => setMBirthDate(e.target.value)}
                placeholder="dd/mm/yyyy"
                className="input-field text-xs py-1.5 num-tabular"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Giới tính &amp; Biểu tượng
              </label>
              <div className="flex gap-1.5">
                <select
                  value={mGender}
                  onChange={(e) => setMGender(e.target.value as '男' | '女')}
                  className="input-field text-xs py-1.5 flex-1"
                >
                  <option value="男">Nam (男)</option>
                  <option value="女">Nữ (女)</option>
                </select>
                <AvatarPicker
                  value={mAvatar}
                  onChange={setMAvatar}
                  className="input-field text-sm py-1 w-14 px-1"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Giờ sinh Âm lịch</label>
              <select
                value={mBirthHour}
                onChange={(e) => setMBirthHour(Number(e.target.value))}
                className="input-field text-xs py-1.5"
              >
                {BIRTH_HOUR_OPTIONS.map((h) => (
                  <option key={h.index} value={h.index}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Vai trò trong gia đình</label>
              <select
                value={mRole}
                onChange={(e) => {
                  const nextRole = e.target.value as FamilyMemberRole;
                  setMRole(nextRole);
                  if (nextRole === 'partner') setMSlotKey('L');
                }}
                className="input-field text-xs py-1.5"
              >
                <option value="owner">Chủ hộ (Bản thân chính)</option>
                <option value="partner">Người yêu / Vợ / Chồng</option>
                <option value="member">Thành viên khác (Con, Bố mẹ...)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nhóm màu / Ví đại diện</label>
              <select
                value={mSlotKey}
                onChange={(e) => setMSlotKey(e.target.value as 'T' | 'L')}
                className="input-field text-xs py-1.5"
              >
                <option value="T">Nhóm Vàng Hoàng Kim (Slot T)</option>
                <option value="L">Nhóm Hồng Ngọc (Slot L)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Tên đăng nhập riêng (Tuỳ chọn)
              </label>
              <input
                type="text"
                value={mUsername}
                onChange={(e) => setMUsername(e.target.value)}
                placeholder="Để trống nếu không tạo tài khoản riêng"
                className="input-field text-xs py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Mật khẩu đăng nhập riêng (Tuỳ chọn)
              </label>
              <input
                type="password"
                value={mPassword}
                onChange={(e) => setMPassword(e.target.value)}
                placeholder="Nhập mật khẩu nếu tạo tài khoản"
                className="input-field text-xs py-1.5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowMemberForm(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              {busy ? 'Đang lưu...' : 'Lưu Thành Viên'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default FamilyMembersSection;
