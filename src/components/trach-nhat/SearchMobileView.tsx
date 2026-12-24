// ============================================================================
// trach-nhat/SearchMobileView.tsx — Tìm Ngày Đẹp trên điện thoại: hàng việc ở trên,
// vào thẳng kết quả; các điều kiện khác nằm trong bảng trượt "Bộ lọc"
// ============================================================================
import React, { useEffect, useRef } from 'react';
import { ArrowLeft, SlidersHorizontal, X } from 'lucide-react';
import type { PersonProfile } from '../../core/types';
import ModalShell from '../shared/ModalShell';
import CategoryPicker from './CategoryPicker';
import CategoryRow from './CategoryRow';
import FilterFields, { ScoringHelp } from './FilterFields';
import ResultsSection from './ResultsSection';
import type { TrachNhatSearch } from './useTrachNhatSearch';

interface SearchMobileViewProps {
  search: TrachNhatSearch;
  userProfile: PersonProfile | null;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onClose: () => void;
  onDateSelect: (date: Date) => void;
  onAddEvent: (date: Date, title?: string) => void;
}

const SearchMobileView: React.FC<SearchMobileViewProps> = ({
  search,
  userProfile,
  filterOpen,
  onFilterOpenChange,
  onClose,
  onDateSelect,
  onAddEvent,
}) => {
  const { cats, toggleCat, selectOnlyCat, changedFilterCount, results, handleReset } = search;
  const scrollRef = useRef<HTMLDivElement>(null);

  // Đổi việc → danh sách mới, xem lại từ đầu
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [cats]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tim-ngay-dep-title"
      className="fixed inset-0 z-50 flex flex-col items-center bg-paper animate-fade-in [&>*]:w-full [&>*]:max-w-[640px]"
    >
      <header className="shrink-0 pt-[env(safe-area-inset-top)] border-b border-line bg-paper-rail">
        <div className="min-h-[52px] px-2 flex items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Quay lại"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-ink-soft focus-ring"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <h2 id="tim-ngay-dep-title" className="flex-1 min-w-0 text-base font-bold text-ink">
            Tìm Ngày Đẹp
          </h2>
          <button
            type="button"
            onClick={() => onFilterOpenChange(true)}
            className="min-h-[44px] mr-1 px-3 rounded-full border border-line-strong bg-paper-card text-sm font-semibold text-ink inline-flex items-center gap-1.5 num-tabular focus-ring"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            Bộ lọc{changedFilterCount > 0 && ` (${changedFilterCount})`}
          </button>
        </div>
        <CategoryRow cats={cats} onSelect={selectOnlyCat} />
      </header>

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto pb-[env(safe-area-inset-bottom)] [&_button]:min-h-[44px]"
      >
        <ResultsSection
          search={search}
          userProfile={userProfile}
          onDateSelect={onDateSelect}
          onAddEvent={onAddEvent}
        />
      </div>

      <ModalShell
        isOpen={filterOpen}
        onClose={() => onFilterOpenChange(false)}
        mobileVariant="sheet"
        panelClassName="sheet-slide-up bg-paper-rail border border-line/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="shrink-0 pl-4 pr-2 flex items-center justify-between gap-2 border-b border-line">
          <h3 className="text-base font-bold text-ink">Bộ lọc</h3>
          <button
            type="button"
            onClick={() => onFilterOpenChange(false)}
            aria-label="Đóng bộ lọc"
            className="min-w-[44px] min-h-[48px] inline-flex items-center justify-center rounded-lg text-ink-soft focus-ring"
          >
            <X className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-5">
          <FilterFields search={search} userProfile={userProfile} />
          <div className="[&_button]:min-h-[44px]">
            <CategoryPicker cats={cats} onToggle={toggleCat} />
          </div>
          <ScoringHelp />
        </div>
        <div className="shrink-0 px-4 py-3 grid grid-cols-[auto_minmax(0,1fr)] gap-2 border-t border-line">
          <button type="button" onClick={handleReset} className="btn-secondary min-h-[44px] focus-ring">
            Đặt lại
          </button>
          <button
            type="button"
            onClick={() => onFilterOpenChange(false)}
            className="btn-primary min-h-[44px] num-tabular focus-ring"
          >
            {results && results.length > 0 ? `Xem ${results.length} ngày` : 'Không có ngày phù hợp'}
          </button>
        </div>
      </ModalShell>
    </div>
  );
};

export default SearchMobileView;
