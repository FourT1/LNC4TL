// ============================================================================
// calendar/CalendarGrid.tsx — Lưới ngày của tháng: nền theo điểm, chấm đỏ là sự kiện, ngày âm tím là ngày lễ
// ============================================================================
import React from 'react';
import { motion } from 'motion/react';
import {
  categoryCalClass,
  dayOfWeekHeaders,
  formatCellLunarLabel,
  type DayCellData,
} from './calendar_helpers';

interface CalendarGridProps {
  currentYear: number;
  /** Tháng dương lịch 0..11 */
  currentMonth: number;
  calendarDays: DayCellData[];
  /** Hướng đổi tháng gần nhất (+1 sau, -1 trước) */
  monthDir: 1 | -1;
  reduceMotion: boolean;
  /** Bấm đúp mở được Chi tiết Nhật Vận → hiện gợi ý trên ô */
  canOpenDailyDetail: boolean;
  isSelectedDay: (date: Date) => boolean;
  dayHasEvents: (date: Date) => boolean;
  onDayClick: (cell: DayCellData) => void;
  onDayDoubleClick: (date: Date) => void;
}

const CalendarGrid: React.FC<CalendarGridProps> = ({
  currentYear,
  currentMonth,
  calendarDays,
  monthDir,
  reduceMotion,
  canOpenDailyDetail,
  isSelectedDay,
  dayHasEvents,
  onDayClick,
  onDayDoubleClick,
}) => (
  <div className="card max-md:rounded-[16px] max-md:p-2">
    <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 md:gap-1.5 mb-1.5 md:mb-2">
      {dayOfWeekHeaders.map((h) => (
        <div
          key={h}
          className="text-center text-xs md:text-sm font-medium text-ink-mute py-1"
        >
          {h}
        </div>
      ))}
    </div>

    {/* Lưới ngày trượt nhẹ theo hướng đổi tháng (tắt khi giảm chuyển động) */}
    <motion.div
      key={`${currentYear}-${currentMonth}`}
      initial={reduceMotion ? false : { x: monthDir * 28, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 md:gap-1.5"
    >
      {calendarDays.map((cell, idx) => {
        const cellScore = cell.score;
        const selected = isSelectedDay(cell.date);
        const hasEvents = dayHasEvents(cell.date);
        const isHoliday = !!cell.holidayName;
        const isSpecialLunar = cell.lunarDay === 1 || cell.lunarDay === 15;

        // Màu nền chỉ theo điểm; sự kiện và ngày lễ có dấu riêng nên không che ngày Đại Cát
        const calClass = cellScore ? categoryCalClass[cellScore.category] : '';
        const onStrongBg = cellScore?.category === 'excellent';

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onDayClick(cell)}
            onDoubleClick={() => onDayDoubleClick(cell.date)}
            title={
              canOpenDailyDetail
                ? 'Bấm để xem nhanh • Bấm đúp để mở Chi tiết Nhật Vận'
                : undefined
            }
            className={`relative min-w-0 p-1 md:p-1.5 rounded-lg border text-center leading-normal transition-all duration-150 min-h-[46px] md:min-h-[66px] focus-ring
              ${cell.isCurrentMonth ? '' : 'opacity-30'}
              ${calClass}
              ${selected ? 'ring-2 ring-accent shadow-md shadow-accent/15' : ''}
              ${cell.isToday && !selected ? 'ring-1 ring-sky-600/60' : ''}
              ${!calClass ? 'border-line/35 hover:border-line-strong/60' : 'hover:brightness-110'}
            `}
          >
            <div className="text-sm md:text-base font-semibold num-tabular">
              {cell.solarDay}
            </div>
            <div
              className={`text-[11px] mt-0.5 truncate py-[0.08em] num-tabular ${
                isHoliday
                  ? 'text-purple-800 font-semibold'
                  : onStrongBg
                  ? `text-white ${isSpecialLunar ? 'font-semibold' : ''}`
                  : isSpecialLunar
                  ? 'text-accent-fg font-semibold'
                  : 'text-ink-soft'
              }`}
            >
              {/* Mobile ô hẹp: ngày âm chỉ là số (Mùng 1 → "1", Rằm → "15", vẫn tô vàng); desktop giữ nhãn đầy đủ */}
              <span className={isHoliday ? 'inline-block px-1.5 rounded-full bg-purple-100' : ''}>
                <span className="md:hidden">{cell.lunarDay === 0 ? '—' : cell.lunarDay}</span>
                <span className="hidden md:inline">{formatCellLunarLabel(cell.lunarDay)}</span>
              </span>
            </div>
            {hasEvents && (
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-600 ring-1 ring-paper-card" />
            )}
          </button>
        );
      })}
    </motion.div>
  </div>
);

export default CalendarGrid;
