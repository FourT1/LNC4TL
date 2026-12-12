// ============================================================================
// trach-nhat/FilterSidebar.tsx — Cột bộ lọc bên trái (bước 1–5, đối phương,
// nút Tìm / Đặt lại, giải thích cách tính điểm)
// ============================================================================
import React from 'react';
import { Info, RotateCcw, Search } from 'lucide-react';
import { DO_MANH_LABEL, TUOI_LOC_LABEL } from '../../core/trach_nhat_engine';
import type { PersonProfile } from '../../core/types';
import { formatDMY } from '../../core/calendar_engine';
import { MIN_OPTIONS, RANGE_PRESETS, TUOI_OPTIONS } from './constants';
import CategoryPicker from './CategoryPicker';
import PartnerTempForm from './PartnerTempForm';
import type { TrachNhatSearch } from './useTrachNhatSearch';

export interface FilterSidebarProps {
  search: TrachNhatSearch;
  userProfile: PersonProfile | null;
  /** Thu gọn khung bộ lọc trên màn hẹp (< 1024px); trên Desktop `lg:` luôn hiển thị cột trái. */
  mobileCollapsed?: boolean;
  /** Gọi sau khi người dùng bấm "Tìm ngày đẹp" hợp lệ (để Mobile tự thu gọn & cuộn tới kết quả). */
  onSearchSubmitted?: () => void;
}

const FilterSidebar: React.FC<FilterSidebarProps> = ({
  search,
  userProfile,
  mobileCollapsed = false,
  onSearchSubmitted,
}) => {
  const {
    cats,
    toggleCat,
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
    partnerBirthDate,
    partnerTuoiInfo,
    error,
    runSearch,
    handleReset,
  } = search;

  const handleSearchClick = () => {
    const partnerInvalid =
      hasHonNhan && partnerBirthDate.trim() !== '' && partnerTuoiInfo === null;
    const canSubmit = cats.length > 0 && endDate !== null && !partnerInvalid;
    runSearch();
    if (canSubmit) {
      onSearchSubmitted?.();
    }
  };

  return (
    <aside
      className={`${
        mobileCollapsed ? 'hidden lg:block' : 'block'
      } p-4 sm:p-5 max-lg:bg-obsidian-elevated/[0.92] max-lg:backdrop-blur-xl max-md:border-t-[3px] max-md:border-t-accent border-b lg:border-b-0 lg:border-r border-slate-800 space-y-5 lg:sticky lg:top-[81px] lg:self-start`}
    >
      <div className="max-md:[&_button]:min-h-[44px]">
        <CategoryPicker cats={cats} onToggle={toggleCat} />
      </div>

      <div>
        <label
          htmlFor="trach-nhat-start"
          className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2"
        >
          2. Bắt đầu từ
        </label>
        <input
          id="trach-nhat-start"
          type="date"
          className="input-field min-h-[44px] md:min-h-0 text-base md:text-sm num-tabular"
          value={startIso}
          onChange={(e) => setStartIso(e.target.value)}
        />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {RANGE_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRangeDays(n)}
              aria-pressed={rangeDays === n}
              className={`min-h-[44px] md:min-h-0 px-3 md:px-2.5 py-1 rounded-lg text-xs font-medium border inline-flex items-center justify-center num-tabular transition-colors focus-ring ${
                rangeDays === n
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
              }`}
            >
              {n} ngày
            </button>
          ))}
        </div>
        {endDate && (
          <p className="text-[11px] text-slate-500 mt-1.5 num-tabular">
            Tìm đến hết {formatDMY(endDate)}
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
          3. Mức tối thiểu
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {MIN_OPTIONS.map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setMinLevel(lv)}
              aria-pressed={minLevel === lv}
              className={`min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center justify-center transition-colors focus-ring ${
                minLevel === lv
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
              }`}
            >
              {DO_MANH_LABEL[lv]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
          4. Bộ lọc thêm
        </span>
        <div className="space-y-1 md:space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyHuangDao}
              onChange={(e) => setOnlyHuangDao(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30 shrink-0"
            />
            <span className="text-xs text-slate-300">Chỉ ngày Hoàng Đạo</span>
          </label>
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWeekend}
              onChange={(e) => setOnlyWeekend(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30 shrink-0"
            />
            <span className="text-xs text-slate-300">Chỉ cuối tuần</span>
          </label>
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-0 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyRam}
              onChange={(e) => setOnlyRam(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30 shrink-0"
            />
            <span className="text-xs text-slate-300">Chỉ ngày Rằm (15 âm)</span>
          </label>
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
          5. Tuổi
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {TUOI_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setTuoiLoc(opt)}
              aria-pressed={tuoiLoc === opt}
              className={`min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center justify-center transition-colors focus-ring ${
                tuoiLoc === opt
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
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
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            Chưa có ngày sinh trong hồ sơ để đối chiếu tuổi bản mệnh.
          </p>
        )}
        <p className="text-[11px] text-slate-500 md:text-slate-600 mt-1 leading-relaxed">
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
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-2 leading-relaxed">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleSearchClick}
          className="btn-primary min-h-[48px] md:min-h-0 w-full flex items-center justify-center gap-2 py-2.5 focus-ring"
        >
          <Search className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>Tìm ngày đẹp</span>
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="btn-secondary min-h-[44px] md:min-h-0 w-full flex items-center justify-center gap-2 focus-ring"
        >
          <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>Đặt lại</span>
        </button>
      </div>

      <details className="text-[11px] text-slate-500 leading-relaxed">
        <summary className="cursor-pointer hover:text-slate-300 min-h-[44px] md:min-h-0 flex items-center gap-1">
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
            trong Kỵ sẽ bị chặn tối đa 30 điểm (Cần tránh).
          </li>
          <li>
            • Tuổi bản mệnh (và tuổi đối phương mục Hôn nhân): Lục Hợp +6, Tam Hợp +4, Lục
            Hại −9; ngày Lục Xung bị loại khỏi kết quả. Khi nhập thêm giờ sinh đối phương,
            hệ thống đối chiếu thêm sao Lưu Nhật tại cung Mệnh &amp; Phu Thê.
          </li>
          <li>• Kết quả chỉ mang tính tham khảo, không thay thế thầy xem ngày.</li>
        </ul>
      </details>
    </aside>
  );
};

export default FilterSidebar;
