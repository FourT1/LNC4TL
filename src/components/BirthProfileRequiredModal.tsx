import React, { useState, useEffect } from 'react';
import { X, Sparkles, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type {
  AuthSession,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import {
  UNKNOWN_BIRTH_TIME_INDEX,
  hasBirthDateProfile,
  isValidBirthTimeIndex,
  validateSolarBirthDate,
} from '../core/auth';
import { updatePersonalProfile } from '../data/db';
import ModalShell from './shared/ModalShell';
import AvatarPicker from './shared/AvatarPicker';
import BirthProfileFields from './shared/BirthProfileFields';

export interface BirthProfileRequiredModalProps {
  isOpen: boolean;
  featureName: string;
  requirementLevel: ProfileRequirementLevel;
  profile: PersonProfile | null;
  onClose: () => void;
  onSaved: (profile: PersonProfile, session: AuthSession) => void;
}

/**
 * Popup nhập/bổ sung trực tiếp Hồ sơ cá nhân (Tên hiển thị, Avatar, Ngày sinh Dương lịch, Giới tính, Giờ sinh Âm lịch)
 * với 2 cấp độ yêu cầu:
 * - `'birth_date'` (Trạch Nhật): cho phép để `"Chưa rõ giờ sinh"` (`-1`).
 * - `'full_chart'` (Tinh Bàn, Chi tiết Nhật Vận, Đại Sư Tử Vi AI): bắt buộc chọn khung giờ sinh `0..12`.
 */
const BirthProfileRequiredModal: React.FC<BirthProfileRequiredModalProps> = ({
  isOpen,
  featureName,
  requirementLevel,
  profile,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🐉');
  const [solarBirthDate, setSolarBirthDate] = useState('');
  const [birthTimeIndex, setBirthTimeIndex] = useState<number>(UNKNOWN_BIRTH_TIME_INDEX);
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Ghi nhận trường hợp đã có ngày sinh trước đó nhưng để "Chưa rõ giờ sinh" rồi mở tính năng yêu cầu Lá Số đầy đủ
  const onlyMissingBirthTime =
    requirementLevel === 'full_chart' &&
    hasBirthDateProfile(profile) &&
    !isValidBirthTimeIndex(profile?.birthTimeIndex);

  useEffect(() => {
    if (!isOpen) return;
    setName(profile?.name || '');
    setAvatar(profile?.avatar || '🐉');
    setSolarBirthDate(profile?.solarBirthDate || '');
    setBirthTimeIndex(
      isValidBirthTimeIndex(profile?.birthTimeIndex)
        ? profile.birthTimeIndex
        : UNKNOWN_BIRTH_TIME_INDEX
    );
    setGender(profile?.gender === '女' ? '女' : '男');
    setErrorMsg(null);
  }, [isOpen, profile, requirementLevel]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Vui lòng nhập Tên hiển thị.');
      return;
    }

    const cleanBirth = solarBirthDate.trim();
    if (!validateSolarBirthDate(cleanBirth)) {
      setErrorMsg(
        'Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/1995).'
      );
      return;
    }

    if (requirementLevel === 'full_chart' && !isValidBirthTimeIndex(birthTimeIndex)) {
      setErrorMsg(`Vui lòng chọn thêm Giờ sinh Âm lịch để lập lá số cho ${featureName}.`);
      return;
    }

    setBusy(true);
    try {
      const res = await updatePersonalProfile({
        name: cleanName,
        gender,
        solarBirthDate: cleanBirth,
        birthTimeIndex,
        avatar,
        requireLevel: requirementLevel,
      });
      onSaved(res.profile, res.session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      mobileVariant="sheet"
      maxWidthClass="max-w-md"
      backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 max-md:items-end max-md:p-0"
      panelClassName="rounded-2xl max-md:rounded-t-[24px] max-md:rounded-b-none max-md:max-w-none max-md:max-h-[92dvh] sheet-safe-bottom bg-obsidian-elevated border border-amber-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-palette-in"
    >
      <div className="md:hidden w-10 h-1 rounded-full bg-slate-700 mx-auto mt-2.5 shrink-0" aria-hidden="true" />

      <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-obsidian-card border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
            <Sparkles className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate leading-normal py-[0.08em]">
              {onlyMissingBirthTime
                ? `Bổ Sung Giờ Sinh Cho ${featureName}`
                : `Hoàn Thiện Hồ Sơ Cho ${featureName}`}
            </h3>
            <p className="text-[11px] text-slate-400 truncate leading-normal py-[0.08em]">
              Lưu 1 lần duy nhất cho không gian cá nhân của bạn
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-ring inline-flex items-center justify-center shrink-0"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Tiêu đề (trên) và hàng nút (dưới) đứng yên; chỉ phần ô nhập ở giữa cuộn → khi bàn phím mở
          nút Lưu luôn nằm sát trên bàn phím */}
      <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto min-h-0 flex-1">
        {onlyMissingBirthTime ? (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs leading-relaxed flex items-start gap-2">
            <Clock
              className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>
              Vui lòng chọn thêm Giờ sinh Âm lịch để lập lá số cho{' '}
              <strong className="text-amber-300">{featureName}</strong>.
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-300 leading-relaxed bg-obsidian-card border border-slate-800 rounded-xl px-3.5 py-2.5">
            {requirementLevel === 'full_chart' ? (
              <>
                Tính năng <strong className="text-amber-300">{featureName}</strong> cần đầy đủ Ngày sinh Dương lịch, Giờ sinh Âm lịch và Giới tính để an sao Tử Vi chính xác.
              </>
            ) : (
              <>
                Nhập thông tin cá nhân để dùng{' '}
                <strong className="text-amber-300">{featureName}</strong> phù hợp với tuổi mệnh của bạn.
              </>
            )}
          </p>
        )}

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Tên hiển thị *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên trên Lá Số & Lịch"
              className="input-field min-h-[44px] text-base md:text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Biểu tượng</label>
            <AvatarPicker
              value={avatar}
              onChange={setAvatar}
              className="input-field min-h-[44px] text-base w-16 text-center px-1 py-2"
              title="Chọn biểu tượng đại diện"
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
          requiredBirthDate
          autoFocusBirthDate={!onlyMissingBirthTime}
          birthDatePlaceholder="dd/mm/yyyy (VD: 15/08/1995)"
          birthTimeLabel={
            requirementLevel === 'full_chart' ? 'Giờ sinh Âm lịch *' : 'Giờ sinh Âm lịch'
          }
          allowUnknownBirthTime={requirementLevel === 'birth_date'}
          unknownBirthTimeLabel="Chưa rõ giờ sinh"
          layout="stacked"
        />

        {requirementLevel === 'birth_date' && (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Có thể chọn Chưa rõ giờ sinh cho Trạch Nhật; nhập giờ sinh sẽ mở khoá thêm Tinh Bàn 12 cung.
          </p>
        )}

        </div>

        <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-800 bg-obsidian-elevated shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[44px] md:min-h-0 max-md:flex-1 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors focus-ring inline-flex items-center justify-center"
          >
            Để sau
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] md:min-h-0 max-md:flex-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 focus-ring"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>{busy ? 'Đang lưu...' : 'Lưu & Mở Tính Năng'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export default BirthProfileRequiredModal;
