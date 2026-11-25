import React, { useState } from 'react';
import { Eye, EyeOff, UserPlus, Users } from 'lucide-react';
import { BIRTH_HOUR_OPTIONS, MAX_FAMILY_MEMBERS } from '../../core/auth';
import AvatarPicker from '../shared/AvatarPicker';
import BirthProfileFields from '../shared/BirthProfileFields';

export type FamilyRegisterMode = 'create' | 'join';

interface RegisterAccountPanelProps {
  mode: 'solo' | 'family';
  familySubMode: FamilyRegisterMode;
  onFamilySubModeChange: (mode: FamilyRegisterMode) => void;
  familyName: string;
  onFamilyNameChange: (val: string) => void;
  inviteCode: string;
  onInviteCodeChange: (val: string) => void;
  regUsername: string;
  onRegUsernameChange: (val: string) => void;
  regPassword: string;
  onRegPasswordChange: (val: string) => void;
  regConfirmPassword: string;
  onRegConfirmPasswordChange: (val: string) => void;
  regMemberName: string;
  onRegMemberNameChange: (val: string) => void;
  regAvatar: string;
  onRegAvatarChange: (val: string) => void;
  regBirthDate: string;
  onRegBirthDateChange: (val: string) => void;
  regBirthHour: number;
  onRegBirthHourChange: (val: number) => void;
  regGender: '男' | '女';
  onRegGenderChange: (val: '男' | '女') => void;
  includePartner: boolean;
  onIncludePartnerChange: (val: boolean) => void;
  partnerName: string;
  onPartnerNameChange: (val: string) => void;
  partnerGender: '男' | '女';
  onPartnerGenderChange: (val: '男' | '女') => void;
  partnerBirthDate: string;
  onPartnerBirthDateChange: (val: string) => void;
  partnerBirthTimeIndex: number;
  onPartnerBirthTimeIndexChange: (val: number) => void;
  partnerAvatar: string;
  onPartnerAvatarChange: (val: string) => void;
  rememberMe: boolean;
  onRememberMeChange: (val: boolean) => void;
  busy: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClearError: () => void;
}

/**
 * Form Đăng ký tài khoản dùng chung cho cả "Đăng ký mình ên" và "Đăng Ký Gia Đình" (Tạo mới / Nhập mã).
 */
