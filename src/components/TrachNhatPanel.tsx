// ============================================================================
// TrachNhatPanel.tsx — Bảng "Trạch Nhật Cá Nhân" (entry).
// Phần thân được tách vào ./trach-nhat/: hook state tìm kiếm, cột bộ lọc,
// cột kết quả, thẻ ngày. Component không tự tính lịch, chỉ gọi engine.
// ============================================================================
import React from 'react';
import { Sparkles, X } from 'lucide-react';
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

  // Esc để đóng
  useEscapeKey(onClose);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start justify-center p-3 sm:p-6">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trach-nhat-title"
          className="w-full max-w-6xl bg-slate-950 border border-slate-700/70 rounded-2xl shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 z-20 flex items-start justify-between gap-4 px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h2
                  id="trach-nhat-title"
                  className="text-lg sm:text-xl font-bold text-white leading-tight"
                >
                  Trạch Nhật Cá Nhân
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
                  Tìm ngày đẹp theo việc cần làm — Nghi/Kỵ, Hoàng Đạo, Trực, 28 Sao, tuổi bản mệnh
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)]">
            {/* Bộ lọc */}
            <FilterSidebar search={search} userProfile={userProfile} />

            {/* Kết quả */}
            <ResultsSection search={search} onDateSelect={onDateSelect} onAddEvent={onAddEvent} />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Trạch Nhật Cá Nhân · Lưu Nhật Các
            </p>
            <button type="button" onClick={onClose} className="btn-secondary">
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrachNhatPanel;
