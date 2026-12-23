// ============================================================================
// calendar/SelectedDayCard.tsx — Thẻ gọn của ngày đang chọn, ngay dưới lưới lịch
// (chỉ mobile; desktop dùng CalendarDayDetailSidebar)
// ============================================================================
import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import type { CalendarEvent, DayScore, LunarDateInfo } from '../../core/types';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { formatLunarShort } from '../../core/date_utils';
import EventRow from '../daily/EventRow';
import NenTranhRows from '../daily/NenTranhRows';
import { formatDateVN } from '../daily/daily_helpers';
import DayMascotCorner, { DAY_MASCOT_CORNER_PAD } from '../theme/DayMascotCorner';

interface SelectedDayCardProps {
  date: Date;
  info: LunarDateInfo | null;
  holiday: string | null;
  dayScore: DayScore | null;
  /** Điểm đã tính theo lá số; false → ghi rõ là chưa theo lá số */
  personalized: boolean;
  events: CalendarEvent[];
  mascotGender?: '男' | '女' | null;
  onOpenDay?: (date: Date) => void;
  onAddEvent: () => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (event: CalendarEvent) => void;
}

const SelectedDayCard: React.FC<SelectedDayCardProps> = ({
  date,
  info,
  holiday,
  dayScore,
  personalized,
  events,
  mascotGender,
  onOpenDay,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
}) => (
  <section
    aria-label={`Ngày đang chọn: ${formatDateVN(date)}`}
    className="md:hidden card max-md:rounded-[16px] max-md:p-4 relative overflow-hidden space-y-3"
  >
    <DayMascotCorner info={info} date={date} gender={mascotGender} />
    <div className={DAY_MASCOT_CORNER_PAD}>
      <h3 className="text-base font-bold text-ink num-tabular">{formatDateVN(date)}</h3>
      {info && (
        <p className="text-sm text-ink-soft num-tabular">
          Âm lịch {formatLunarShort(info.lunarDay, info.lunarMonth, info.isLeapMonth)} · {info.dayCanChi}
        </p>
      )}
      {holiday && <p className="text-sm font-semibold text-purple-700">{holiday}</p>}
      {dayScore && (
        <p className="mt-1.5 flex items-baseline gap-2">
          <span className="text-[28px] leading-none font-bold text-ink num-tabular">{dayScore.overall}</span>
          <span className="text-base font-bold text-ink">{DAY_CATEGORY_LABEL[dayScore.category]}</span>
          {!personalized && <span className="text-xs text-ink-soft">chưa theo lá số</span>}
        </p>
      )}
    </div>

    {info && <NenTranhRows info={info} />}

    {events.length > 0 && (
      <ul aria-label="Sự kiện trong ngày">
        {events.map((event, i) => (
          <EventRow key={event.id ?? i} event={event} onEdit={onEditEvent} onDelete={onDeleteEvent} />
        ))}
      </ul>
    )}

    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={onAddEvent}
        className="btn-secondary min-h-[44px] !px-2 inline-flex items-center justify-center gap-1.5 focus-ring"
      >
        <Plus className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        Thêm sự kiện
      </button>
      {onOpenDay && (
        <button
          type="button"
          onClick={() => onOpenDay(date)}
          className="btn-primary min-h-[44px] !px-2 inline-flex items-center justify-center gap-1.5 focus-ring"
        >
          Xem ngày này
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
    </div>
  </section>
);

export default SelectedDayCard;
