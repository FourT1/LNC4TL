// ============================================================================
// daily/DateBanner.tsx — Thanh ngày đầu màn Nhật Vận (mobile vuốt ngang để đổi ngày, desktop có nút ‹ ›)
// ============================================================================
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';
import { formatLunarShort } from '../../core/date_utils';
import type { useHorizontalSwipe } from '../shared/useHorizontalSwipe';
import { formatDateVN } from './daily_helpers';

interface DateBannerProps {
  currentDate: Date;
  lunarInfo: LunarDateInfo | null;
  isViewingToday: boolean;
  daySwipe: ReturnType<typeof useHorizontalSwipe>;
  onGoDay: (delta: number) => void;
  onGoToday: () => void;
}

const DateBanner: React.FC<DateBannerProps> = ({
  currentDate,
  lunarInfo,
  isViewingToday,
  daySwipe,
  onGoDay,
  onGoToday,
}) => (
  <div
    {...daySwipe}
    className={`card-glass max-md:rounded-[18px] max-md:px-2 max-md:py-1.5 md:py-4 glow-gold ${
      isViewingToday ? 'max-md:!border-accent/70 max-md:!bg-accent/15' : ''
    }`}
  >
    <div className="flex items-center justify-between gap-2 md:gap-4">
      <ChevronLeft className="md:hidden w-4 h-4 text-ink-soft/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <button
        type="button"
        onClick={() => onGoDay(-1)}
        className="max-md:hidden btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
        title="Ngày trước"
        aria-label="Ngày trước"
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
      </button>

      <div className="text-center min-w-0 flex-1">
        <div className="flex items-center justify-center gap-1.5 md:gap-2 flex-wrap">
          <h2
            className={`text-sm md:text-lg font-bold num-tabular ${
              isViewingToday ? 'max-md:text-accent-fg md:text-ink' : 'text-ink'
            }`}
          >
            {formatDateVN(currentDate)}
          </h2>
          {!isViewingToday && (
            <button
              type="button"
              onClick={onGoToday}
              className="hidden md:inline-flex px-2 py-0.5 rounded-md text-[11px] max-md:text-[12px] font-semibold bg-accent/15 text-accent-fg border border-accent/40 hover:bg-accent/25 items-center transition-colors focus-ring"
            >
              Về hôm nay
            </button>
          )}
        </div>
        {/* Mobile: âm lịch + can chi + tiết khí gộp MỘT dòng 11px, cắt ngắn khi quá dài */}
        {lunarInfo && (
          <p
            className="md:hidden mt-0.5 text-[11px] max-md:text-[12px] leading-snug truncate py-[0.08em]"
            title={`Âm lịch: ${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName} — Ngày ${lunarInfo.dayCanChi}, năm ${lunarInfo.yearCanChi} (${lunarInfo.zodiac})${lunarInfo.jieQi ? ` — Tiết ${lunarInfo.jieQi}` : ''}`}
          >
            <span className="text-accent-fg font-medium num-tabular">
              AL {formatLunarShort(lunarInfo.lunarDay, lunarInfo.lunarMonth, lunarInfo.isLeapMonth)}
            </span>
            <span className="text-ink-soft">
              {' · '}
              {lunarInfo.dayCanChi} · {lunarInfo.yearCanChi}
            </span>
            {lunarInfo.jieQi && <span className="text-emerald-700"> · {lunarInfo.jieQi}</span>}
          </p>
        )}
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

      <ChevronRight className="md:hidden w-4 h-4 text-ink-soft/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <button
        type="button"
        onClick={() => onGoDay(1)}
        className="max-md:hidden btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
        title="Ngày kế tiếp"
        aria-label="Ngày kế tiếp"
      >
        <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </div>
  </div>
);

export default DateBanner;
