// ============================================================================
// trach-nhat/FilterFields.tsx — Các điều kiện lọc (khoảng ngày, mức, lọc thêm, tuổi,
// đối phương) và phần giải thích cách tính; dùng cho cột trái Windows và bảng trượt điện thoại
// ============================================================================
import React from 'react';
import { Info } from 'lucide-react';
import { TUOI_LOC_LABEL } from '../../core/trach_nhat';
import type { PersonProfile } from '../../core/types';
import { formatDMY } from '../../core/calendar_engine';
import DateField from '../shared/DateField';
import { MIN_OPTIONS, RANGE_PRESETS, TUOI_OPTIONS } from './constants';
import PartnerTempForm from './PartnerTempForm';
import type { TrachNhatSearch } from './useTrachNhatSearch';

interface FilterFieldsProps {
  search: TrachNhatSearch;
  userProfile: PersonProfile | null;
}

const FilterFields: React.FC<FilterFieldsProps> = ({ search, userProfile }) => {
  const {
    startIso,
    setStartIso,
    rangeDays,
    setRangeDays,
    endDate,
    minLevel,
    setMinLevel,
    onlyHuangDao,
    setOnlyHuangDao,
    onlyWeekend,
    setOnlyWeekend,
    onlyRam,
    setOnlyRam,
    tuoiLoc,
    setTuoiLoc,
    selfTuoiInfo,
    hasHonNhan,
    error,
  } = search;

  return (
    <>
      <div>
        <label
          htmlFor="trach-nhat-start"
          className="block text-xs max-md:text-[14px] font-semibold uppercase max-md:normal-case tracking-wide max-md:tracking-normal text-ink-soft max-md:text-ink mb-2"
        >
          <span className="max-md:hidden">2. </span>
          Bắt đầu từ
        </label>
        <DateField
          id="trach-nhat-start"
          className="min-h-[44px] md:min-h-0 text-base md:text-sm"
          value={startIso}
          onChange={setStartIso}
        />
        <div className="flex flex-wrap max-md:grid max-md:grid-cols-4 gap-1.5 mt-2">
          {RANGE_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRangeDays(n)}
              aria-pressed={rangeDays === n}
              className={`min-h-[44px] md:min-h-0 px-1 md:px-2.5 py-1 rounded-lg text-xs max-md:text-[14px] font-medium border inline-flex items-center justify-center num-tabular transition-colors focus-ring ${
                rangeDays === n
                  ? 'bg-accent/20 text-accent-fg border-accent/40'
                  : 'bg-paper-rail/60 text-ink-soft border-line/60 hover:text-ink'
              }`}
            >
              {n} ngày
            </button>
          ))}
        </div>
        {endDate && (
          <p className="text-[11px] max-md:text-[12px] text-ink-mute mt-1.5 num-tabular">
            Tìm đến hết {formatDMY(endDate)}
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs max-md:text-[14px] font-semibold uppercase max-md:normal-case tracking-wide max-md:tracking-normal text-ink-soft max-md:text-ink mb-2">
          <span className="max-md:hidden">3. </span>
          Mức tối thiểu
        </span>
        <div className="grid grid-cols-1 gap-1.5">
          {MIN_OPTIONS.map(({ level, label }) => (
            <button
              key={level}
              type="button"
              onClick={() => setMinLevel(level)}
              aria-pressed={minLevel === level}
              className={`min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg text-xs max-md:text-[14px] font-medium border inline-flex items-center justify-center transition-colors focus-ring ${
                minLevel === level
                  ? 'bg-accent/20 text-accent-fg border-accent/40'
                  : 'bg-paper-rail/60 text-ink-soft border-line/60 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-xs max-md:text-[14px] font-semibold uppercase max-md:normal-case tracking-wide max-md:tracking-normal text-ink-soft max-md:text-ink mb-2">
          <span className="max-md:hidden">4. </span>
          Bộ lọc thêm
        </span>
        <div className="space-y-1 md:space-y-1.5 rounded-lg border border-line bg-paper-rail/40 p-2.5">
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyHuangDao}
              onChange={(e) => setOnlyHuangDao(e.target.checked)}
              className="w-4 h-4 rounded border-line-strong bg-paper-sunk text-accent-fg focus:ring-accent/30 shrink-0"
            />
            <span className="text-xs max-md:text-[14px] text-ink-soft">Chỉ ngày Hoàng Đạo</span>
          </label>
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWeekend}
              onChange={(e) => setOnlyWeekend(e.target.checked)}
              className="w-4 h-4 rounded border-line-strong bg-paper-sunk text-accent-fg focus:ring-accent/30 shrink-0"
            />
            <span className="text-xs max-md:text-[14px] text-ink-soft">Chỉ cuối tuần</span>
          </label>
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyRam}
              onChange={(e) => setOnlyRam(e.target.checked)}
              className="w-4 h-4 rounded border-line-strong bg-paper-sunk text-accent-fg focus:ring-accent/30 shrink-0"
            />
            <span className="text-xs max-md:text-[14px] text-ink-soft">Chỉ ngày Rằm (15 âm)</span>
          </label>
        </div>
      </div>

      <div>
        <span className="block text-xs max-md:text-[14px] font-semibold uppercase max-md:normal-case tracking-wide max-md:tracking-normal text-ink-soft max-md:text-ink mb-2">
          <span className="max-md:hidden">5. </span>
          Tuổi
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {TUOI_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setTuoiLoc(opt)}
              aria-pressed={tuoiLoc === opt}
              className={`min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg text-xs max-md:text-[14px] font-medium border inline-flex items-center justify-center transition-colors focus-ring ${
                tuoiLoc === opt
                  ? 'bg-accent/20 text-accent-fg border-accent/40'
                  : 'bg-paper-rail/60 text-ink-soft border-line/60 hover:text-ink'
              }`}
            >
              {TUOI_LOC_LABEL[opt]}
            </button>
          ))}
        </div>
        {selfTuoiInfo ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="badge-gold max-md:whitespace-normal max-md:break-words max-w-full">
              {userProfile?.avatar ? `${userProfile.avatar} ` : ''}
              {selfTuoiInfo.label} · Tuổi {selfTuoiInfo.canChi}
            </span>
          </div>
        ) : (
          <p className="text-[11px] max-md:text-[12px] text-ink-mute mt-1.5 leading-relaxed">
            Chưa có ngày sinh trong hồ sơ để đối chiếu tuổi bản mệnh.
          </p>
        )}
        <p className="text-[11px] max-md:text-[12px] text-ink-mute mt-1 leading-relaxed">
          Ngày Lục Xung với tuổi đã chọn sẽ bị loại; Lục Hợp +6, Tam Hợp +4, Lục Hại −9.
        </p>
      </div>

      {/* Khung nhập tạm tuổi đối phương riêng cho danh mục Hôn nhân */}
      {hasHonNhan && (
        <div className="max-md:[&_button]:min-h-[44px] max-md:[&_input]:min-h-[44px] max-md:[&_select]:min-h-[44px]">
          <PartnerTempForm search={search} />
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-700 bg-rose-600/10 border border-rose-600/30 rounded-lg px-2.5 py-2 leading-relaxed">
          {error}
        </p>
      )}
    </>
  );
};

export const ScoringHelp: React.FC = () => (
   <details className="text-[11px] max-md:text-[14px] text-ink-mute leading-relaxed">
     <summary className="cursor-pointer hover:text-ink-soft min-h-[44px] md:min-h-0 flex items-center gap-1">
       <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
       <span>Cách tính điểm</span>
     </summary>
     <ul className="mt-1.5 space-y-1 pl-1">
       <li>• Nền 50 điểm; cộng theo việc Nghi, trừ theo việc Kỵ của nhóm đã chọn.</li>
       <li>
         • Hoàng Đạo +15, Hắc Đạo −6; Trực tốt +5, Trực xấu −6; Sao Cát +4, Sao Hung −4.
       </li>
       <li>
         • Việc trọng yếu (cưới hỏi, an táng, nhập trạch, động thổ, khai trương…) nằm
         trong Kỵ sẽ bị chặn tối đa 30 điểm (Cần Tránh).
       </li>
       <li>
         • Tuổi bản mệnh (và tuổi đối phương mục Hôn nhân): Lục Hợp +6, Tam Hợp +4, Lục
         Hại −9; ngày Lục Xung bị loại khỏi kết quả. Khi nhập thêm giờ sinh đối phương,
         hệ thống đối chiếu thêm sao Lưu Nhật tại cung Mệnh &amp; Phu Thê.
       </li>
       <li>• Kết quả chỉ mang tính tham khảo, không thay thế thầy xem ngày.</li>
     </ul>
   </details>
);

export default FilterFields;
