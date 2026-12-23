import React, { useState, useEffect } from 'react';
import { CheckCircle2, Pencil, Sparkles, UserCheck } from 'lucide-react';
import type { AuthSession, PersonProfile } from '../../core/types';
import {
  UNKNOWN_BIRTH_TIME_INDEX,
  getBirthHourLabel,
  hasBirthDateProfile,
  hasFullNatalProfile,
  validateSolarBirthDate,
} from '../../core/auth';
import { updatePersonalProfile } from '../../data/db';
import AvatarPicker from '../shared/AvatarPicker';
import BirthProfileFields from '../shared/BirthProfileFields';

export interface PersonalProfileSectionProps {
  session: AuthSession;
  profile: PersonProfile | null;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
  onProfileUpdated: (profile: PersonProfile, session: AuthSession) => void;
}

/**
 * Tab xem & chỉnh sửa Hồ sơ cá nhân 1–1 của chủ tài khoản trong AccountSwitchModal.
 */
const PersonalProfileSection: React.FC<PersonalProfileSectionProps> = ({
  session,
  profile,
  busy,
  onBusyChange,
  onFeedback,
  onProfileUpdated,
}) => {
  const [name, setName] = useState<string>(profile?.name || session.displayName || session.username);
  const [avatar, setAvatar] = useState<string>(profile?.avatar || session.avatar || '🐉');
  const [gender, setGender] = useState<'男' | '女'>(profile?.gender === '女' ? '女' : '男');
  const [solarBirthDate, setSolarBirthDate] = useState<string>(profile?.solarBirthDate || '');
  const [birthTimeIndex, setBirthTimeIndex] = useState<number>(
    typeof profile?.birthTimeIndex === 'number' ? profile.birthTimeIndex : UNKNOWN_BIRTH_TIME_INDEX
  );

  useEffect(() => {
    setName(profile?.name || session.displayName || session.username);
    setAvatar(profile?.avatar || session.avatar || '🐉');
    setGender(profile?.gender === '女' ? '女' : '男');
    setSolarBirthDate(profile?.solarBirthDate || '');
    setBirthTimeIndex(
      typeof profile?.birthTimeIndex === 'number'
        ? profile.birthTimeIndex
        : UNKNOWN_BIRTH_TIME_INDEX
    );
  }, [
    session.accountId,
    session.displayName,
    session.username,
    session.avatar,
    profile?.id,
    profile?.name,
    profile?.avatar,
    profile?.gender,
    profile?.solarBirthDate,
    profile?.birthTimeIndex,
  ]);

  const isFullNatal = hasFullNatalProfile(profile);
  const hasBirthDateOnly = !isFullNatal && hasBirthDateProfile(profile);
  // Mobile: hồ sơ đã đủ thì mặc định chỉ hiện thẻ tóm tắt; bấm "Chỉnh sửa" mới mở biểu mẫu
  const [editing, setEditing] = useState(false);
  const formOpenOnMobile = editing || !isFullNatal;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    onFeedback(null);

    const cleanName = name.trim();
    if (!cleanName) {
      onFeedback({ ok: false, text: 'Vui lòng nhập Tên hiển thị cho hồ sơ cá nhân.' });
      return;
    }

    const cleanBirth = solarBirthDate.trim();
    if (cleanBirth && !validateSolarBirthDate(cleanBirth)) {
      onFeedback({
        ok: false,
        text: 'Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/1995).',
      });
      return;
    }

    onBusyChange(true);
    try {
      const res = await updatePersonalProfile({
        accountId: session.accountId,
        name: cleanName,
        gender,
        solarBirthDate: cleanBirth,
        birthTimeIndex,
        avatar,
      });
      onProfileUpdated(res.profile, res.session);
      onFeedback({
        ok: true,
        text: 'Đã lưu cập nhật Hồ sơ cá nhân thành công.',
      });
    } catch (err) {
      onFeedback({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Thẻ tóm tắt trạng thái Hồ sơ Mệnh Lý hiện tại */}
      <div className="p-3.5 md:p-4 rounded-xl bg-paper-card/60 border border-line flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-center text-2xl shrink-0">
            {profile?.avatar || session.avatar || '🐉'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-ink truncate leading-normal py-[0.08em]">
                {profile?.name || session.displayName}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] max-md:text-[12px] bg-paper-sunk/90 text-ink-soft border border-line/70">
                @{session.username}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] max-md:text-[12px] bg-accent/15 text-accent-fg border border-accent/30">
                {(profile?.gender || gender) === '女' ? 'Nữ mệnh' : 'Nam mệnh'}
              </span>
            </div>

            <p className="text-xs text-ink-soft mt-1 num-tabular leading-normal">
              {isFullNatal ? (
                <>
                  Sinh ngày <strong className="text-ink">{profile?.solarBirthDate}</strong> •{' '}
                  {getBirthHourLabel(profile?.birthTimeIndex ?? UNKNOWN_BIRTH_TIME_INDEX)}
                </>
              ) : hasBirthDateOnly ? (
                <>
                  Sinh ngày <strong className="text-ink">{profile?.solarBirthDate}</strong> •{' '}
                  <span className="text-accent-fg/90">Chưa rõ giờ sinh</span>
                </>
              ) : (
                <span className="text-accent-fg/90">
                  Chưa nhập ngày giờ sinh — bổ sung bên dưới để mở khoá Trạch Nhật &amp; Tinh Bàn 12 Cung.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isFullNatal && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              className="md:hidden min-h-[44px] px-3 rounded-lg bg-paper-sunk border border-line text-ink text-xs font-semibold inline-flex items-center gap-1.5 focus-ring"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              {editing ? 'Đóng' : 'Chỉnh sửa'}
            </button>
          )}
          {isFullNatal ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/15 border border-emerald-600/35 text-[11px] max-md:text-[12px] font-semibold text-emerald-700">
              <UserCheck className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Đủ hồ sơ Lá Số</span>
            </span>
          ) : hasBirthDateOnly ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent/15 border border-accent/35 text-[11px] max-md:text-[12px] font-semibold text-accent-fg">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Đủ ngày sinh Trạch Nhật</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Biểu mẫu chỉnh sửa Hồ sơ cá nhân */}
      <form
        onSubmit={handleSave}
        className={`p-3.5 md:p-4 rounded-xl bg-paper-card/60 border border-line space-y-3 md:space-y-4 ${
          formOpenOnMobile ? '' : 'max-md:hidden'
        }`}
      >
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-accent-fg">
            Thông tin Hồ sơ Mệnh Lý Cá nhân
          </h3>
          <p className="hidden md:block text-[11px] max-md:text-[12px] text-ink-soft mt-0.5 leading-relaxed">
            Mọi tính toán Lịch Vạn Niên, Trạch Nhật, Tinh Bàn 12 Cung và Đại Sư Tử Vi AI đều căn cứ trực tiếp trên hồ sơ này.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
          <div>
            <label className="block text-xs text-ink-soft mb-1">Tên hiển thị *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên hiển thị trên Lá Số & Lịch"
              className="input-field text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-ink-soft mb-1">Biểu tượng</label>
            <AvatarPicker
              value={avatar}
              onChange={setAvatar}
              className="input-field text-base w-20 text-center px-2 py-2"
              title="Chọn biểu tượng đại diện cá nhân"
            />
          </div>
        </div>

        <BirthProfileFields
          birthDate={solarBirthDate}
          onBirthDateChange={setSolarBirthDate}
          birthTimeIndex={birthTimeIndex}
          onBirthTimeIndexChange={setBirthTimeIndex}
          gender={gender}
          onGenderChange={setGender}
          birthDateLabel="Ngày sinh Dương lịch"
          birthDatePlaceholder="dd/mm/yyyy (VD: 15/08/1995)"
          allowUnknownBirthTime={true}
          unknownBirthTimeLabel="Chưa rõ giờ sinh"
          layout="stacked"
        />

        <p className="md:hidden text-[11px] max-md:text-[12px] text-ink-soft leading-relaxed">
          Chưa rõ giờ sinh vẫn dùng được Tìm Ngày Đẹp; có giờ sinh mới có Tinh Bàn và điểm ngày theo lá số.
        </p>
        <p className="hidden md:block text-[11px] max-md:text-[12px] text-ink-soft leading-relaxed">
          Nếu chưa nhớ chính xác giờ sinh, bạn có thể để <strong>Chưa rõ giờ sinh</strong> để dùng Tìm Ngày Đẹp (Trạch Nhật); khi bổ sung giờ sinh Âm lịch sẽ mở khoá trọn vẹn Tinh Bàn 12 Cung và Nhật Vận.
        </p>

        <div className="flex justify-end pt-2 border-t border-line/90">
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-on font-bold text-xs inline-flex items-center gap-1.5 transition-all disabled:opacity-50 focus-ring"
          >
            <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{busy ? 'Đang lưu...' : 'Lưu Hồ Sơ Cá Nhân'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default PersonalProfileSection;