const RegisterAccountPanel: React.FC<RegisterAccountPanelProps> = ({
  mode,
  familySubMode,
  onFamilySubModeChange,
  familyName,
  onFamilyNameChange,
  inviteCode,
  onInviteCodeChange,
  regUsername,
  onRegUsernameChange,
  regPassword,
  onRegPasswordChange,
  regConfirmPassword,
  onRegConfirmPasswordChange,
  regMemberName,
  onRegMemberNameChange,
  regAvatar,
  onRegAvatarChange,
  regBirthDate,
  onRegBirthDateChange,
  regBirthHour,
  onRegBirthHourChange,
  regGender,
  onRegGenderChange,
  includePartner,
  onIncludePartnerChange,
  partnerName,
  onPartnerNameChange,
  partnerGender,
  onPartnerGenderChange,
  partnerBirthDate,
  onPartnerBirthDateChange,
  partnerBirthTimeIndex,
  onPartnerBirthTimeIndexChange,
  partnerAvatar,
  onPartnerAvatarChange,
  rememberMe,
  onRememberMeChange,
  busy,
  onSubmit,
  onClearError,
}) => {
  const [showRegPassword, setShowRegPassword] = useState(false);

  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      {mode === 'solo' ? (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          Tạo tài khoản cá nhân dùng riêng cho bản thân (không gian riêng tư, có thể lập gia đình hoặc so sánh Duyên Phận bất kỳ lúc nào).
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                onFamilySubModeChange('create');
                onClearError();
              }}
              className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                familySubMode === 'create'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Tạo Gia Đình Mới</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFamilySubModeChange('join');
                onClearError();
              }}
              className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                familySubMode === 'join'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nhập Mã Gia Đình</span>
            </button>
          </div>

          {familySubMode === 'create' ? (
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Tên Cặp đôi / Gia đình (Tuỳ chọn)
              </label>
              <input
                type="text"
                value={familyName}
                onChange={(e) => onFamilyNameChange(e.target.value)}
                placeholder="VD: Gia đình Minh & Lan (trống sẽ tự đặt)"
                className="input-field text-sm"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200">
                Nhập <strong>Mã Gia Đình</strong> để thêm tài khoản của bạn vào gia đình đã có (tối đa {MAX_FAMILY_MEMBERS} thành viên).
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Mã Gia Đình (Invite Code) *
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => onInviteCodeChange(e.target.value.toUpperCase())}
                  placeholder="VD: TL2000 hoặc LNC-XXXX"
                  className="input-field text-sm font-mono uppercase"
                  required
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* Khối trường tài khoản + hồ sơ lá số (tuỳ chọn) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Tên đăng nhập *</label>
          <input
            type="text"
            value={regUsername}
            onChange={(e) => onRegUsernameChange(e.target.value)}
            placeholder="Ít nhất 3 ký tự (VD: minh_lnc)"
            className="input-field text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Tên hiển thị &amp; Biểu tượng *
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={regMemberName}
              onChange={(e) => onRegMemberNameChange(e.target.value)}
              placeholder="Trống sẽ lấy theo tên đăng nhập"
              className="input-field text-xs flex-1"
            />
            <AvatarPicker value={regAvatar} onChange={onRegAvatarChange} required />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Mật khẩu *</label>
          <div className="relative">
            <input
              type={showRegPassword ? 'text' : 'password'}
              value={regPassword}
              onChange={(e) => onRegPasswordChange(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="input-field pr-9 text-sm"
              required
            />
            <button
              type="button"
              onClick={() => setShowRegPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300"
              title={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              tabIndex={-1}
            >
              {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Nhập lại mật khẩu *</label>
          <input
            type={showRegPassword ? 'text' : 'password'}
            value={regConfirmPassword}
            onChange={(e) => onRegConfirmPasswordChange(e.target.value)}
            placeholder="Nhập lại mật khẩu"
            className="input-field text-sm"
            required
          />
        </div>
      </div>

      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-xs font-semibold text-amber-300">
            Hồ sơ lá số (Tuỳ chọn — có thể nhập sau)
          </p>
          <span className="text-[11px] text-slate-400">
            Sẽ hỏi bổ sung khi bạn dùng Tử Vi / Trạch Nhật / Duyên Phận
          </span>
        </div>

        <BirthProfileFields
          birthDate={regBirthDate}
          onBirthDateChange={onRegBirthDateChange}
          birthTimeIndex={regBirthHour}
          onBirthTimeIndexChange={onRegBirthHourChange}
          gender={regGender}
          onGenderChange={onRegGenderChange}
        />
      </div>

      {mode === 'family' && familySubMode === 'create' && (
        <div className="pt-2 border-t border-slate-800">
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-rose-300 font-medium mb-2">
            <input
              type="checkbox"
              checked={includePartner}
              onChange={(e) => onIncludePartnerChange(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-rose-500"
            />
            <span>
              Nhập luôn thông tin Vợ / Chồng / Người yêu (hoặc mời qua Mã Gia Đình sau)
            </span>
          </label>

          {includePartner && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Tên Vợ / Người yêu *
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => onPartnerNameChange(e.target.value)}
                  placeholder="VD: Lan"
                  className="input-field text-xs py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Ngày sinh (nhập sau được)
                </label>
                <input
                  type="text"
                  value={partnerBirthDate}
                  onChange={(e) => onPartnerBirthDateChange(e.target.value)}
                  placeholder="dd/mm/yyyy"
                  className="input-field text-xs py-1.5 num-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Giờ sinh &amp; Giới tính
                </label>
                <div className="flex gap-1">
                  <select
                    value={partnerBirthTimeIndex}
                    onChange={(e) => onPartnerBirthTimeIndexChange(Number(e.target.value))}
                    className="input-field text-[11px] py-1.5 flex-1"
                  >
                    {BIRTH_HOUR_OPTIONS.map((h) => (
                      <option key={h.index} value={h.index}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={partnerGender}
                    onChange={(e) => onPartnerGenderChange(e.target.value as '男' | '女')}
                    className="input-field text-[11px] py-1.5 w-16 px-1"
                  >
                    <option value="女">Nữ</option>
                    <option value="男">Nam</option>
                  </select>
                  <AvatarPicker
                    value={partnerAvatar}
                    onChange={onPartnerAvatarChange}
                    className="input-field text-xs py-1.5 w-12 px-1"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => onRememberMeChange(e.target.checked)}
          className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500"
        />
        <span className="text-xs text-amber-300">Nhớ tui trên thiết bị này</span>
      </label>

      <button
        type="submit"
        disabled={busy}
        className={`w-full py-2.5 rounded-xl font-bold text-sm shadow-lg transition-all disabled:opacity-50 ${
          mode === 'solo'
            ? 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950'
            : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
        }`}
      >
        {busy
          ? mode === 'solo'
            ? 'Đang tạo tài khoản...'
            : 'Đang khởi tạo...'
          : mode === 'solo'
          ? 'Đăng Ký Mình Ên & Vào App'
          : familySubMode === 'create'
          ? 'Tạo Không Gian Gia Đình & Đăng Nhập'
          : 'Tham Gia Gia Đình & Đăng Nhập'}
      </button>
    </form>
  );
};

export default RegisterAccountPanel;
