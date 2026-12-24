// ============================================================================
// calendar/MonthHeader.tsx — Thẻ tiêu đề tháng: tháng dương/âm và 2 nút biểu tượng (đổi tháng bằng vuốt ngang)
// ============================================================================
import React from 'react';
import { CalendarPlus, CalendarSearch, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';
import { formatLunarMonthShort } from '../../core/date_utils';
import { monthNames } from './calendar_helpers';

interface MonthHeaderProps {
  currentYear: number;
  /** Tháng dương lịch 0..11 */
  currentMonth: number;
  lunarMonthInfo: LunarDateInfo | undefined;
  onAddEvent: () => void;
  onFindGoodDay: () => void;
}

const MonthHeader: React.FC<MonthHeaderProps> = ({
  currentYear,
  currentMonth,
  lunarMonthInfo,
  onAddEvent,
  onFindGoodDay,
}) => (
  <div className="card mb-2 rounded-[16px] p-2">
    <div className="flex items-center justify-between gap-1.5">
      {/* ‹ › mờ (chỉ báo vuốt, không bấm được) kẹp phần chữ; phần chữ căn giữa vùng còn lại (trừ 2 icon) */}
      <ChevronLeft className="w-4 h-4 text-ink-soft/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <div className="text-center min-w-0 flex-1">
        <h2 className="text-[14px] min-[380px]:text-[15px] font-bold text-ink num-tabular leading-tight whitespace-nowrap">
          {monthNames[currentMonth]}, {currentYear}
        </h2>
        {lunarMonthInfo && (
          <p className="text-[11px] text-accent-fg/70 truncate py-[0.08em]">
            {/* "AL tháng 11 · Bính Ngọ" */}
            <span>
              AL {formatLunarMonthShort(lunarMonthInfo.lunarMonth, lunarMonthInfo.isLeapMonth)} ·{' '}
            </span>
            {lunarMonthInfo.yearCanChi}
          </p>
        )}
      </div>
      <ChevronRight className="w-4 h-4 text-ink-soft/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      {/* Mobile: 2 thao tác đầu trang thu thành nút biểu tượng ngay trong hàng tháng */}
      <div className="flex items-center gap-1 min-[380px]:gap-1.5 shrink-0 pl-1 min-[380px]:pl-1.5 border-l border-line/50">
        <button
          type="button"
          onClick={onAddEvent}
          aria-label="Thêm sự kiện cho ngày đang chọn"
          title="Thêm sự kiện"
          className="tap-44 btn-rose-gold !p-0 w-9 h-9 min-[380px]:w-10 min-[380px]:h-10 flex items-center justify-center focus-ring"
        >
          <CalendarPlus className="w-4 h-4 text-accent-fg" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={onFindGoodDay}
          aria-label="Tìm ngày đẹp"
          title="Tìm Ngày Đẹp"
          className="tap-44 btn-primary !p-0 w-9 h-9 min-[380px]:w-10 min-[380px]:h-10 flex items-center justify-center focus-ring"
        >
          <CalendarSearch className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  </div>
);

export default MonthHeader;
