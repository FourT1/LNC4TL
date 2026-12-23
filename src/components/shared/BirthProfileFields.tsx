import React from 'react';
import { BIRTH_HOUR_OPTIONS, UNKNOWN_BIRTH_TIME_INDEX } from '../../core/auth';
import { isAndroidRuntime } from '../../core/shared/runtime';

export interface BirthProfileFieldsProps {
  birthDate: string;
  onBirthDateChange: (val: string) => void;
  birthTimeIndex: number;
  onBirthTimeIndexChange: (val: number) => void;
  gender: '男' | '女';
  onGenderChange: (val: '男' | '女') => void;
  requiredBirthDate?: boolean;
  autoFocusBirthDate?: boolean;
  birthDateLabel?: string;
  birthDatePlaceholder?: string;
  birthTimeLabel?: string;
  allowUnknownBirthTime?: boolean;
  unknownBirthTimeLabel?: string;
  femaleFirst?: boolean;
  layout?: 'grid3' | 'stacked';
}

/**
 * Cụm trường Hồ sơ Lá Số (Ngày sinh Dương lịch, Giờ sinh Âm lịch, Giới tính) dùng chung.
 */
const BirthProfileFields: React.FC<BirthProfileFieldsProps> = ({
  birthDate,
  onBirthDateChange,
  birthTimeIndex,
  onBirthTimeIndexChange,
  gender,
  onGenderChange,
  requiredBirthDate = false,
  autoFocusBirthDate = false,
  birthDateLabel = requiredBirthDate ? 'Ngày sinh Dương lịch *' : 'Ngày sinh Dương lịch',
  birthDatePlaceholder = requiredBirthDate ? 'dd/mm/yyyy' : 'dd/mm/yyyy (nhập sau được)',
  birthTimeLabel = 'Giờ sinh Âm lịch',
  allowUnknownBirthTime = false,
  unknownBirthTimeLabel = 'Chưa rõ giờ sinh (nhập sau được)',
  femaleFirst = false,
  layout = 'grid3',
}) => {
  const genderOptions = femaleFirst ? (
    <>
      <option value="女">Nữ (女)</option>
      <option value="男">Nam (男)</option>
    </>
  ) : (
    <>
      <option value="男">Nam (男)</option>
      <option value="女">Nữ (女)</option>
    </>
  );

  const birthHourOptions = (
    <>
      {allowUnknownBirthTime ? (
        <option value={UNKNOWN_BIRTH_TIME_INDEX}>{unknownBirthTimeLabel}</option>
      ) : birthTimeIndex === UNKNOWN_BIRTH_TIME_INDEX ? (
        <option value={UNKNOWN_BIRTH_TIME_INDEX} disabled>
          — Chọn giờ sinh Âm lịch —
        </option>
      ) : null}
      {BIRTH_HOUR_OPTIONS.map((h) => (
        <option key={h.index} value={h.index}>
          {h.label}
        </option>
      ))}
    </>
  );

  if (layout === 'stacked') {
    return (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-ink-soft mb-1">{birthDateLabel}</label>
            <input
              type="text"
              value={birthDate}
              onChange={(e) => onBirthDateChange(e.target.value)}
              placeholder={birthDatePlaceholder}
              className="input-field text-sm num-tabular"
              autoFocus={autoFocusBirthDate && !isAndroidRuntime()}
              required={requiredBirthDate}
            />
          </div>

          <div>
            <label className="block text-xs text-ink-soft mb-1">Giới tính</label>
            <select
              value={gender}
              onChange={(e) => onGenderChange(e.target.value as '男' | '女')}
              className="input-field text-xs py-2.5"
            >
              {genderOptions}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-ink-soft mb-1">{birthTimeLabel}</label>
          <select
            value={birthTimeIndex}
            onChange={(e) => onBirthTimeIndexChange(Number(e.target.value))}
            className="input-field text-xs py-2.5"
          >
            {birthHourOptions}
          </select>
        </div>
      </>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <div>
        <label className="block text-[11px] max-md:text-[12px] text-ink-soft mb-1">{birthDateLabel}</label>
        <input
          type="text"
          value={birthDate}
          onChange={(e) => onBirthDateChange(e.target.value)}
          placeholder={birthDatePlaceholder}
          className="input-field text-xs num-tabular"
          autoFocus={autoFocusBirthDate && !isAndroidRuntime()}
          required={requiredBirthDate}
        />
      </div>

      <div>
        <label className="block text-[11px] max-md:text-[12px] text-ink-soft mb-1">{birthTimeLabel}</label>
        <select
          value={birthTimeIndex}
          onChange={(e) => onBirthTimeIndexChange(Number(e.target.value))}
          className="input-field text-xs"
        >
          {birthHourOptions}
        </select>
      </div>

      <div>
        <label className="block text-[11px] max-md:text-[12px] text-ink-soft mb-1">Giới tính</label>
        <select
          value={gender}
          onChange={(e) => onGenderChange(e.target.value as '男' | '女')}
          className="input-field text-xs"
        >
          {genderOptions}
        </select>
      </div>
    </div>
  );
};

export default BirthProfileFields;
