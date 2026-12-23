// ============================================================================
// trach-nhat/PartnerTempForm.tsx — Khung nhập tạm tuổi đối phương (mục Hôn nhân).
// Dữ liệu chỉ nằm trong state của panel, không lưu vào hồ sơ.
// ============================================================================
import React from 'react';
import { Heart, Trash2 } from 'lucide-react';
import { UNKNOWN_BIRTH_TIME_INDEX, isValidBirthTimeIndex } from '../../core/auth';
import BirthProfileFields from '../shared/BirthProfileFields';
import type { TrachNhatSearch } from './useTrachNhatSearch';

export interface PartnerTempFormProps {
  search: TrachNhatSearch;
}

const PartnerTempForm: React.FC<PartnerTempFormProps> = ({ search }) => {
  const {
    partnerBirthDate,
    setPartnerBirthDate,
    partnerBirthTimeIndex,
    setPartnerBirthTimeIndex,
    partnerGender,
    setPartnerGender,
    defaultPartnerGender,
    partnerTuoiInfo,
    clearPartnerTemp,
  } = search;

  return (
    <div className="rounded-xl border border-rose-600/30 bg-rose-100/15 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Heart className="w-3.5 h-3.5 text-rose-700 shrink-0" />
          <span className="text-xs font-semibold text-rose-700 leading-snug">
            Tuổi đối phương (tạm thời cho mục Hôn nhân)
          </span>
        </div>
        {(partnerBirthDate !== '' ||
          partnerBirthTimeIndex !== UNKNOWN_BIRTH_TIME_INDEX) && (
          <button
            type="button"
            onClick={clearPartnerTemp}
            className="text-[11px] max-md:text-[12px] text-ink-soft hover:text-rose-700 inline-flex items-center gap-1 shrink-0 transition-colors"
            title="Xoá nhanh thông tin đối phương tạm thời"
          >
            <Trash2 className="w-3 h-3" />
            <span>Xoá nhanh</span>
          </button>
        )}
      </div>

      <BirthProfileFields
        birthDate={partnerBirthDate}
        onBirthDateChange={setPartnerBirthDate}
        birthTimeIndex={partnerBirthTimeIndex}
        onBirthTimeIndexChange={setPartnerBirthTimeIndex}
        gender={partnerGender}
        onGenderChange={setPartnerGender}
        birthDateLabel="Ngày sinh đối phương"
        birthDatePlaceholder="dd/mm/yyyy"
        allowUnknownBirthTime={true}
        unknownBirthTimeLabel="Chưa rõ giờ sinh (chỉ xét xung/hợp tuổi năm)"
        femaleFirst={defaultPartnerGender === '女'}
        layout="stacked"
      />

      {partnerTuoiInfo && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="badge-rose">
            💍 Đối phương · Tuổi {partnerTuoiInfo.canChi}
          </span>
          {isValidBirthTimeIndex(partnerBirthTimeIndex) && (
            <span className="badge-sky">+ Lưu Nhật Mệnh &amp; Phu Thê</span>
          )}
        </div>
      )}

      <p className="text-[11px] max-md:text-[12px] text-ink-soft leading-relaxed">
        Chỉ dùng tạm để đối chiếu ngày cưới hỏi, tự động xoá khi đóng bảng (không lưu
        vào hồ sơ).
      </p>
    </div>
  );
};

export default PartnerTempForm;
