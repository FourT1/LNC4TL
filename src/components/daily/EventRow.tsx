// ============================================================================
// daily/EventRow.tsx — Một dòng sự kiện gọn (mobile): thời điểm, tên, sửa / xoá
// ============================================================================
import React from 'react';
import { Pencil, Repeat, Trash2 } from 'lucide-react';
import type { CalendarEvent } from '../../core/types';

interface EventRowProps {
  event: CalendarEvent;
  /** "Hôm nay", "Ngày mai", "Còn 3 ngày"… (bỏ trống khi danh sách chỉ của một ngày) */
  when?: string;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => void;
}

const EventRow: React.FC<EventRowProps> = ({ event, when, onEdit, onDelete }) => (
  <li className="flex items-center gap-2 min-h-[44px] border-t border-line/70 text-sm">
    {when && <span className="w-[76px] shrink-0 text-ink-soft num-tabular">{when}</span>}
    <span className="min-w-0 flex-1 py-2">
      <span className="font-medium text-ink break-words">{event.title}</span>
      {event.isRecurring && (
        <Repeat
          className="inline w-3.5 h-3.5 ml-1.5 text-ink-soft align-[-2px]"
          strokeWidth={1.5}
          aria-label="Lặp hằng năm"
        />
      )}
      {event.description && (
        <span className="block text-xs text-ink-soft break-words">{event.description}</span>
      )}
    </span>
    <span className="flex shrink-0 -mr-2">
      <button
        type="button"
        onClick={() => onEdit(event)}
        aria-label={`Sửa sự kiện ${event.title}`}
        className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-ink-soft hover:text-accent-fg focus-ring"
      >
        <Pencil className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(event)}
        aria-label={`Xóa sự kiện ${event.title}`}
        className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-ink-soft hover:text-red-700 focus-ring"
      >
        <Trash2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </span>
  </li>
);

export default EventRow;
