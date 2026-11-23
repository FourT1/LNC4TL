import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  CalendarPlus,
  Sparkles,
  Bell,
  Pencil,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import type {
  CoupleDayScore,
  LunarDateInfo,
  CalendarEvent,
  DayCategory,
  PersonId,
} from '../core/types';
import {
  isBoth,
  soloPerson,
  pickDayScore,
  filterByPeople,
  defaultEntryPerson,
} from '../core/people';
import {
  getLunarDateInfo,
  getVietnameseHoliday,
  getUpcomingHolidays,
  type UpcomingHoliday,
} from '../core/calendar_engine';
import { scorePaddedMonth } from '../core/trach_cat_engine';
import {
  getEventsByMonth,
  getUpcomingSpecialEvents,
  addEvent,
  updateEvent,
  deleteEvent,
  addJournal,
  type UpcomingSpecialEvent,
} from '../data/db';
import JournalModal from '../components/JournalModal';
import TrachNhatPanel from '../components/TrachNhatPanel';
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

const formatDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDisplayDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
};

const formatDaysLeft = (daysLeft: number): string => {
  if (daysLeft === 0) return 'Hôm nay 🎉';
  if (daysLeft === 1) return 'Ngày mai';
  return `Còn ${daysLeft} ngày`;
};

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// Khớp sự kiện theo ngày; sự kiện lặp hằng năm khớp theo MM-DD (29/02 -> 28/02 năm thường)
const matchDay = (e: CalendarEvent, key: string): boolean =>
  e.solarDate === key ||
  (!!e.isRecurring &&
    (e.solarDate.slice(5) === key.slice(5) ||
      (e.solarDate.slice(5) === '02-29' && key.slice(5) === '02-28' && !isLeap(+key.slice(0, 4)))));

// Cache điểm theo 'YYYY-MM' + hash hồ sơ
const hashStr = (s: string): string => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
const profileHash = hashStr(JSON.stringify(profilesData));
const scoreCache = new Map<string, CoupleDayScore[]>();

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

