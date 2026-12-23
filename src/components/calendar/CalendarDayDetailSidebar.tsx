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
import { formatDMY, formatDaysLeft, formatLunarShort } from '../../core/date_utils';
import DayMascotCardLayer from '../theme/DayMascotCardLayer';
import DayMascotCorner, { DAY_MASCOT_CORNER_PAD } from '../theme/DayMascotCorner';

const categoryColor: Record<DayCategory, string> = {
  excellent: 'bg-emerald-700',
  good: 'bg-sky-700',
  neutral: 'bg-line-strong',
  caution: 'bg-red-700',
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
  /** Giới tính hồ sơ để chọn bộ linh vật ngày; chưa có hồ sơ → bộ Nam. */
  mascotGender?: '男' | '女';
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
  mascotGender,
}) => {
  const showSpecialEventsCard =
    selectedDayEvents.length > 0 || upcomingSpecialEvents.length > 0;
  const showHolidaysCard = !!selectedDayHoliday || upcomingHolidays.length > 0;

  return (
    <div className="space-y-3 md:space-y-4 min-w-0">
      {/* 1. Card Chi tiết ngày — linh vật ngày (Địa Chi × giới tính) phủ nền 45% */}
      <div className="card max-md:rounded-[16px] max-md:p-3.5 relative overflow-hidden isolate">
        <DayMascotCardLayer info={selectedDayDetail} date={selectedDay} gender={mascotGender} />
        <DayMascotCorner info={selectedDayDetail} date={selectedDay} gender={mascotGender} />
        <div className="relative z-10">
          <h3 className={`text-[16px] md:text-base font-bold text-ink mb-2 md:mb-3 num-tabular ${DAY_MASCOT_CORNER_PAD}`}>
            📅 Chi tiết ngày ({formatDMY(selectedDay)})
          </h3>

          {selectedDayDetail ? (
            <div className="space-y-2.5 md:space-y-3">
              {selectedDayHoliday && (
                <div className="max-md:mr-[88px] px-3 py-2 rounded-lg bg-purple-100/60 border border-purple-600/50 text-purple-700 text-sm font-medium flex items-center gap-2">
                  <span className="text-base leading-none">🪷</span>
                  <span>{selectedDayHoliday}</span>
                </div>
              )}

              <div className={DAY_MASCOT_CORNER_PAD}>
                <p className="text-[14px] md:text-sm text-accent-fg">
                  {/* Mobile: "AL: 5/11" (tháng nhuận "5/4n"); desktop giữ chữ đầy đủ */}
                  <span className="md:hidden num-tabular">
                    AL:{' '}
                    {formatLunarShort(
                      selectedDayDetail.lunarDay,
                      selectedDayDetail.lunarMonth,
                      selectedDayDetail.isLeapMonth
                    )}
                  </span>
                  <span className="hidden md:inline">
                    Âm lịch:{' '}
                    {selectedDayDetail.lunarDay === 15 ? 'Ngày Rằm' : selectedDayDetail.lunarDayName}{' '}
                    {selectedDayDetail.lunarMonthName}
                  </span>
                </p>
                <p className="text-[14px] md:text-sm text-ink-soft mt-0.5">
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
                <div className="pt-2 border-t border-line/30">
                  <div className="flex items-center justify-between gap-2 text-sm mb-1">
                    <span className="text-ink-soft min-w-0 truncate py-[0.08em]">{scoreLabel}</span>
                    <span className="text-ink font-bold num-tabular shrink-0">
                      {dayScore.overall}/100
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-paper-sunk rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${categoryColor[dayScore.category]}`}
                      style={{ width: `${dayScore.overall}%` }}
                    />
                  </div>
                  <p className="text-[14px] md:text-sm text-ink-soft mt-1 leading-relaxed max-md:line-clamp-2">
                    {dayScore.summary}
                  </p>
                  {/* Mobile bỏ phân tích điểm chi tiết (đã có ở Nhật Vận) để thẻ gọn */}
                  {dayScore.details.length > 0 && (
                    <ul className="hidden md:block mt-1 space-y-0.5">
                      {dayScore.details.slice(0, 4).map((d, i) => (
                        <li key={i} className="text-xs text-ink-mute leading-relaxed">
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
                  className="w-full md:mt-2 min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/40 text-accent-fg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all focus-ring"
                >
                  <span>Xem Chi tiết Nhật Vận</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-mute">Chọn một ngày để xem chi tiết</p>
          )}
        </div>
      </div>

      {/* 2. Card Sự kiện đặc biệt */}
      {showSpecialEventsCard && (
        <div className="card max-md:rounded-[18px] max-md:p-4 border-rose-600/30">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h4 className="text-base font-bold text-rose-700 flex items-center gap-1.5 min-w-0">
              <span>✨</span>
              <span className="truncate py-[0.08em]">Sự kiện cá nhân</span>
            </h4>
            <div className="flex gap-1.5 md:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenModal('event')}
                className="btn-primary btn-quiet text-xs py-1 px-2 max-md:min-w-[44px] max-md:min-h-[44px] flex items-center justify-center gap-1 focus-ring"
                title="Thêm sự kiện cá nhân"
                aria-label="Thêm sự kiện cá nhân"
              >
                <Plus className="w-4 h-4 md:w-3 md:h-3" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('journal')}
                className="btn-rose text-xs py-1 px-2 max-md:min-w-[44px] max-md:min-h-[44px] flex items-center justify-center gap-1 focus-ring"
                title="Thêm nhật ký"
                aria-label="Thêm nhật ký"
              >
                📝
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {selectedDayEvents.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-fg/90 num-tabular">
                  Trong ngày {formatDMY(selectedDay)}
                </p>
                {selectedDayEvents.map((evt, i) => (
                  <div
                    key={evt.id ?? i}
                    className="text-sm leading-relaxed rounded-lg px-3 py-2.5 bg-gradient-to-br from-rose-100/70 via-accent/10 to-rose-100/50 border border-rose-600/50 min-w-0 break-words"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-rose-700 font-semibold min-w-0 break-words">{evt.title}</p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEvent(evt)}
                          className="p-1.5 max-md:min-w-[44px] max-md:min-h-[44px] inline-flex items-center justify-center rounded-md text-rose-700/70 hover:text-accent-fg hover:bg-accent/15 transition-colors focus-ring"
                          title="Sửa sự kiện"
                          aria-label="Sửa sự kiện"
                        >
                          <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(evt)}
                          className="p-1.5 max-md:min-w-[44px] max-md:min-h-[44px] inline-flex items-center justify-center rounded-md text-rose-700/70 hover:text-red-700 hover:bg-red-600/15 transition-colors focus-ring"
                          title="Xóa sự kiện"
                          aria-label="Xóa sự kiện"
                        >
                          <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                    {evt.description && (
                      <p className="text-rose-700/80 text-xs mt-0.5">{evt.description}</p>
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
                    ? 'pt-2.5 border-t border-line/40 space-y-2'
                    : 'space-y-2'
                }
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-accent-fg shrink-0" strokeWidth={1.5} />
                  Nhắc nhở sắp tới (7 ngày)
                </p>
                {upcomingSpecialEvents.map((item, idx) => (
                  <div
                    key={`${item.event.id ?? idx}-${item.date}`}
                    onClick={() => onJumpToDateStr(item.date)}
                    className="w-full min-h-[44px] cursor-pointer rounded-lg px-3 py-2 bg-rose-100/40 hover:bg-rose-100/70 border border-rose-600/30 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-rose-700 truncate py-[0.08em]">
                        {item.event.title}
                      </p>
                      <p className="text-xs text-accent-fg/80 num-tabular">{formatDMY(item.date)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="badge-gold num-tabular">{formatDaysLeft(item.daysLeft)}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditEvent(item.event);
                        }}
                        className="p-1.5 max-md:min-w-[44px] max-md:min-h-[44px] inline-flex items-center justify-center rounded-md text-rose-700/70 hover:text-accent-fg hover:bg-accent/15 transition-colors focus-ring"
                        title="Sửa sự kiện"
                        aria-label="Sửa sự kiện"
                      >
                        <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEvent(item.event);
                        }}
                        className="p-1.5 max-md:min-w-[44px] max-md:min-h-[44px] inline-flex items-center justify-center rounded-md text-rose-700/70 hover:text-red-700 hover:bg-red-600/15 transition-colors focus-ring"
                        title="Xóa sự kiện"
                        aria-label="Xóa sự kiện"
                      >
                        <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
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
        <div className="card max-md:rounded-[18px] max-md:p-4 border-purple-600/30">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg leading-none">🪷</span>
            <h4 className="text-base font-bold text-purple-700">Ngày lễ</h4>
          </div>

          <div className="space-y-3">
            {selectedDayHoliday && (
              <div className="rounded-lg px-3 py-2.5 bg-purple-100/60 border border-purple-600/50">
                <p className="text-xs text-purple-700/80 num-tabular">
                  Ngày lễ ({formatDMY(selectedDay)})
                </p>
                <p className="text-sm font-bold text-purple-700 mt-0.5">🪷 {selectedDayHoliday}</p>
              </div>
            )}

            {upcomingHolidays.length > 0 && (
              <div
                className={
                  selectedDayHoliday
                    ? 'pt-2.5 border-t border-line/40 space-y-2'
                    : 'space-y-2'
                }
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-purple-700 flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-purple-700 shrink-0" strokeWidth={1.5} />
                  Nhắc nhở lễ hội sắp tới (7 ngày)
                </p>
                {upcomingHolidays.map((h, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onJumpToDateStr(h.date)}
                    className="w-full min-h-[44px] text-left rounded-lg px-3 py-2 bg-purple-100/40 hover:bg-purple-100/70 border border-purple-600/30 transition-colors flex items-center justify-between gap-2 focus-ring"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-purple-700 truncate py-[0.08em]">
                        🪷 {h.name}
                      </p>
                      <p className="text-xs text-purple-700/80 num-tabular">
                        {formatDMY(h.date)} ({h.lunarLabel})
                      </p>
                    </div>
                    <span className="badge-lotus shrink-0 num-tabular">
                      {formatDaysLeft(h.daysLeft)}
                    </span>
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
