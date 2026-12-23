// ============================================================================
// TrachNhatPanel.tsx — Bảng "Trạch Nhật Cá Nhân" (entry).
// Phần thân được tách vào ./trach-nhat/: hook state tìm kiếm, cột bộ lọc,
// cột kết quả, thẻ ngày. Component không tự tính lịch, chỉ gọi engine.
// ============================================================================
import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CalendarSearch, SlidersHorizontal, X } from 'lucide-react';
import type { PersonProfile } from '../core/types';
import { useEscapeKey } from './shared/useKeyboardShortcut';
import FilterSidebar from './trach-nhat/FilterSidebar';
import ResultsSection from './trach-nhat/ResultsSection';
import { useTrachNhatSearch } from './trach-nhat/useTrachNhatSearch';

export interface TrachNhatPanelProps {
  /** Ngày đang xem — dùng làm mốc bắt đầu mặc định. */
  selectedDate: Date;
  /** Hồ sơ cá nhân của chủ tài khoản đang đăng nhập. */
  userProfile: PersonProfile | null;
  onClose: () => void;
  /** Người dùng chọn một ngày trong kết quả. */
  onDateSelect: (date: Date) => void;
  /** Người dùng muốn thêm sự kiện cho một ngày trong kết quả. */
  onAddEvent: (date: Date, title?: string) => void;
}

// ---------------------------------------------------------------------------
// Panel chính
// ---------------------------------------------------------------------------
const TrachNhatPanel: React.FC<TrachNhatPanelProps> = ({
  selectedDate,
  userProfile,
  onClose,
  onDateSelect,
  onAddEvent,
}) => {
  const search = useTrachNhatSearch(selectedDate, userProfile);
  // Trên Mobile/Tablet (< 1024px): mặc định mở bộ lọc lần đầu; bấm "Tìm ngày đẹp" tự thu gọn.
  const [mobileFilterCollapsed, setMobileFilterCollapsed] = useState(false);
  const resultsAnchorRef = useRef<HTMLDivElement | null>(null);

  // Esc để đóng
  useEscapeKey(onClose);

  // Số tiêu chí đang bật trên pill "Bộ lọc (N)": số nhóm việc + các điều kiện lọc phụ đang kích hoạt.
  const activeFilterCount =
    search.cats.length +
    (search.onlyHuangDao ? 1 : 0) +
    (search.onlyWeekend ? 1 : 0) +
    (search.onlyRam ? 1 : 0) +
    (search.tuoiLoc !== 'none' ? 1 : 0) +
    (search.hasHonNhan && search.partnerTuoiInfo ? 1 : 0);

  const handleSearchSubmitted = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileFilterCollapsed(true);
      requestAnimationFrame(() => {
        resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  // Render vào document.body để lớp phủ nằm trên thanh trên / thanh 4 tab Mobile
  // (<main> có z-10 tạo stacking context riêng).
  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto max-md:bg-paper md:bg-paper-rail/80 md:backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start justify-center p-3 sm:p-6 max-md:p-0">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trach-nhat-title"
          className="relative z-10 w-full max-w-6xl md:bg-paper-rail max-md:bg-transparent border border-line/70 rounded-2xl shadow-2xl max-md:min-h-[100dvh] max-md:rounded-none max-md:border-0 max-md:shadow-none max-md:flex max-md:flex-col max-md:overflow-visible md:overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header sticky (Mobile 52px + safe-area, Desktop giữ nguyên) */}
          <div className="sticky top-0 z-20 min-h-[52px] flex items-center md:items-start justify-between gap-2 md:gap-4 px-3 sm:px-6 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:py-4 border-b border-line bg-paper-rail/95 md:bg-paper-rail/95 backdrop-blur-lg md:backdrop-blur">
            <div className="flex items-center md:items-start gap-2 md:gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Quay lại"
                className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-ink-soft hover:text-ink hover:bg-paper-sunk/70 transition-colors shrink-0 focus-ring"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <div className="hidden md:flex w-10 h-10 rounded-xl bg-accent/15 border border-accent/30 items-center justify-center shrink-0">
                <CalendarSearch className="w-5 h-5 text-accent-fg" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <h2
                  id="trach-nhat-title"
                  className="text-base sm:text-xl font-bold text-ink leading-tight truncate py-[0.08em]"
                >
                  Trạch Nhật Cá Nhân
                </h2>
                <p className="hidden md:block text-xs sm:text-sm text-ink-soft mt-0.5 leading-relaxed">
                  Tìm ngày đẹp theo việc cần làm — Nghi/Kỵ, Hoàng Đạo, Trực, 28 Sao, tuổi bản mệnh
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileFilterCollapsed((prev) => !prev)}
                aria-expanded={!mobileFilterCollapsed}
                className={`lg:hidden min-h-[44px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring num-tabular ${
                  !mobileFilterCollapsed
                    ? 'bg-accent/20 border-accent/50 text-accent-fg'
                    : 'bg-paper-card/90 border-line text-ink hover:border-accent/40'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                <span>Bộ lọc ({activeFilterCount})</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="hidden md:inline-flex min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg text-ink-soft hover:text-ink hover:bg-paper-sunk items-center justify-center transition-colors shrink-0 focus-ring"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] max-md:flex-1">
            {/* Bộ lọc */}
            <FilterSidebar
              search={search}
              userProfile={userProfile}
              mobileCollapsed={mobileFilterCollapsed}
              onSearchSubmitted={handleSearchSubmitted}
            />

            {/* Kết quả */}
            <div
              ref={resultsAnchorRef}
              className="min-w-0 scroll-mt-16 max-md:[&_button]:min-h-[44px]"
            >
              <ResultsSection search={search} onDateSelect={onDateSelect} onAddEvent={onAddEvent} />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 pb-safe-min md:py-3 border-t border-line bg-paper-rail/95 md:bg-paper-rail backdrop-blur-md md:backdrop-blur-none">
            <p className="text-[11px] max-md:text-[12px] text-ink-soft md:text-ink-mute leading-relaxed">
              Trạch Nhật Cá Nhân · Lưu Nhật Các
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary min-h-[44px] md:min-h-0 inline-flex items-center justify-center focus-ring"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default TrachNhatPanel;
