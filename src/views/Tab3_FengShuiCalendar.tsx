import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type {
  CalendarEvent,
  CoupleDayScore,
  DayCategory,
  LunarDateInfo,
  PersonId,
} from '../core/types';
import {
  defaultEntryPerson,
  filterByPeople,
  isBoth,
  pickDayScore,
  soloPerson,
} from '../core/people';
import {
  getLunarDateInfo,
  getUpcomingHolidays,
  getVietnameseHoliday,
  type UpcomingHoliday,
} from '../core/calendar_engine';
import { formatIsoDate } from '../core/date_utils';
import {
  addEvent,
  addJournal,
  deleteEvent,
  getEventsByMonth,
  getUpcomingSpecialEvents,
  updateEvent,
  type UpcomingSpecialEvent,
} from '../data/db';
import JournalModal from '../components/JournalModal';
import TrachNhatPanel from '../components/TrachNhatPanel';
import { useMonthlyCalendarScores } from '../components/calendar/useMonthlyCalendarScores';
import CalendarDayDetailSidebar from '../components/calendar/CalendarDayDetailSidebar';
import profilesData from '../data/profiles.json';

interface Tab3Props {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  onOpenDailyDetail?: (date: Date) => void;
  selectedPeople: PersonId[];
  embedded?: boolean;
  isSoloAccount?: boolean;
  hasBirthProfile?: boolean;
  onRequireBirthProfile?: (featureName: string, onReady: () => void) => void;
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
  score: CoupleDayScore | null;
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
  selectedPeople,
  embedded = false,
  isSoloAccount = false,
  hasBirthProfile = true,
  onRequireBirthProfile,
}) => {
  const [currentYear, setCurrentYear] = useState(selectedDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(selectedDate.getMonth());
  const [selectedDay, setSelectedDay] = useState<Date>(selectedDate);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcomingSpecialRaw, setUpcomingSpecialRaw] = useState<UpcomingSpecialEvent[]>([]);
  const [selectedDayDetail, setSelectedDayDetail] = useState<LunarDateInfo | null>(null);
  const [selectedDayScore, setSelectedDayScore] = useState<CoupleDayScore | null>(null);
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'journal' | 'event'>('event');
  const [modalDate, setModalDate] = useState<Date>(selectedDate);
  const [modalInitialTitle, setModalInitialTitle] = useState('');
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>(undefined);
  const [trachNhatOpen, setTrachNhatOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const both = !isSoloAccount && isBoth(selectedPeople);
  const solo = isSoloAccount ? 'T' : soloPerson(selectedPeople);

  const { dayScores, lunarDays, loading } = useMonthlyCalendarScores(currentYear, currentMonth);

  useEffect(() => {
    setSelectedDay(selectedDate);
    setCurrentYear(selectedDate.getFullYear());
    setCurrentMonth(selectedDate.getMonth());
  }, [selectedDate]);

  const reloadEventsData = useCallback(
    async (targetYear = currentYear, targetMonth0 = currentMonth) => {
      try {
        const [monthEvents, upcoming] = await Promise.all([
          getEventsByMonth(targetYear, targetMonth0 + 1),
          getUpcomingSpecialEvents(7, today),
        ]);
        setEvents(monthEvents);
        setUpcomingSpecialRaw(upcoming);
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
        setUpcomingSpecialRaw(upcoming);
      })
      .catch(() => {
        if (!cancelled) {
          setEvents([]);
          setUpcomingSpecialRaw([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentYear, currentMonth, today]);

  const visibleEvents = useMemo(
    () => filterByPeople(events, selectedPeople),
    [events, selectedPeople]
  );

  const upcomingSpecialEvents = useMemo(
    () =>
      upcomingSpecialRaw.filter(
        (item) => filterByPeople([item.event], selectedPeople).length > 0
      ),
    [upcomingSpecialRaw, selectedPeople]
  );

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
    setSelectedDayEvents(visibleEvents.filter((e) => matchDay(e, key)));
  }, [selectedDay, lunarDays, dayScores, visibleEvents]);

  const handleDayClick = (cell: DayCellData) => {
    setSelectedDay(cell.date);
    onDateSelect(cell.date);
  };

  const jumpToDateStr = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return;
    const target = new Date(y, m - 1, d);
    setSelectedDay(target);
    onDateSelect(target);
    setCurrentYear(y);
    setCurrentMonth(m - 1);
  };

  const goMonth = (delta: number) => {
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

  const dayHasEvents = (date: Date): boolean => {
    const key = formatIsoDate(date);
    return visibleEvents.some((e) => matchDay(e, key));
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

  const handleModalSave = async (data: any) => {
    const isEditing = modalMode === 'event' && editingEvent?.id !== undefined;
    const targetDateStr: string = data.solarDate || formatIsoDate(modalDate);
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const targetDate = y && m && d ? new Date(y, m - 1, d) : modalDate;

    try {
      if (isEditing && editingEvent) {
        await updateEvent({
          ...data,
          id: editingEvent.id,
          solarDate: targetDateStr,
        });
      } else if (modalMode === 'event') {
        await addEvent(data);
      } else {
        await addJournal(data);
      }
    } catch (err) {
      console.error('[Tab3] Save error:', err);
      throw err;
    }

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

  const activeSelectedScore = selectedDayScore
    ? pickDayScore(selectedDayScore, selectedPeople)
    : null;
  const scoreLabel = both
    ? 'Điểm cặp đôi'
    : `Điểm của ${solo === 'T' ? profilesData.T.name : profilesData.L.name}`;
  const headerTitle = both
    ? 'Lịch & Trạch Cát Đôi'
    : `Lịch & Trạch Cát — ${solo === 'T' ? profilesData.T.name : profilesData.L.name}`;

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-5 pb-5 pt-3' : 'p-5'
      } min-w-0 animate-fade-in`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <CalendarDays className="w-5 h-5 text-amber-400" />
        <h1 className="text-lg font-bold text-white">{headerTitle}</h1>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => openModal('event', selectedDay)}
            className="btn-rose-gold flex items-center gap-1.5 focus-ring"
            title="Thêm sự kiện đặc biệt cho ngày đang chọn"
          >
            <CalendarPlus className="w-4 h-4 text-amber-300" />
            Thêm sự kiện
          </button>
          <button
            type="button"
            onClick={() => {
              if (!hasBirthProfile && onRequireBirthProfile) {
                onRequireBirthProfile('Tìm Ngày Đẹp', () => setTrachNhatOpen(true));
              } else {
                setTrachNhatOpen(true);
              }
            }}
            className="btn-primary flex items-center gap-1.5 focus-ring"
            title="Tìm ngày đẹp theo việc cần làm"
          >
            <Sparkles className="w-4 h-4" />
            Tìm Ngày Đẹp
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 min-w-0">
        {/* Calendar (2/3) */}
        <div className="xl:col-span-2 min-w-0">
          <div className="card mb-4">
            <div className="flex items-center justify-between">
              <button onClick={() => goMonth(-1)} className="btn-secondary p-2">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center">
                <h2 className="text-lg font-bold text-white">
                  {monthNames[currentMonth]}, {currentYear}
                </h2>
                {lunarMonthInfo && (
                  <p className="text-sm text-amber-400/70 mt-0.5">
                    Âm lịch: {lunarMonthInfo.lunarMonthName} năm {lunarMonthInfo.yearCanChi}
                  </p>
                )}
              </div>
              <button onClick={() => goMonth(1)} className="btn-secondary p-2">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="card flex items-center justify-center py-16">
              <div className="text-center">
                <div className="animate-spin w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-3" />
                <p className="text-slate-400 text-sm">Đang tính toán lịch...</p>
              </div>
            </div>
          ) : (
            <>
              <div className="card">
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 mb-2">
                  {dayOfWeekHeaders.map((h) => (
                    <div key={h} className="text-center text-sm font-medium text-slate-500 py-1">
                      {h}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5">
                  {calendarDays.map((cell, idx) => {
                    const cellScore = cell.score
                      ? pickDayScore(cell.score, selectedPeople)
                      : null;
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
                        onDoubleClick={() => {
                          handleDayClick(cell);
                          onOpenDailyDetail?.(cell.date);
                        }}
                        title={
                          onOpenDailyDetail
                            ? 'Bấm để xem nhanh • Bấm đúp để mở Trạch Nhật chi tiết'
                            : undefined
                        }
                        className={`relative min-w-0 p-1.5 rounded-lg border text-center leading-normal transition-all duration-150 min-h-[66px] focus-ring
                          ${cell.isCurrentMonth ? '' : 'opacity-30'}
                          ${calClass}
                          ${selected ? 'ring-2 ring-amber-400 shadow-md shadow-amber-500/15' : ''}
                          ${cell.isToday && !selected ? 'ring-1 ring-sky-400/60' : ''}
                          ${!calClass ? 'border-slate-700/35 hover:border-slate-500/60' : 'hover:brightness-110'}
                        `}
                      >
                        <div className="text-base font-semibold num-tabular">{cell.solarDay}</div>
                        <div
                          className={`text-[11px] mt-0.5 truncate ${
                            isSpecialLunar
                              ? 'text-amber-300 font-semibold'
                              : hasEvents
                              ? 'text-rose-200/90'
                              : isHoliday
                              ? 'text-purple-200/90'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatCellLunarLabel(cell.lunarDay)}
                        </div>
                        {hasEvents && (
                          <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-gradient-to-r from-rose-400 to-amber-300 shadow-sm" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-rose-400 via-amber-300 to-rose-500 border border-amber-300 shadow-sm" />
                    <span className="text-sm font-medium text-rose-200">
                      💖 Sự kiện đặc biệt (Hồng Golden)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-purple-500/80 border border-purple-300 shadow-sm" />
                    <span className="text-sm font-medium text-purple-200">🪷 Ngày lễ Việt Nam</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                  {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
                    <div key={cat} className="flex items-center gap-1.5">
                      <div className={`w-3 h-3 rounded ${categoryColor[cat]}`} />
                      <span className="text-sm text-slate-400">{categoryLabel[cat]}</span>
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
          activeSelectedScore={activeSelectedScore}
          scoreLabel={scoreLabel}
          selectedDayEvents={selectedDayEvents}
          upcomingSpecialEvents={upcomingSpecialEvents}
          upcomingHolidays={upcomingHolidays}
          onOpenDailyDetail={onOpenDailyDetail}
          onOpenModal={(mode) => openModal(mode)}
          onEditEvent={handleEditEvent}
          onDeleteEvent={handleDeleteEvent}
          onJumpToDateStr={jumpToDateStr}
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
        defaultPersonId={isSoloAccount ? 'T' : defaultEntryPerson(selectedPeople)}
        isSoloAccount={isSoloAccount}
        existingEntry={editingEvent}
        onSave={handleModalSave}
      />

      {trachNhatOpen && (
        <TrachNhatPanel
          selectedDate={selectedDay}
          selectedPeople={selectedPeople}
          onClose={() => setTrachNhatOpen(false)}
          onDateSelect={handleTrachNhatPick}
          onAddEvent={handleTrachNhatAddEvent}
        />
      )}
    </div>
  );
};

export default Tab3_FengShuiCalendar;
