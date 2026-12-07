import React from 'react';
import { ArrowRight, Bell, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  CalendarEvent,
  DayCategory,
  DayScore,
  LunarDateInfo,
} from '../../core/types';
import type { UpcomingHoliday } from '../../core/calendar_engine';
import type { UpcomingSpecialEvent } from '../../data/db';
import { formatDMY, formatDaysLeft } from '../../core/date_utils';

const categoryColor: Record<DayCategory, string> = {
  excellent: 'bg-emerald-400',
  good: 'bg-sky-400',
  neutral: 'bg-slate-400',
  caution: 'bg-red-400',
};

const eventTypeLabel: Record<CalendarEvent['type'], string> = {
  anniversary: 'Kỷ niệm',
  birthday: 'Sinh nhật',
  event: 'Sự kiện',
  note: 'Ghi chú',
};

export interface CalendarDayDetailSidebarProps {
  selectedDay: Date;
  selectedDayDetail: LunarDateInfo | null;
  selectedDayHoliday: string | null;
  dayScore: DayScore | null;
  scoreLabel: string;
  selectedDayEvents: CalendarEvent[];
  upcomingSpecialEvents: UpcomingSpecialEvent[];
  upcomingHolidays: UpcomingHoliday[];
  onOpenDailyDetail?: (date: Date) => void;
  onOpenModal: (mode: 'journal' | 'event') => void;
  onEditEvent: (evt: CalendarEvent) => void;
  onDeleteEvent: (evt: CalendarEvent) => void;
  onJumpToDateStr: (dateStr: string) => void;
}

/**
 * Cột phải màn hình Lịch cá nhân: Chi tiết ngày, Sự kiện đặc biệt và Ngày lễ Việt Nam sắp tới.
 */
