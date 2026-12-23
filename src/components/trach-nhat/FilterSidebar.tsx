// ============================================================================
// trach-nhat/FilterSidebar.tsx — Cột bộ lọc bên trái trên Windows (bước 1–5,
// đối phương, nút Tìm / Đặt lại, giải thích cách tính điểm)
// ============================================================================
import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { PersonProfile } from '../../core/types';
import CategoryPicker from './CategoryPicker';
import FilterFields, { ScoringHelp } from './FilterFields';
import type { TrachNhatSearch } from './useTrachNhatSearch';

export interface FilterSidebarProps {
  search: TrachNhatSearch;
  userProfile: PersonProfile | null;
  /** Thu gọn khung bộ lọc trên màn hẹp (< 1024px); trên Desktop `lg:` luôn hiển thị cột trái. */
  mobileCollapsed?: boolean;
  /** Gọi sau khi người dùng bấm "Tìm ngày đẹp" hợp lệ (màn hẹp tự thu gọn & cuộn tới kết quả). */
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
    endDate,
    hasHonNhan,
    partnerBirthDate,
    partnerTuoiInfo,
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
      } p-4 sm:p-5 max-lg:bg-paper-raised/[0.92] max-lg:backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-line space-y-5 lg:sticky lg:top-[81px] lg:self-start`}
    >
      <div className="">
        <CategoryPicker cats={cats} onToggle={toggleCat} />
      </div>

      <FilterFields search={search} userProfile={userProfile} />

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

      <ScoringHelp />
    </aside>
  );
};

export default FilterSidebar;
