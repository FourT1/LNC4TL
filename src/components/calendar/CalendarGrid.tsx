// ============================================================================
// calendar/CalendarGrid.tsx — Lưới ngày của tháng: ô màu theo điểm, ngày lễ, sự kiện
// ============================================================================
import React from 'react';
import { motion } from 'motion/react';
import {
  categoryCalClass,
  dayOfWeekHeaders,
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
  <div className="card rounded-[16px] p-2">
    <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 mb-1.5">
      {dayOfWeekHeaders.map((h) => (
        <div
          key={h}
          className="text-center text-xs font-medium text-ink-mute py-1"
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
      className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1"
    >
      {calendarDays.map((cell, idx) => {
        const cellScore = cell.score;
        const selected = isSelectedDay(cell.date);
        const hasEvents = dayHasEvents(cell.date);
        const isHoliday = !!cell.holidayName;
        const isSpecialLunar = cell.lunarDay === 1 || cell.lunarDay === 15;

        const calClass = hasEvents
          ? 'cal-event-rose-gold'
          : isHoliday
          ? 'cal-holiday-lotus'
          : cellScore
          ? categoryCalClass[cellScore.category]
          : '';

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
            className={`relative min-w-0 p-1 rounded-lg border text-center leading-normal transition-all duration-150 min-h-[46px] focus-ring
              ${cell.isCurrentMonth ? '' : 'opacity-30'}
              ${calClass}
              ${selected ? 'ring-2 ring-accent shadow-md shadow-accent/15' : ''}
              ${cell.isToday && !selected ? 'ring-1 ring-sky-600/60' : ''}
              ${!calClass ? 'border-line/35 hover:border-line-strong/60' : 'hover:brightness-110'}
            `}
          >
            <div className="text-sm font-semibold num-tabular">
              {cell.solarDay}
            </div>
            <div
              className={`text-[11px] mt-0.5 truncate py-[0.08em] num-tabular ${
                isSpecialLunar
                  ? 'text-accent-fg font-semibold'
                  : hasEvents
                  ? 'text-rose-700/90'
                  : isHoliday
                  ? 'text-purple-700/90'
                  : 'text-ink-soft'
              }`}
            >
              {/* Ô hẹp: ngày âm chỉ là số (Mùng 1 → "1", Rằm → "15", vẫn tô vàng) */}
              <span>
                {cell.lunarDay === 0 ? '—' : cell.lunarDay}
              </span>
            </div>
            {hasEvents && (
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-gradient-to-r from-rose-700 to-accent-hover shadow-sm" />
            )}
          </button>
        );
      })}
    </motion.div>
  </div>
);

export default CalendarGrid;
