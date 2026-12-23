// ============================================================================
// daily/UpcomingCard.tsx — Sự kiện và ngày lễ (điện thoại). Đang xem hôm nay: hôm nay
// trước rồi 7 ngày tới, mỗi việc một lần; xem ngày khác: chỉ việc của ngày đó.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { getUpcomingHolidays } from '../../core/calendar_engine';
import { formatDaysLeft } from '../../core/date_utils';
import type { CalendarEvent } from '../../core/types';
import { getUpcomingSpecialEvents } from '../../data/db';

interface UpcomingCardProps {
  date: Date;
  isToday: boolean;
  /** Đổi giá trị thì nạp lại (vừa lưu sự kiện hoặc vừa đồng bộ) */
  reloadKey: string;
  onAdd: () => void;
  onEdit: (event: CalendarEvent) => void;
}

interface UpcomingItem {
  key: string;
  daysLeft: number;
  title: string;
  event?: CalendarEvent;
}

const DAYS_AHEAD = 7;

const UpcomingCard: React.FC<UpcomingCardProps> = ({ date, isToday, reloadKey, onAdd, onEdit }) => {
  const [items, setItems] = useState<UpcomingItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    const daysAhead = isToday ? DAYS_AHEAD : 0;
    const holidays = getUpcomingHolidays(date, daysAhead).map<UpcomingItem>((h) => ({
      key: `le-${h.date}`,
      daysLeft: h.daysLeft,
      title: h.name,
    }));
    getUpcomingSpecialEvents(daysAhead, date)
      .catch((err: unknown) => {
        console.error('[UpcomingCard] Tải sự kiện thất bại:', err);
        return [];
      })
      .then((events) => {
        if (cancelled) return;
        const own = events.map<UpcomingItem>(({ event, date: on, daysLeft }) => ({
          key: `${event.id}-${on}`,
          daysLeft,
          title: event.title,
          event,
        }));
        setItems([...own, ...holidays].sort((a, b) => a.daysLeft - b.daysLeft));
      });
    return () => {
      cancelled = true;
    };
  }, [date, isToday, reloadKey]);

  return (
    <section aria-label="Sự kiện" className="card max-md:rounded-[16px] max-md:px-4 max-md:py-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-ink">Sự kiện</h3>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Thêm sự kiện"
          className="-mr-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-accent-fg focus-ring"
        >
          <Plus className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      {items.length === 0 ? (
        <p className="pb-2 text-sm text-ink-soft">
          {isToday ? `Không có sự kiện nào trong ${DAYS_AHEAD} ngày tới.` : 'Không có sự kiện trong ngày này.'}
        </p>
      ) : (
        <ul>
          {items.map(({ key, daysLeft, title, event }) => {
            const row = (
              <>
                {isToday && (
                  <span
                    className={`w-[86px] shrink-0 num-tabular ${
                      daysLeft === 0 ? 'font-semibold text-accent-fg' : 'text-ink-soft'
                    }`}
                  >
                    {daysLeft === 0 ? 'Hôm nay' : formatDaysLeft(daysLeft)}
                  </span>
                )}
                <span className={`min-w-0 flex-1 break-words ${event ? 'text-ink' : 'text-purple-700'}`}>
                  {title}
                  {event?.description && (
                    <span className="block text-xs text-ink-soft">{event.description}</span>
                  )}
                </span>
              </>
            );
            const rowClass = 'w-full min-h-[44px] py-2 flex items-center gap-2 text-left text-sm';
            return (
              <li key={key} className="border-t border-line/70">
                {event ? (
                  <button
                    type="button"
                    onClick={() => onEdit(event)}
                    title="Bấm để sửa sự kiện"
                    className={`${rowClass} rounded-lg focus-ring`}
                  >
                    {row}
                  </button>
                ) : (
                  <div className={rowClass}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default UpcomingCard;
