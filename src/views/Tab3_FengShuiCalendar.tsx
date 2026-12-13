import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { hasFullNatalProfile, meetsProfileRequirement } from '../core/auth';
import type {
  CalendarEvent,
  DayCategory,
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
import { formatIsoDate, formatLunarMonthShort } from '../core/date_utils';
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
import { motion } from 'motion/react';
import { useHorizontalSwipe } from '../components/shared/useHorizontalSwipe';
import { useShouldReduceMotion } from '../components/vendor/animate-ui/utils';

/** Khoá localStorage: người dùng đã vuốt đổi tháng ít nhất 1 lần → ẩn gợi ý. */
const SWIPE_HINT_KEY = 'lnc4tl.monthSwipeHintSeen';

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

const dayOfWeekHeaders = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const categoryCalClass: Record<DayCategory, string> = {
  excellent: 'cal-excellent',
  good: 'cal-good',
  neutral: 'cal-neutral',
  caution: 'cal-caution',
};

const categoryLabel: Record<DayCategory, string> = {
  excellent: 'Đại Cát',
  good: 'Tốt',
  neutral: 'Bình Thường',
  caution: 'Cần Tránh',
};

const categoryColor: Record<DayCategory, string> = {
  excellent: 'bg-emerald-400',
  good: 'bg-sky-400',
  neutral: 'bg-slate-400',
  caution: 'bg-red-400',
};

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const matchDay = (e: CalendarEvent, key: string): boolean =>
  e.solarDate === key ||
  (!!e.isRecurring &&
    (e.solarDate.slice(5) === key.slice(5) ||
      (e.solarDate.slice(5) === '02-29' &&
        key.slice(5) === '02-28' &&
        !isLeap(+key.slice(0, 4)))));

const monthNames = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

interface DayCellData {
  date: Date;
  solarDay: number;
  lunarDay: number;
  lunarDayName: string;
  holidayName: string | null;
  score: DayScore | null;
  isCurrentMonth: boolean;
  isToday: boolean;
}

const formatCellLunarLabel = (lunarDay: number): string => {
  if (lunarDay === 0) return '—';
  if (lunarDay === 1) return 'Mùng 1';
  if (lunarDay === 15) return 'Ngày Rằm';
  return `${lunarDay}`;
};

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
    setSelectedDayEvents(events.filter((e) => matchDay(e, key)));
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
  const [swipeHintSeen, setSwipeHintSeen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SWIPE_HINT_KEY) === '1';
    } catch {
      return true;
    }
  });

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
  const markSwiped = () => {
    if (swipeHintSeen) return;
    setSwipeHintSeen(true);
    try {
      localStorage.setItem(SWIPE_HINT_KEY, '1');
    } catch {
      /* bỏ qua */
    }
  };
  const monthSwipe = useHorizontalSwipe({
    onSwipeLeft: () => {
      markSwiped();
      goMonth(1);
    },
    onSwipeRight: () => {
      markSwiped();
      goMonth(-1);
    },
  });

  const dayHasEvents = (date: Date): boolean => {
    const key = formatIsoDate(date);
    return events.some((e) => matchDay(e, key));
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
          <CalendarDays className="w-5 h-5 text-amber-400 shrink-0" strokeWidth={1.5} />
          <h1 className="text-base md:text-lg font-bold text-white truncate py-[0.08em]">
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
            <CalendarPlus className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={1.5} />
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
            <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate py-[0.08em]">Tìm Ngày Đẹp</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 md:gap-4 min-w-0">
        {/* Calendar (2/3) */}
        {/* Vùng nhận vuốt đổi tháng: thẻ tiêu đề tháng + lưới ngày */}
        <div className="xl:col-span-2 min-w-0" {...monthSwipe}>
          <div className="card max-md:rounded-[16px] max-md:p-2 mb-2 md:mb-4">
            <div className="flex items-center justify-between gap-1.5 md:gap-2">
              <button
                type="button"
                onClick={() => goMonth(-1)}
                aria-label="Tháng trước"
                className="max-md:hidden btn-secondary p-1.5 min-[380px]:p-2 min-w-[34px] min-h-[36px] min-[380px]:min-w-[40px] min-[380px]:min-h-[40px] md:min-w-[44px] md:min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <div className="max-md:text-left max-md:pl-1.5 md:text-center min-w-0 flex-1">
                <h2 className="text-[14px] min-[380px]:text-[15px] md:text-lg font-bold text-white num-tabular leading-tight whitespace-nowrap">
                  {monthNames[currentMonth]}, {currentYear}
                </h2>
                {lunarMonthInfo && (
                  <p className="text-[11px] md:text-sm text-amber-400/70 md:mt-0.5 truncate py-[0.08em]">
                    {/* Mobile: "AL tháng 11 · Bính Ngọ"; desktop: "Âm lịch: Tháng Mười Một năm Bính Ngọ" */}
                    <span className="md:hidden">
                      AL {formatLunarMonthShort(lunarMonthInfo.lunarMonth, lunarMonthInfo.isLeapMonth)} ·{' '}
                    </span>
                    <span className="hidden md:inline">Âm lịch: {lunarMonthInfo.lunarMonthName} năm </span>
                    {lunarMonthInfo.yearCanChi}
                  </p>
                )}
                {!swipeHintSeen && (
                  <p className="md:hidden text-[10px] text-slate-500 leading-tight">‹ vuốt để đổi tháng ›</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => goMonth(1)}
                aria-label="Tháng sau"
                className="max-md:hidden btn-secondary p-1.5 min-[380px]:p-2 min-w-[34px] min-h-[36px] min-[380px]:min-w-[40px] min-[380px]:min-h-[40px] md:min-w-[44px] md:min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
              {/* Mobile: 2 thao tác đầu trang thu thành nút biểu tượng ngay trong hàng tháng */}
              <div className="md:hidden flex items-center gap-1 min-[380px]:gap-1.5 shrink-0 pl-1 min-[380px]:pl-1.5 border-l border-slate-700/50">
                <button
                  type="button"
                  onClick={() => openModal('event', selectedDay)}
                  aria-label="Thêm sự kiện cho ngày đang chọn"
                  title="Thêm sự kiện"
                  className="btn-rose-gold !p-0 w-9 h-9 min-[380px]:w-10 min-[380px]:h-10 flex items-center justify-center focus-ring"
                >
                  <CalendarPlus className="w-4 h-4 text-amber-300" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRequireProfile('Tìm Ngày Đẹp', 'birth_date', () => setTrachNhatOpen(true))
                  }
                  aria-label="Tìm ngày đẹp"
                  title="Tìm Ngày Đẹp"
                  className="btn-primary !p-0 w-9 h-9 min-[380px]:w-10 min-[380px]:h-10 flex items-center justify-center focus-ring"
                >
                  <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="card max-md:rounded-[18px] flex items-center justify-center py-16">
              <div className="text-center">
                <div className="animate-spin w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-3" />
                <p className="text-slate-400 text-sm">Đang tính toán lịch...</p>
              </div>
            </div>
          ) : (
            <>
              <div className="card max-md:rounded-[16px] max-md:p-2">
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 md:gap-1.5 mb-1.5 md:mb-2">
                  {dayOfWeekHeaders.map((h) => (
                    <div
                      key={h}
                      className="text-center text-xs md:text-sm font-medium text-slate-500 py-1"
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
                        onClick={() => handleDayClick(cell)}
                        onDoubleClick={() => handleRequestDailyDetail(cell.date)}
                        title={
                          onOpenDailyDetail
                            ? 'Bấm để xem nhanh • Bấm đúp để mở Chi tiết Nhật Vận'
                            : undefined
                        }
                        className={`relative min-w-0 p-1 md:p-1.5 rounded-lg border text-center leading-normal transition-all duration-150 min-h-[46px] md:min-h-[66px] focus-ring
                          ${cell.isCurrentMonth ? '' : 'opacity-30'}
                          ${calClass}
                          ${selected ? 'ring-2 ring-amber-400 shadow-md shadow-amber-500/15' : ''}
                          ${cell.isToday && !selected ? 'ring-1 ring-sky-400/60' : ''}
                          ${!calClass ? 'border-slate-700/35 hover:border-slate-500/60' : 'hover:brightness-110'}
                        `}
                      >
                        <div className="text-sm md:text-base font-semibold num-tabular">
                          {cell.solarDay}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 truncate py-[0.08em] num-tabular ${
                            isSpecialLunar
                              ? 'text-amber-300 font-semibold'
                              : hasEvents
                              ? 'text-rose-200/90'
                              : isHoliday
                              ? 'text-purple-200/90'
                              : 'text-slate-400'
                          }`}
                        >
                          {/* Mobile ô hẹp: ngày âm chỉ là số (Mùng 1 → "1", Rằm → "15", vẫn tô vàng); desktop giữ nhãn đầy đủ */}
                          <span className="md:hidden">
                            {cell.lunarDay === 0 ? '—' : cell.lunarDay}
                          </span>
                          <span className="hidden md:inline">{formatCellLunarLabel(cell.lunarDay)}</span>
                        </div>
                        {hasEvents && (
                          <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-gradient-to-r from-rose-400 to-amber-300 shadow-sm" />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </div>

              <div className="md:hidden mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
                <span className="flex items-center gap-1 text-rose-200"><i className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-rose-400 via-amber-300 to-rose-500" />Sự kiện</span>
                <span className="flex items-center gap-1 text-purple-200"><i className="w-2.5 h-2.5 rounded-sm bg-purple-500/80" />Ngày lễ</span>
                {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
                  <span key={cat} className="flex items-center gap-1 text-slate-400">
                    <i className={`w-2.5 h-2.5 rounded-sm ${categoryColor[cat]}`} />
                    {categoryLabel[cat]}
                  </span>
                ))}
              </div>
              <div className="hidden md:block mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-x-4 md:gap-x-6 gap-y-1.5 md:gap-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-rose-400 via-amber-300 to-rose-500 border border-amber-300 shadow-sm shrink-0" />
                    <span className="text-xs md:text-sm font-medium text-rose-200">
                      💖 Sự kiện cá nhân (Hồng Golden)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-purple-500/80 border border-purple-300 shadow-sm shrink-0" />
                    <span className="text-xs md:text-sm font-medium text-purple-200">
                      🪷 Ngày lễ Việt Nam
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-3.5 md:gap-x-4 gap-y-1.5 md:gap-y-2">
                  {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
                    <div key={cat} className="flex items-center gap-1.5">
                      <div className={`w-3 h-3 rounded shrink-0 ${categoryColor[cat]}`} />
                      <span className="text-xs md:text-sm text-slate-400">{categoryLabel[cat]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Cột phải */}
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