/**
 * Hiển thị ngày âm lịch trên ô lưới:
 * - Ngày 1 âm -> "Mùng 1"
 * - Ngày 15 âm -> "Ngày Rằm"
 * - Ngày khác -> số ngày âm
 */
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
  const [dayScores, setDayScores] = useState<Map<string, CoupleDayScore>>(new Map());
  const [lunarDays, setLunarDays] = useState<Map<string, LunarDateInfo>>(new Map());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcomingSpecialRaw, setUpcomingSpecialRaw] = useState<UpcomingSpecialEvent[]>([]);
  const [selectedDayDetail, setSelectedDayDetail] = useState<LunarDateInfo | null>(null);
  const [selectedDayScore, setSelectedDayScore] = useState<CoupleDayScore | null>(null);
  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'journal' | 'event'>('event');
  // Ngày & tiêu đề cho modal: tách khỏi selectedDay để luồng Trạch Nhật
  // có thể mở form cho một ngày khác với ngày đang xem.
  const [modalDate, setModalDate] = useState<Date>(selectedDate);
  const [modalInitialTitle, setModalInitialTitle] = useState('');
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>(undefined);
  const [trachNhatOpen, setTrachNhatOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const both = !isSoloAccount && isBoth(selectedPeople);
  const solo = isSoloAccount ? 'T' : soloPerson(selectedPeople);

  // Đồng bộ khi selectedDate từ App thay đổi (ví dụ chọn từ Popup nhắc nhở)
  useEffect(() => {
    setSelectedDay(selectedDate);
    setCurrentYear(selectedDate.getFullYear());
    setCurrentMonth(selectedDate.getMonth());
  }, [selectedDate]);

  const visibleEvents = useMemo(
    () => filterByPeople(events, selectedPeople),
    [events, selectedPeople],
  );

  // Danh sách sự kiện đặc biệt sắp tới trong 7 ngày (lọc theo người đang chọn)
  const upcomingSpecialEvents = useMemo(
    () =>
      upcomingSpecialRaw.filter((item) =>
        filterByPeople([item.event], selectedPeople).length > 0
      ),
    [upcomingSpecialRaw, selectedPeople]
  );

  // Danh sách ngày lễ Việt Nam sắp tới trong 7 ngày
  const upcomingHolidays = useMemo<UpcomingHoliday[]>(
    () => getUpcomingHolidays(today, 7),
    [today]
  );

  // Tên ngày lễ của ngày đang chọn (nếu có)
  const selectedDayHoliday = useMemo<string | null>(
    () => (selectedDayDetail ? getVietnameseHoliday(selectedDayDetail) : null),
    [selectedDayDetail]
  );

  // Generate calendar grid
  const calendarDays = useMemo((): DayCellData[] => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    // getDay(): 0=Sun, 1=Mon ... 6=Sat. We want Mon=0.
    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek < 0) startDayOfWeek = 6; // Sunday becomes 6

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const cells: DayCellData[] = [];

    // Previous month padding
    const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(currentYear, currentMonth - 1, prevMonthDays - i);
      const key = formatDate(d);
      const lunar = lunarDays.get(key);
      cells.push({
        date: d,
        solarDay: d.getDate(),
        lunarDay: lunar?.lunarDay ?? 0,
        lunarDayName: lunar?.lunarDayName ?? '',
        holidayName: lunar ? getVietnameseHoliday(lunar) : null,
        score: dayScores.get(key) ?? null,
        isCurrentMonth: false,
        isToday: false,
      });
    }

    // Current month
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(currentYear, currentMonth, day);
      const key = formatDate(d);
      const lunar = lunarDays.get(key);
      const isToday =
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear();
      cells.push({
        date: d,
        solarDay: day,
        lunarDay: lunar?.lunarDay ?? 0,
        lunarDayName: lunar?.lunarDayName ?? '',
        holidayName: lunar ? getVietnameseHoliday(lunar) : null,
        score: dayScores.get(key) ?? null,
        isCurrentMonth: true,
        isToday,
      });
    }

    // Next month padding (fill to complete last row)
    const remaining = 7 - (cells.length % 7);
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        const d = new Date(currentYear, currentMonth + 1, i);
        const key = formatDate(d);
        const lunar = lunarDays.get(key);
        cells.push({
          date: d,
          solarDay: i,
          lunarDay: lunar?.lunarDay ?? 0,
          lunarDayName: lunar?.lunarDayName ?? '',
          holidayName: lunar ? getVietnameseHoliday(lunar) : null,
          score: dayScores.get(key) ?? null,
          isCurrentMonth: false,
          isToday: false,
        });
      }
    }

    return cells;
  }, [currentYear, currentMonth, dayScores, lunarDays, today]);

  // Web Worker tính điểm tháng
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('../core/score.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      workerRef.current = null;
    }
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  // Trả null nếu kết quả đã cũ (có request mới hơn)
  const computeScores = useCallback(
    (y: number, m0: number): Promise<CoupleDayScore[] | null> => {
      const cacheKey = `${y}-${String(m0 + 1).padStart(2, '0')}${profileHash}`;
      const cached = scoreCache.get(cacheKey);
      if (cached) return Promise.resolve(cached);

      const fallback = () => {
        const scores = scorePaddedMonth(y, m0);
        scoreCache.set(cacheKey, scores);
        return scores;
      };

      const worker = workerRef.current;
      if (!worker) return Promise.resolve(fallback());

      const requestId = ++reqIdRef.current;
      return new Promise((resolve) => {
        const cleanup = () => {
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
        };
        const onMessage = (
          e: MessageEvent<{ requestId: number; scores?: CoupleDayScore[]; error?: boolean }>
        ) => {
          if (e.data.requestId !== requestId) return;
          cleanup();
          if (requestId !== reqIdRef.current) return resolve(null);
          if (e.data.error || !e.data.scores) return resolve(fallback());
          scoreCache.set(cacheKey, e.data.scores);
          resolve(e.data.scores);
        };
        const onError = () => {
          cleanup();
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          resolve(requestId === reqIdRef.current ? fallback() : null);
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({ requestId, year: y, month0: m0 });
      });
    },
    []
  );

  // Load month data
  const loadMonthData = useCallback(async (isCancelled: () => boolean = () => false) => {
    setLoading(true);
    try {
      const scoreMap = new Map<string, CoupleDayScore>();
      const lunarMap = new Map<string, LunarDateInfo>();

      // Also load some days from prev/next month for padding
      const startDate = new Date(currentYear, currentMonth, -6);
      const endDate = new Date(currentYear, currentMonth + 1, 7);

      for (
        let d = new Date(startDate);
        d <= endDate;
        d.setDate(d.getDate() + 1)
      ) {
        const key = formatDate(d);
        try {
          const lunar = getLunarDateInfo(d.getFullYear(), d.getMonth() + 1, d.getDate());
          lunarMap.set(key, lunar);
        } catch {
          // Skip errors
        }
      }
      setLunarDays(lunarMap);

      const scores = await computeScores(currentYear, currentMonth);
      if (isCancelled() || !scores) return;
      for (const s of scores) scoreMap.set(s.date, s);
      setDayScores(scoreMap);

      // Load events & upcoming 7-day special events
      try {
        const [monthEvents, upcoming] = await Promise.all([
          getEventsByMonth(currentYear, currentMonth + 1),
          getUpcomingSpecialEvents(7, today),
        ]);
        if (isCancelled()) return;
        setEvents(monthEvents);
        setUpcomingSpecialRaw(upcoming);
      } catch {
        if (!isCancelled()) {
          setEvents([]);
          setUpcomingSpecialRaw([]);
        }
      }
    } catch (err) {
      console.error('Calendar load error:', err);
    } finally {
      if (!isCancelled()) setLoading(false);
    }
  }, [currentYear, currentMonth, computeScores, today]);

  useEffect(() => {
    let cancelled = false;
    loadMonthData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadMonthData]);

  // Đồng bộ chi tiết ngày đang chọn mỗi khi dữ liệu tháng/sự kiện/bộ lọc người thay đổi.
  useEffect(() => {
    const key = formatDate(selectedDay);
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

  // Handle day click
  const handleDayClick = (cell: DayCellData) => {
    setSelectedDay(cell.date);
    onDateSelect(cell.date);
  };

  // Nhảy tới một ngày từ danh sách nhắc nhở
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

  // Check if a day has events (theo bộ lọc người)
  const dayHasEvents = (date: Date): boolean => {
    const key = formatDate(date);
    return visibleEvents.some((e) => matchDay(e, key));
  };

  const isSelectedDay = (d: Date): boolean => {
    return (
      d.getDate() === selectedDay.getDate() &&
      d.getMonth() === selectedDay.getMonth() &&
      d.getFullYear() === selectedDay.getFullYear()
    );
  };

  // Get lunar month info
  const lunarMonthInfo = useMemo(() => {
    const midMonthDate = new Date(currentYear, currentMonth, 15);
    const key = formatDate(midMonthDate);
    return lunarDays.get(key);
  }, [currentYear, currentMonth, lunarDays]);

  const reloadEventsData = async (targetYear = currentYear, targetMonth0 = currentMonth) => {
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
  };

  const openModal = (mode: 'journal' | 'event', date?: Date, title = '') => {
    setEditingEvent(undefined);
    setModalDate(date ?? selectedDay);
    setModalInitialTitle(title);
    setModalMode(mode);
    setModalOpen(true);
  };

  /** Mở modal chỉnh sửa sự kiện đã có */
  const handleEditEvent = (evt: CalendarEvent) => {
    const [y, m, d] = evt.solarDate.split('-').map(Number);
    const evtDate = y && m && d ? new Date(y, m - 1, d) : selectedDay;
    setEditingEvent(evt);
    setModalDate(evtDate);
    setModalInitialTitle('');
    setModalMode('event');
    setModalOpen(true);
  };

  /** Xóa trực tiếp sự kiện và làm mới dữ liệu */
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
    const targetDateStr: string = data.solarDate || formatDate(modalDate);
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

    const isSameDay = targetDateStr === formatDate(selectedDay);
    const isSameMonth =
      targetDate.getFullYear() === currentYear && targetDate.getMonth() === currentMonth;

    // Chọn đúng ngày vừa lưu
    if (!isSameDay) {
      setSelectedDay(targetDate);
      onDateSelect(targetDate);
    }
    // Nếu ngày đó ở tháng khác, nhảy tới tháng đó để thấy ngay sự kiện.
    if (!isSameMonth) {
      setCurrentYear(targetDate.getFullYear());
      setCurrentMonth(targetDate.getMonth());
    }

    await reloadEventsData(targetDate.getFullYear(), targetDate.getMonth());
  };

  /** Chọn một ngày từ panel Trạch Nhật: nhảy lịch tới tháng đó. */
  const handleTrachNhatPick = (date: Date) => {
    setSelectedDay(date);
    onDateSelect(date);
    setCurrentYear(date.getFullYear());
    setCurrentMonth(date.getMonth());
    setTrachNhatOpen(false);
  };

  /** Thêm sự kiện cho một ngày bất kỳ (từ panel Trạch Nhật). */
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

  const showSpecialEventsCard =
    selectedDayEvents.length > 0 || upcomingSpecialEvents.length > 0;
  const showHolidaysCard =
    !!selectedDayHoliday || upcomingHolidays.length > 0;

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
          {/* Month Navigation */}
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
              {/* Calendar Grid */}
              <div className="card">
                {/* Headers */}
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 mb-2">
                  {dayOfWeekHeaders.map((h) => (
                    <div key={h} className="text-center text-sm font-medium text-slate-500 py-1">
                      {h}
                    </div>
                  ))}
                </div>

                {/* Day cells */}
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5">
                  {calendarDays.map((cell, idx) => {
                    const cellScore = cell.score
                      ? pickDayScore(cell.score, selectedPeople)
                      : null;
                    const selected = isSelectedDay(cell.date);
                    const hasEvents = dayHasEvents(cell.date);
                    const isHoliday = !!cell.holidayName;
                    const isSpecialLunar = cell.lunarDay === 1 || cell.lunarDay === 15;

                    // Thứ tự ưu tiên màu nền ô ngày:
                    // 1. Sự kiện đặc biệt (Hồng Golden)
                    // 2. Ngày lễ Việt Nam (Tím Hoa Sen)
                    // 3. 4 màu Trạch Cát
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

              {/* Chú thích 2 dòng riêng biệt */}
              <div className="mt-3 space-y-2">
                {/* Dòng 1: Sự kiện đặc biệt & Ngày lễ Việt Nam */}
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-rose-400 via-amber-300 to-rose-500 border border-amber-300 shadow-sm" />
                    <span className="text-sm font-medium text-rose-200">
                      💖 Sự kiện đặc biệt (Hồng Golden)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded bg-purple-500/80 border border-purple-300 shadow-sm" />
                    <span className="text-sm font-medium text-purple-200">
                      🪷 Ngày lễ Việt Nam
                    </span>
                  </div>
                </div>

                {/* Dòng 2: 4 màu Trạch Cát */}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                  {(
                    ['excellent', 'good', 'neutral', 'caution'] as DayCategory[]
                  ).map((cat) => (
                    <div key={cat} className="flex items-center gap-1.5">
                      <div
                        className={`w-3 h-3 rounded ${categoryColor[cat]}`}
                      />
                      <span className="text-sm text-slate-400">
                        {categoryLabel[cat]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Cột thông tin bên phải (1/3) — Thứ tự: 1. Chi tiết ngày -> 2. Sự kiện đặc biệt -> 3. Ngày lễ */}
        <div className="space-y-4 min-w-0">
          {/* 1. Card Chi tiết ngày (Luôn hiển thị) */}
          <div className="card">
            <h3 className="text-base font-bold text-white mb-3">
              📅 Chi tiết ngày ({formatDisplayDate(formatDate(selectedDay))})
            </h3>

            {selectedDayDetail ? (
              <div className="space-y-3">
                {/* Nếu ngày đang chọn là Ngày lễ Việt Nam -> hiện nổi bật */}
                {selectedDayHoliday && (
                  <div className="px-3 py-2 rounded-lg bg-purple-950/60 border border-purple-400/50 text-purple-200 text-sm font-medium flex items-center gap-2">
                    <span className="text-base leading-none">🪷</span>
                    <span>{selectedDayHoliday}</span>
                  </div>
                )}

                {/* Lunar Info */}
                <div>
                  <p className="text-sm text-amber-400">
                    Âm lịch:{' '}
                    {selectedDayDetail.lunarDay === 15
                      ? 'Ngày Rằm'
                      : selectedDayDetail.lunarDayName}{' '}
                    {selectedDayDetail.lunarMonthName}
                  </p>
                  <p className="text-sm text-slate-400 mt-0.5">
                    Ngày {selectedDayDetail.dayCanChi} • Tháng {selectedDayDetail.monthCanChi}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className="badge-gold">
                      Trực: {selectedDayDetail.zhi}
                    </span>
                    <span className="badge-sky">
                      Sao: {selectedDayDetail.xiu}
                    </span>
                    <span
                      className={
                        selectedDayDetail.isHuangDao
                          ? 'badge-emerald'
                          : 'badge-red'
                      }
                    >
                      {selectedDayDetail.isHuangDao ? 'Hoàng Đạo' : 'Hắc Đạo'}
                    </span>
                  </div>
                </div>

                {/* Score */}
                {activeSelectedScore && (
                  <div className="pt-2 border-t border-slate-700/30">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-slate-400">{scoreLabel}</span>
                      <span className="text-white font-bold num-tabular">
                        {activeSelectedScore.overall}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          categoryColor[activeSelectedScore.category]
                        }`}
                        style={{
                          width: `${activeSelectedScore.overall}%`,
                        }}
                      />
                    </div>
                    <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                      {activeSelectedScore.summary}
                    </p>
                    {activeSelectedScore.details.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {activeSelectedScore.details.slice(0, 4).map(
                          (d, i) => (
                            <li
                              key={i}
                              className="text-xs text-slate-500 leading-relaxed"
                            >
                              • {d}
                            </li>
                          )
                        )}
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
                    <span>Xem Trạch Nhật chi tiết</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Chọn một ngày để xem chi tiết
              </p>
            )}
          </div>

          {/* 2. Card Sự kiện đặc biệt (Ẩn nếu không có sự kiện ngày chọn VÀ không có sự kiện sắp tới) */}
          {showSpecialEventsCard && (
            <div className="card border-rose-500/30">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-base font-bold text-rose-200 flex items-center gap-1.5">
                  <span>✨</span>
                  <span>Sự kiện đặc biệt</span>
                </h4>
                <div className="flex gap-1">
                  <button
                    onClick={() => openModal('event')}
                    className="btn-primary text-xs py-1 px-2 flex items-center gap-1"
                    title="Thêm sự kiện đặc biệt"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => openModal('journal')}
                    className="btn-rose text-xs py-1 px-2 flex items-center gap-1"
                    title="Thêm nhật ký"
                  >
                    📝
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {/* Sự kiện trong ngày đang chọn */}
                {selectedDayEvents.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                      Trong ngày {formatDisplayDate(formatDate(selectedDay))}
                    </p>
                    {selectedDayEvents.map((evt, i) => (
                      <div
                        key={evt.id ?? i}
                        className="text-sm leading-relaxed rounded-lg px-3 py-2.5 bg-gradient-to-br from-rose-950/70 via-amber-950/35 to-rose-900/50 border border-rose-400/50 min-w-0 break-words"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-rose-100 font-semibold min-w-0 break-words">
                            {evt.title}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditEvent(evt)}
                              className="p-1.5 rounded-md text-rose-200/70 hover:text-amber-300 hover:bg-amber-500/15 transition-colors"
                              title="Sửa sự kiện"
                              aria-label="Sửa sự kiện"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(evt)}
                              className="p-1.5 rounded-md text-rose-200/70 hover:text-red-400 hover:bg-red-500/15 transition-colors"
                              title="Xóa sự kiện"
                              aria-label="Xóa sự kiện"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {evt.description && (
                          <p className="text-rose-200/80 text-xs mt-0.5">
                            {evt.description}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          <span className="badge-rose">{evt.type}</span>
                          {evt.isRecurring && (
                            <span className="badge-gold">🔁 Hằng năm</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Nhắc nhở các ngày đặc biệt sắp tới (trong 7 ngày) */}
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
                        onClick={() => jumpToDateStr(item.date)}
                        className="w-full cursor-pointer rounded-lg px-3 py-2 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/30 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-rose-100 truncate">
                            {item.event.title}
                          </p>
                          <p className="text-xs text-amber-300/80">
                            {formatDisplayDate(item.date)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="badge-gold">
                            {formatDaysLeft(item.daysLeft)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditEvent(item.event);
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
                              void handleDeleteEvent(item.event);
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

          {/* 3. Card Ngày lễ (Icon Hoa Sen 🪷 — Ẩn nếu không có lễ trong ngày VÀ không có lễ sắp tới) */}
          {showHolidaysCard && (
            <div className="card border-purple-500/30">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg leading-none">🪷</span>
                <h4 className="text-base font-bold text-purple-200">
                  Ngày lễ
                </h4>
              </div>

              <div className="space-y-3">
                {/* Ngày lễ của ngày đang chọn */}
                {selectedDayHoliday && (
                  <div className="rounded-lg px-3 py-2.5 bg-purple-950/60 border border-purple-400/50">
                    <p className="text-xs text-purple-300/80">
                      Ngày lễ ({formatDisplayDate(formatDate(selectedDay))})
                    </p>
                    <p className="text-sm font-bold text-purple-100 mt-0.5">
                      🪷 {selectedDayHoliday}
                    </p>
                  </div>
                )}

                {/* Nhắc nhở các ngày lễ hội Việt Nam sắp tới */}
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
                        onClick={() => jumpToDateStr(h.date)}
                        className="w-full text-left rounded-lg px-3 py-2 bg-purple-950/40 hover:bg-purple-950/70 border border-purple-500/30 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-purple-100 truncate">
                            🪷 {h.name}
                          </p>
                          <p className="text-xs text-purple-300/80">
                            {formatDisplayDate(h.date)} ({h.lunarLabel})
                          </p>
                        </div>
                        <span className="badge-lotus shrink-0">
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
      </div>

      {/* Modal */}
      <JournalModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(undefined);
        }}
        mode={modalMode}
        date={formatDate(modalDate)}
        initialTitle={modalInitialTitle}
        defaultPersonId={isSoloAccount ? 'T' : defaultEntryPerson(selectedPeople)}
        isSoloAccount={isSoloAccount}
        existingEntry={editingEvent}
        onSave={handleModalSave}
      />

      {/* Panel Trạch Nhật */}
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
