// ============================================================================
// daily/DateBanner.tsx — Thanh ngày đầu màn Nhật Vận trên Windows (điện thoại dùng DayBar)
// ============================================================================
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';
import { formatDateVN } from './daily_helpers';

interface DateBannerProps {
  currentDate: Date;
  lunarInfo: LunarDateInfo | null;
  isViewingToday: boolean;
  onGoDay: (delta: number) => void;
  onGoToday: () => void;
}

const DateBanner: React.FC<DateBannerProps> = ({
  currentDate,
  lunarInfo,
  isViewingToday,
  onGoDay,
  onGoToday,
}) => (
  <div
    className="card-glass md:py-4 glow-gold"
  >
    <div className="flex items-center justify-between gap-2 md:gap-4">
      <button
        type="button"
        onClick={() => onGoDay(-1)}
        className="btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
        title="Ngày trước"
        aria-label="Ngày trước"
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
      </button>

      <div className="text-center min-w-0 flex-1">
        <div className="flex items-center justify-center gap-1.5 md:gap-2 flex-wrap">
          <h2
            className="text-sm md:text-lg font-bold num-tabular text-ink"
          >
            {formatDateVN(currentDate)}
          </h2>
          {!isViewingToday && (
            <button
              type="button"
              onClick={onGoToday}
              className="hidden md:inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-accent/15 text-accent-fg border border-accent/40 hover:bg-accent/25 items-center transition-colors focus-ring"
            >
              Về hôm nay
            </button>
          )}
        </div>
        {lunarInfo && (
          <div className="hidden md:flex mt-1 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-sm">
            <span className="text-accent-fg font-medium">
              Âm lịch: {lunarInfo.lunarDayName} {lunarInfo.lunarMonthName}
              {lunarInfo.isLeapMonth ? ' (nhuận)' : ''}
            </span>
            <span className="text-ink-soft">
              Ngày {lunarInfo.dayCanChi} — Năm {lunarInfo.yearCanChi} ({lunarInfo.zodiac})
            </span>
            {lunarInfo.jieQi && (
              <span className="text-emerald-700">🌿 Tiết: {lunarInfo.jieQi}</span>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onGoDay(1)}
        className="btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
        title="Ngày kế tiếp"
        aria-label="Ngày kế tiếp"
      >
        <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </div>
  </div>
);

export default DateBanner;