const CalendarDayDetailSidebar: React.FC<CalendarDayDetailSidebarProps> = ({
  selectedDay,
  selectedDayDetail,
  selectedDayHoliday,
  dayScore,
  scoreLabel,
  selectedDayEvents,
  upcomingSpecialEvents,
  upcomingHolidays,
  onOpenDailyDetail,
  onOpenModal,
  onEditEvent,
  onDeleteEvent,
  onJumpToDateStr,
}) => {
  const showSpecialEventsCard =
    selectedDayEvents.length > 0 || upcomingSpecialEvents.length > 0;
  const showHolidaysCard = !!selectedDayHoliday || upcomingHolidays.length > 0;

  return (
    <div className="space-y-4 min-w-0">
      {/* 1. Card Chi tiết ngày */}
      <div className="card">
        <h3 className="text-base font-bold text-white mb-3">
          📅 Chi tiết ngày ({formatDMY(selectedDay)})
        </h3>

        {selectedDayDetail ? (
          <div className="space-y-3">
            {selectedDayHoliday && (
              <div className="px-3 py-2 rounded-lg bg-purple-950/60 border border-purple-400/50 text-purple-200 text-sm font-medium flex items-center gap-2">
                <span className="text-base leading-none">🪷</span>
                <span>{selectedDayHoliday}</span>
              </div>
            )}

            <div>
              <p className="text-sm text-amber-400">
                Âm lịch:{' '}
                {selectedDayDetail.lunarDay === 15 ? 'Ngày Rằm' : selectedDayDetail.lunarDayName}{' '}
                {selectedDayDetail.lunarMonthName}
              </p>
              <p className="text-sm text-slate-400 mt-0.5">
                Ngày {selectedDayDetail.dayCanChi} • Tháng {selectedDayDetail.monthCanChi}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="badge-gold">Trực: {selectedDayDetail.zhi}</span>
                <span className="badge-sky">Sao: {selectedDayDetail.xiu}</span>
                <span className={selectedDayDetail.isHuangDao ? 'badge-emerald' : 'badge-red'}>
                  {selectedDayDetail.isHuangDao ? 'Hoàng Đạo' : 'Hắc Đạo'}
                </span>
              </div>
            </div>

            {dayScore && (
              <div className="pt-2 border-t border-slate-700/30">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-slate-400">{scoreLabel}</span>
                  <span className="text-white font-bold num-tabular">
                    {dayScore.overall}/100
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${categoryColor[dayScore.category]}`}
                    style={{ width: `${dayScore.overall}%` }}
                  />
                </div>
                <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                  {dayScore.summary}
                </p>
                {dayScore.details.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {dayScore.details.slice(0, 4).map((d, i) => (
                      <li key={i} className="text-xs text-slate-500 leading-relaxed">
                        • {d}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {onOpenDailyDetail && (
              <button
                type="button"
                onClick={() => onOpenDailyDetail(selectedDay)}
                className="w-full mt-2 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all focus-ring"
              >
                <span>Xem Chi tiết Nhật Vận</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Chọn một ngày để xem chi tiết</p>
        )}
      </div>

      {/* 2. Card Sự kiện đặc biệt */}
      {showSpecialEventsCard && (
        <div className="card border-rose-500/30">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-base font-bold text-rose-200 flex items-center gap-1.5">
              <span>✨</span>
              <span>Sự kiện cá nhân</span>
            </h4>
            <div className="flex gap-1">
              <button
                onClick={() => onOpenModal('event')}
                className="btn-primary text-xs py-1 px-2 flex items-center gap-1"
                title="Thêm sự kiện cá nhân"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                onClick={() => onOpenModal('journal')}
                className="btn-rose text-xs py-1 px-2 flex items-center gap-1"
                title="Thêm nhật ký"
              >
                📝
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {selectedDayEvents.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                  Trong ngày {formatDMY(selectedDay)}
                </p>
                {selectedDayEvents.map((evt, i) => (
                  <div
                    key={evt.id ?? i}
                    className="text-sm leading-relaxed rounded-lg px-3 py-2.5 bg-gradient-to-br from-rose-950/70 via-amber-950/35 to-rose-900/50 border border-rose-400/50 min-w-0 break-words"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-rose-100 font-semibold min-w-0 break-words">{evt.title}</p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEvent(evt)}
                          className="p-1.5 rounded-md text-rose-200/70 hover:text-amber-300 hover:bg-amber-500/15 transition-colors"
                          title="Sửa sự kiện"
                          aria-label="Sửa sự kiện"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(evt)}
                          className="p-1.5 rounded-md text-rose-200/70 hover:text-red-400 hover:bg-red-500/15 transition-colors"
                          title="Xóa sự kiện"
                          aria-label="Xóa sự kiện"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {evt.description && (
                      <p className="text-rose-200/80 text-xs mt-0.5">{evt.description}</p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      <span className="badge-rose">{eventTypeLabel[evt.type] ?? evt.type}</span>
                      {evt.isRecurring && <span className="badge-gold">🔁 Hằng năm</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {upcomingSpecialEvents.length > 0 && (
              <div
                className={
                  selectedDayEvents.length > 0
                    ? 'pt-2.5 border-t border-slate-700/40 space-y-2'
                    : 'space-y-2'
                }
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-300 flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  Nhắc nhở sắp tới (7 ngày)
                </p>
                {upcomingSpecialEvents.map((item, idx) => (
                  <div
                    key={`${item.event.id ?? idx}-${item.date}`}
                    onClick={() => onJumpToDateStr(item.date)}
                    className="w-full cursor-pointer rounded-lg px-3 py-2 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/30 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-rose-100 truncate">
                        {item.event.title}
                      </p>
                      <p className="text-xs text-amber-300/80">{formatDMY(item.date)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="badge-gold">{formatDaysLeft(item.daysLeft)}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditEvent(item.event);
                        }}
                        className="p-1.5 rounded-md text-rose-200/70 hover:text-amber-300 hover:bg-amber-500/15 transition-colors"
                        title="Sửa sự kiện"
                        aria-label="Sửa sự kiện"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEvent(item.event);
                        }}
                        className="p-1.5 rounded-md text-rose-200/70 hover:text-red-400 hover:bg-red-500/15 transition-colors"
                        title="Xóa sự kiện"
                        aria-label="Xóa sự kiện"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Card Ngày lễ */}
      {showHolidaysCard && (
        <div className="card border-purple-500/30">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg leading-none">🪷</span>
            <h4 className="text-base font-bold text-purple-200">Ngày lễ</h4>
          </div>

          <div className="space-y-3">
            {selectedDayHoliday && (
              <div className="rounded-lg px-3 py-2.5 bg-purple-950/60 border border-purple-400/50">
                <p className="text-xs text-purple-300/80">Ngày lễ ({formatDMY(selectedDay)})</p>
                <p className="text-sm font-bold text-purple-100 mt-0.5">🪷 {selectedDayHoliday}</p>
              </div>
            )}

            {upcomingHolidays.length > 0 && (
              <div
                className={
                  selectedDayHoliday
                    ? 'pt-2.5 border-t border-slate-700/40 space-y-2'
                    : 'space-y-2'
                }
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-purple-300" />
                  Nhắc nhở lễ hội sắp tới (7 ngày)
                </p>
                {upcomingHolidays.map((h, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onJumpToDateStr(h.date)}
                    className="w-full text-left rounded-lg px-3 py-2 bg-purple-950/40 hover:bg-purple-950/70 border border-purple-500/30 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-purple-100 truncate">🪷 {h.name}</p>
                      <p className="text-xs text-purple-300/80">
                        {formatDMY(h.date)} ({h.lunarLabel})
                      </p>
                    </div>
                    <span className="badge-lotus shrink-0">{formatDaysLeft(h.daysLeft)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarDayDetailSidebar;
