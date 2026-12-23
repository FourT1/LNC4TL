import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CalendarDays, CalendarPlus, CalendarSearch } from 'lucide-react';
import { hasFullNatalProfile, meetsProfileRequirement } from '../core/auth';
import type {
  CalendarEvent,
  DayScore,
  LunarDateInfo,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import {
  getLunarDateInfo,
  getUpcomingHolidays,
  getVietnameseHoliday,
  type UpcomingHoliday,
} from '../core/calendar_engine';
import { eventFallsOn } from '../core/calendar/event_match';
import { formatIsoDate } from '../core/date_utils';
import {
  deleteEvent,
  getEventsByMonth,
  getUpcomingSpecialEvents,
  type UpcomingSpecialEvent,
} from '../data/db';
import { getActiveProfile } from '../data/profile_store';
import JournalModal from '../components/JournalModal';
import TrachNhatPanel from '../components/TrachNhatPanel';
import { useMonthlyCalendarScores } from '../components/calendar/useMonthlyCalendarScores';
import CalendarDayDetailSidebar from '../components/calendar/CalendarDayDetailSidebar';
import CalendarGrid from '../components/calendar/CalendarGrid';
import CalendarLegend from '../components/calendar/CalendarLegend';
import MonthHeader from '../components/calendar/MonthHeader';
import SelectedDayCard from '../components/calendar/SelectedDayCard';
import type { DayCellData } from '../components/calendar/calendar_helpers';
import { useHorizontalSwipe } from '../components/shared/useHorizontalSwipe';
import { useShouldReduceMotion } from '../components/vendor/animate-ui/utils';
import { emitLacFlock } from '../components/theme/lacFlockBus';

export interface Tab3Props {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  onOpenDailyDetail?: (date: Date) => void;
  /** Báo tháng đang hiển thị trên lưới (kể cả khi bấm ‹ › mà chưa chọn ngày) → ảnh nền tháng. */
  onVisibleMonthChange?: (year: number, month0: number) => void;
  profile: PersonProfile | null;
  onRequireProfile: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
  embedded?: boolean;
}

const Tab3_FengShuiCalendar: React.FC<Tab3Props> = ({
  selectedDate,
  onDateSelect,
  onOpenDailyDetail,
  onVisibleMonthChange,
  profile,
  onRequireProfile,
  embedded = false,
}) => {
  const [currentYear, setCurrentYear] = useState(selectedDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(selectedDate.getMonth());
  const [selectedDay, setSelectedDay] = useState<Date>(selectedDate);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcomingSpecialEvents, setUpcomingSpecialEvents] = useState<UpcomingSpecialEvent[]>([]);
  const [selectedDayDetail, setSelectedDayDetail] = useState<LunarDateInfo | null>(null);
  const [selectedDayScore, setSelectedDayScore] = useState<DayScore | null>(null);
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'journal' | 'event'>('event');
  const [modalDate, setModalDate] = useState<Date>(selectedDate);
  const [modalInitialTitle, setModalInitialTitle] = useState('');
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>(undefined);
  const [trachNhatOpen, setTrachNhatOpen] = useState(false);

  const today = useMemo(() => new Date(), []);

  const { dayScores, lunarDays, loading } = useMonthlyCalendarScores(
    currentYear,
    currentMonth,
    profile
  );

  useEffect(() => {
    setSelectedDay(selectedDate);
    setCurrentYear(selectedDate.getFullYear());
    setCurrentMonth(selectedDate.getMonth());
  }, [selectedDate]);

  // Đồng bộ tháng đang xem lên App (ảnh nền & palette theo tháng của lưới Lịch — CH2)
  useEffect(() => {
    onVisibleMonthChange?.(currentYear, currentMonth);
  }, [currentYear, currentMonth, onVisibleMonthChange]);

  const reloadEventsData = useCallback(
    async (targetYear = currentYear, targetMonth0 = currentMonth) => {
      try {
        const [monthEvents, upcoming] = await Promise.all([
          getEventsByMonth(targetYear, targetMonth0 + 1),
          getUpcomingSpecialEvents(7, today),
        ]);
        setEvents(monthEvents);
        setUpcomingSpecialEvents(upcoming);
      } catch (err) {
        console.error('[Tab3] Reload events error:', err);
      }
    },
    [currentYear, currentMonth, today]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getEventsByMonth(currentYear, currentMonth + 1),
      getUpcomingSpecialEvents(7, today),
    ])
      .then(([monthEvents, upcoming]) => {
        if (cancelled) return;
        setEvents(monthEvents);
        setUpcomingSpecialEvents(upcoming);
      })
      .catch(() => {
        if (!cancelled) {
          setEvents([]);
          setUpcomingSpecialEvents([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentYear, currentMonth, today, profile?.id]);

  const upcomingHolidays = useMemo<UpcomingHoliday[]>(
    () => getUpcomingHolidays(today, 7),
    [today]
  );

  const selectedDayHoliday = useMemo<string | null>(
    () => (selectedDayDetail ? getVietnameseHoliday(selectedDayDetail) : null),
    [selectedDayDetail]
  );

  const calendarDays = useMemo((): DayCellData[] => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek < 0) startDayOfWeek = 6;

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const cells: DayCellData[] = [];

    const pushCell = (d: Date, isCurrentMonth: boolean, isToday: boolean) => {
      const key = formatIsoDate(d);
      const lunar = lunarDays.get(key);
      cells.push({
        date: d,
        solarDay: d.getDate(),
        lunarDay: lunar?.lunarDay ?? 0,
        lunarDayName: lunar?.lunarDayName ?? '',
        holidayName: lunar ? getVietnameseHoliday(lunar) : null,
        score: dayScores.get(key) ?? null,
        isCurrentMonth,
        isToday,
      });
    };

    const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      pushCell(new Date(currentYear, currentMonth - 1, prevMonthDays - i), false, false);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(currentYear, currentMonth, day);
      const isToday =
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear();
      pushCell(d, true, isToday);
    }

    const remaining = 7 - (cells.length % 7);
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        pushCell(new Date(currentYear, currentMonth + 1, i), false, false);
      }
    }

    return cells;
  }, [currentYear, currentMonth, dayScores, lunarDays, today]);

  useEffect(() => {
    const key = formatIsoDate(selectedDay);
    const cached = lunarDays.get(key);
    if (cached) {
      setSelectedDayDetail(cached);
    } else {
      try {
        setSelectedDayDetail(
          getLunarDateInfo(
            selectedDay.getFullYear(),
            selectedDay.getMonth() + 1,
            selectedDay.getDate()
          )
        );
      } catch {
        setSelectedDayDetail(null);
      }
    }
    setSelectedDayScore(dayScores.get(key) ?? null);
    setSelectedDayEvents(events.filter((e) => eventFallsOn(e, key)));
  }, [selectedDay, lunarDays, dayScores, events]);

  const handleDayClick = (cell: DayCellData) => {
    setSelectedDay(cell.date);
    onDateSelect(cell.date);
  };

  /** Kiểm tra hồ sơ đầy đủ (ngày & giờ sinh) trước khi mở Chi tiết Nhật Vận */
  const handleRequestDailyDetail = useCallback(
    (date: Date) => {
      setSelectedDay(date);
      onDateSelect(date);
      if (!onOpenDailyDetail) return;
      const latestProfile = getActiveProfile() ?? profile;
      if (meetsProfileRequirement(latestProfile, 'full_chart')) {
        onOpenDailyDetail(date);
        return;
      }
      onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {
        onOpenDailyDetail(date);
      });
    },
    [onDateSelect, onOpenDailyDetail, onRequireProfile, profile]
  );

  const jumpToDateStr = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return;
    const target = new Date(y, m - 1, d);
    setSelectedDay(target);
    onDateSelect(target);
    setCurrentYear(y);
    setCurrentMonth(m - 1);
  };

  // Hướng đổi tháng gần nhất (+1 sau, -1 trước) để lưới trượt đúng chiều
  const [monthDir, setMonthDir] = useState<1 | -1>(1);
  const reduceMotion = useShouldReduceMotion();

  const goMonth = (delta: number) => {
    setMonthDir(delta > 0 ? 1 : -1);
    let newMonth = currentMonth + delta;
    let newYear = currentYear;
    if (newMonth < 0) {
      newMonth = 11;
      newYear -= 1;
    } else if (newMonth > 11) {
      newMonth = 0;
      newYear += 1;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
  };

  // Mobile: vuốt trái → tháng sau, vuốt phải → tháng trước (thay 2 nút ‹ ›)
  const monthSwipe = useHorizontalSwipe({
    // Chim Lạc bay cùng chiều ngón tay (chỉ khi vuốt; bấm nút / chọn ngày thì không)
    onSwipeLeft: () => {
      goMonth(1);
      emitLacFlock('left');
    },
    onSwipeRight: () => {
      goMonth(-1);
      emitLacFlock('right');
    },
  });

  const dayHasEvents = (date: Date): boolean => {
    const key = formatIsoDate(date);
    return events.some((e) => eventFallsOn(e, key));
  };

  const isSelectedDay = (d: Date): boolean =>
    d.getDate() === selectedDay.getDate() &&
    d.getMonth() === selectedDay.getMonth() &&
    d.getFullYear() === selectedDay.getFullYear();

  const lunarMonthInfo = useMemo(() => {
    const midMonthDate = new Date(currentYear, currentMonth, 15);
    return lunarDays.get(formatIsoDate(midMonthDate));
  }, [currentYear, currentMonth, lunarDays]);

  const openModal = (mode: 'journal' | 'event', date?: Date, title = '') => {
    setEditingEvent(undefined);
    setModalDate(date ?? selectedDay);
    setModalInitialTitle(title);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleEditEvent = (evt: CalendarEvent) => {
    const [y, m, d] = evt.solarDate.split('-').map(Number);
    const evtDate = y && m && d ? new Date(y, m - 1, d) : selectedDay;
    setEditingEvent(evt);
    setModalDate(evtDate);
    setModalInitialTitle('');
    setModalMode('event');
    setModalOpen(true);
  };

  const handleDeleteEvent = async (evt: CalendarEvent) => {
    if (evt.id === undefined) return;
    try {
      await deleteEvent(evt.id);
      await reloadEventsData(currentYear, currentMonth);
    } catch (err) {
      console.error('[Tab3] Delete event error:', err);
    }
  };

  const handleModalSaved = async (savedSolarDate: string) => {
    const targetDateStr = savedSolarDate || formatIsoDate(modalDate);
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const targetDate = y && m && d ? new Date(y, m - 1, d) : modalDate;

    setEditingEvent(undefined);

    if (targetDateStr !== formatIsoDate(selectedDay)) {
      setSelectedDay(targetDate);
      onDateSelect(targetDate);
    }
    if (targetDate.getFullYear() !== currentYear || targetDate.getMonth() !== currentMonth) {
      setCurrentYear(targetDate.getFullYear());
      setCurrentMonth(targetDate.getMonth());
    }

    await reloadEventsData(targetDate.getFullYear(), targetDate.getMonth());
  };

  const handleTrachNhatPick = (date: Date) => {
    setSelectedDay(date);
    onDateSelect(date);
    setCurrentYear(date.getFullYear());
    setCurrentMonth(date.getMonth());
    setTrachNhatOpen(false);
  };

  const handleTrachNhatAddEvent = (date: Date, title?: string) => {
    setSelectedDay(date);
    onDateSelect(date);
    setCurrentYear(date.getFullYear());
    setCurrentMonth(date.getMonth());
    setTrachNhatOpen(false);
    openModal('event', date, title ?? '');
  };

  const isPersonalized = hasFullNatalProfile(profile);
  const scoreLabel =
    isPersonalized && profile?.name
      ? `Điểm Trạch Cát của ${profile.name}`
      : 'Điểm thiên khí chung';
  const headerTitle = profile?.name
    ? `Lịch & Trạch Cát — ${profile.name}`
    : 'Lịch & Trạch Cát Cá Nhân';

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-3 py-3 md:px-5 md:pb-5 md:pt-3' : 'px-3 py-3 md:px-5 md:pb-5 md:pt-3'
      } min-w-0 animate-fade-in`}
    >
      {/* Header + 2 nút thao tác đầu trang (Mobile chia 2 cột 44px, Desktop flex phải) */}
      <div className="hidden md:flex flex-wrap items-center gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-5 h-5 text-accent-fg shrink-0" strokeWidth={1.5} />
          <h1 className="text-base md:text-lg font-bold text-ink truncate py-[0.08em]">
            {headerTitle}
          </h1>
        </div>
        <div className="grid grid-cols-2 gap-2 w-full md:w-auto md:ml-auto md:flex md:items-center">
          <button
            type="button"
            onClick={() => openModal('event', selectedDay)}
            className="btn-rose-gold min-h-[44px] md:min-h-0 max-md:px-3 flex items-center justify-center gap-1.5 focus-ring"
            title="Thêm sự kiện cá nhân cho ngày đang chọn"
          >
            <CalendarPlus className="w-4 h-4 text-accent-fg shrink-0" strokeWidth={1.5} />
            <span className="truncate py-[0.08em]">Thêm sự kiện</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRequireProfile('Tìm Ngày Đẹp', 'birth_date', () => setTrachNhatOpen(true))
            }
            className="btn-primary min-h-[44px] md:min-h-0 max-md:px-3 flex items-center justify-center gap-1.5 focus-ring"
            title="Tìm ngày đẹp theo việc cần làm"
          >
            <CalendarSearch className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate py-[0.08em]">Tìm Ngày Đẹp</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 md:gap-4 min-w-0">
        {/* Calendar (2/3) */}
        {/* Vùng nhận vuốt đổi tháng: thẻ tiêu đề tháng + lưới ngày */}
        <div className="xl:col-span-2 min-w-0" {...monthSwipe}>
          <MonthHeader
            currentYear={currentYear}
            currentMonth={currentMonth}
            lunarMonthInfo={lunarMonthInfo}
            onGoMonth={goMonth}
            onAddEvent={() => openModal('event', selectedDay)}
            onFindGoodDay={() =>
              onRequireProfile('Tìm Ngày Đẹp', 'birth_date', () => setTrachNhatOpen(true))
            }
          />

          {loading ? (
            <div className="card max-md:rounded-[18px] flex items-center justify-center py-16">
              <div className="text-center">
                <div className="animate-spin w-6 h-6 border-2 border-accent border-t-transparent rounded-full mx-auto mb-3" />
                <p className="text-ink-soft text-sm">Đang tính toán lịch...</p>
              </div>
            </div>
          ) : (
            <>
              <CalendarGrid
                currentYear={currentYear}
                currentMonth={currentMonth}
                calendarDays={calendarDays}
                monthDir={monthDir}
                reduceMotion={reduceMotion}
                canOpenDailyDetail={!!onOpenDailyDetail}
                isSelectedDay={isSelectedDay}
                dayHasEvents={dayHasEvents}
                onDayClick={handleDayClick}
                onDayDoubleClick={handleRequestDailyDetail}
              />
              <CalendarLegend />
            </>
          )}
        </div>

        {/* Mobile: một thẻ gọn cho ngày đang chọn */}
        <SelectedDayCard
          date={selectedDay}
          info={selectedDayDetail}
          holiday={selectedDayHoliday}
          dayScore={selectedDayScore}
          personalized={isPersonalized}
          events={selectedDayEvents}
          mascotGender={profile?.gender}
          onOpenDay={onOpenDailyDetail ? handleRequestDailyDetail : undefined}
          onAddEvent={() => openModal('event', selectedDay)}
          onEditEvent={handleEditEvent}
          onDeleteEvent={handleDeleteEvent}
        />

        {/* Desktop: cột phải */}
        <CalendarDayDetailSidebar
          selectedDay={selectedDay}
          selectedDayDetail={selectedDayDetail}
          selectedDayHoliday={selectedDayHoliday}
          dayScore={selectedDayScore}
          scoreLabel={scoreLabel}
          selectedDayEvents={selectedDayEvents}
          upcomingSpecialEvents={upcomingSpecialEvents}
          upcomingHolidays={upcomingHolidays}
          onOpenDailyDetail={onOpenDailyDetail ? handleRequestDailyDetail : undefined}
          onOpenModal={(mode) => openModal(mode)}
          onEditEvent={handleEditEvent}
          onDeleteEvent={handleDeleteEvent}
          onJumpToDateStr={jumpToDateStr}
          mascotGender={profile?.gender}
        />
      </div>

      <JournalModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(undefined);
        }}
        mode={modalMode}
        date={formatIsoDate(modalDate)}
        initialTitle={modalInitialTitle}
        existingEntry={editingEvent}
        onSaved={handleModalSaved}
      />

      {trachNhatOpen && (
        <TrachNhatPanel
          selectedDate={selectedDay}
          userProfile={profile}
          onClose={() => setTrachNhatOpen(false)}
          onDateSelect={handleTrachNhatPick}
          onAddEvent={handleTrachNhatAddEvent}
        />
      )}
    </div>
  );
};

export default Tab3_FengShuiCalendar;
