// ============================================================================
// daily/DayEventsCard.tsx — Danh sách sự kiện của ngày đang xem
// ============================================================================
import React from 'react';
import type { CalendarEvent } from '../../core/types';

interface DayEventsCardProps {
  events: CalendarEvent[];
}

const DayEventsCard: React.FC<DayEventsCardProps> = ({ events }) => (
  <div className="card-glass max-md:rounded-[16px] max-md:p-3.5">
    <h4 className="text-sm font-bold text-ink mb-2">📌 Sự kiện trong ngày</h4>
    <div className="space-y-2">
      {events.map((evt, i) => (
        <div
          key={evt.id ?? i}
          className="text-sm leading-relaxed bg-paper-sunk/50 rounded-lg px-3 py-2.5 border border-line/30 min-w-0 break-words"
        >
          <p className="text-ink font-medium">{evt.title}</p>
          {evt.description && (
            <p className="text-ink-soft mt-0.5">{evt.description}</p>
          )}
        </div>
      ))}
    </div>
  </div>
);

export default DayEventsCard;
