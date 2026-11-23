import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, Sparkles, AlertTriangle, Plus } from 'lucide-react';
import type {
  LunarDateInfo,
  DailyHoroscope,
  CoupleDayScore,
  JournalEntry,
  CalendarEvent,
  PersonId,
} from '../core/types';
import {
  isBoth,
  soloPerson,
  pickDayScore,
  filterByPeople,
  defaultEntryPerson,
} from '../core/people';
import { getLunarDateInfo, formatDMY } from '../core/calendar_engine';
import { getDailyHoroscope } from '../core/tuvi_engine';
import { scoreDayForCouple } from '../core/trach_cat_engine';
import { getEventsByDate, getJournalsByDate, addJournal } from '../data/db';
import { buildDailyAiReading } from '../data/natal_ai_readings';
import profiles from '../data/profiles.json';
import JournalModal from '../components/JournalModal';

interface Tab1Props {
  selectedDate: Date;
  onDateChange?: (date: Date) => void;
  selectedPeople: PersonId[];
  embedded?: boolean;
  isSoloAccount?: boolean;
}

/** Format Date to YYYY-MM-DD */
const formatDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDateVN = (d: Date): string => {
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[d.getDay()]}, ${formatDMY(d)}`;
};

const categoryLabel: Record<string, string> = {
  excellent: 'Đại Cát',
  good: 'Tốt',
  neutral: 'Bình Thường',
  caution: 'Cần Tránh',
};

const categoryBadgeClass: Record<string, string> = {
  excellent: 'badge-emerald',
  good: 'badge-sky',
  neutral: 'badge-slate',
  caution: 'badge-red',
};

const Tab1_DailyDashboard: React.FC<Tab1Props> = ({
  selectedDate: initialDate,
  onDateChange,
  selectedPeople,
  embedded = false,
  isSoloAccount = false,
}) => {
  const [currentDate, setCurrentDate] = useState<Date>(initialDate);

  // Đồng bộ ngày khi người dùng thay đổi từ TopWorkspaceBar hoặc Command Palette
  useEffect(() => {
    setCurrentDate(initialDate);
  }, [initialDate]);
  const [lunarInfo, setLunarInfo] = useState<LunarDateInfo | null>(null);
  const [horoscopeT, setHoroscopeT] = useState<DailyHoroscope | null>(null);
  const [horoscopeL, setHoroscopeL] = useState<DailyHoroscope | null>(null);
  const [coupleScore, setCoupleScore] = useState<CoupleDayScore | null>(null);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const dateStr = formatDate(currentDate);
  const showT = isSoloAccount || selectedPeople.includes('T');
  const showL = !isSoloAccount && selectedPeople.includes('L');
  const both = !isSoloAccount && isBoth(selectedPeople);
  const solo = isSoloAccount ? 'T' : soloPerson(selectedPeople);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const y = currentDate.getFullYear();
      const m = currentDate.getMonth() + 1;
      const d = currentDate.getDate();
      const dateIztro = `${y}-${m}-${d}`;
      const profileT = profiles.T as any;
      const profileL = profiles.L as any;

      const [lunar, hT, hL, score, evts, jnls] = await Promise.allSettled([
        Promise.resolve(getLunarDateInfo(y, m, d)),
        Promise.resolve(getDailyHoroscope(profileT, dateIztro)),
        Promise.resolve(getDailyHoroscope(profileL, dateIztro)),
        Promise.resolve(scoreDayForCouple(y, m, d)),
        getEventsByDate(dateStr),
        getJournalsByDate(dateStr),
      ]);

      setLunarInfo(lunar.status === 'fulfilled' ? lunar.value : null);
      setHoroscopeT(hT.status === 'fulfilled' ? hT.value : null);
      setHoroscopeL(hL.status === 'fulfilled' ? hL.value : null);
      setCoupleScore(score.status === 'fulfilled' ? score.value : null);
      setEvents(evts.status === 'fulfilled' ? evts.value : []);
      setJournals(jnls.status === 'fulfilled' ? jnls.value : []);
    } catch (err) {
      console.error('Tab1 loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [currentDate, dateStr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const goDay = (delta: number) => {
    const next = new Date(currentDate);
    next.setDate(next.getDate() + delta);
    setCurrentDate(next);
    onDateChange?.(next);
  };

  const goToday = () => {
    const now = new Date();
    setCurrentDate(now);
    onDateChange?.(now);
  };

  const isViewingToday = formatDate(currentDate) === formatDate(new Date());

  const handleJournalSave = async (data: Partial<JournalEntry>): Promise<void> => {
    try {
      await addJournal(data as JournalEntry);
    } catch (err) {
      console.error('Save journal error:', err);
      throw err; // để modal giữ mở và báo lỗi
    }
    setJournals(await getJournalsByDate(dateStr));
  };

  /** Extract key stars from horoscope for Mệnh/Tài/Quan cung */
  const getKeySummary = (horoscope: DailyHoroscope | null, _personId: PersonId): string[] => {
    if (!horoscope) return ['Đang tính toán...'];
    const summaries: string[] = [];
    try {
      const daily = horoscope.daily;
      if (daily.palaceOverlays.length > 0) {
        const menhOverlay = daily.palaceOverlays.find(
          (o) => o.palaceIndex === daily.soulPalaceIndex
        );
        if (menhOverlay && menhOverlay.stars.length > 0) {
          summaries.push(`Mệnh: ${menhOverlay.stars.map((s) => s.name).join(', ')}`);
        }
      }
    } catch {
      summaries.push('Dữ liệu đang được chuẩn bị...');
    }
    if (summaries.length === 0) {
      summaries.push('Không có sao lưu đặc biệt');
    }
    return summaries;
  };

  const activeDayScore = coupleScore ? pickDayScore(coupleScore, selectedPeople) : null;
  const scoreHeading = both
    ? 'Điểm ngày cho cặp đôi'
    : `Điểm ngày của ${solo === 'T' ? profiles.T.name : profiles.L.name}`;
  const visibleEvents = filterByPeople(events, selectedPeople);
  const visibleJournals = filterByPeople(journals, selectedPeople);
  const dailyAi = useMemo(() => buildDailyAiReading(currentDate), [currentDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Đang tải dữ liệu...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-5 pb-5 pt-3' : 'p-5'
      } space-y-4 min-w-0 animate-fade-in`}
    >
      {/* Date Banner gọn chuẩn PC */}
      <div className="card py-4 glow-gold">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => goDay(-1)}
            className="btn-secondary p-2 focus-ring"
            title="Ngày trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center min-w-0">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-white num-tabular">{formatDateVN(currentDate)}</h2>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={goToday}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 transition-colors focus-ring"
                >
                  Về hôm nay
                </button>
              )}
            </div>
            {lunarInfo && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-sm">
                <span className="text-amber-400 font-medium">
                  Âm lịch: {lunarInfo.lunarDayName} {lunarInfo.lunarMonthName}
                  {lunarInfo.isLeapMonth ? ' (nhuận)' : ''}
                </span>
                <span className="text-slate-400">
                  Ngày {lunarInfo.dayCanChi} — Năm {lunarInfo.yearCanChi} ({lunarInfo.zodiac})
                </span>
                {lunarInfo.jieQi && (
                  <span className="text-emerald-400">🌿 Tiết: {lunarInfo.jieQi}</span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => goDay(1)}
            className="btn-secondary p-2 focus-ring"
            title="Ngày kế tiếp"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 min-w-0">
        {/* Left Column (60%) */}
        <div className="lg:col-span-3 space-y-4 min-w-0">
          {/* Day Quality */}
          {lunarInfo && (
            <div className="card">
              <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Thông Tin Ngày
              </h3>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="badge-gold">Trực: {lunarInfo.zhi}</span>
                <span className="badge-sky">Sao: {lunarInfo.xiu}</span>
                <span
                  className={
                    lunarInfo.isHuangDao ? 'badge-emerald' : 'badge-red'
                  }
                >
                  {lunarInfo.isHuangDao ? '✦ Hoàng Đạo' : '✧ Hắc Đạo'}
                </span>
                {activeDayScore && (
                  <span className={`${categoryBadgeClass[activeDayScore.category]} num-tabular`}>
                    {categoryLabel[activeDayScore.category]} — {activeDayScore.overall}đ
                  </span>
                )}
              </div>

              {/* Score visual */}
              {activeDayScore && (
                <div className="mb-3">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-slate-400">{scoreHeading}</span>
                    <span className="text-white font-bold num-tabular">
                      {activeDayScore.overall}/100
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        activeDayScore.category === 'excellent'
                          ? 'bg-emerald-400'
                          : activeDayScore.category === 'good'
                          ? 'bg-sky-400'
                          : activeDayScore.category === 'neutral'
                          ? 'bg-slate-400'
                          : 'bg-red-400'
                      }`}
                      style={{ width: `${activeDayScore.overall}%` }}
                    />
                  </div>
                  <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                    {activeDayScore.summary}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Nghi / Kỵ */}
          {lunarInfo && (
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-4">
              {/* Nghi */}
              <div className="card">
                <h4 className="text-sm font-bold text-emerald-400 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Nghi
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {lunarInfo.yiList.length > 0 ? (
                    lunarInfo.yiList.map((yi, i) => (
                      <span key={i} className="badge-emerald">
                        {yi}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">Không có</span>
                  )}
                </div>
              </div>

              {/* Kỵ */}
              <div className="card">
                <h4 className="text-sm font-bold text-red-400 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Kỵ
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {lunarInfo.jiList.length > 0 ? (
                    lunarInfo.jiList.map((ji, i) => (
                      <span key={i} className="badge-red">
                        {ji}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">Không có</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column (40%) */}
        <div className="lg:col-span-2 space-y-4 min-w-0">
          {/* T's Card */}
          {showT && (
            <div className="card border-amber-500/20 glow-gold">
              <h4 className="text-sm font-bold text-amber-400 mb-2">
                {profiles.T.avatar} Lưu Nhật của {profiles.T.name}
              </h4>
              <div className="space-y-1">
                {getKeySummary(horoscopeT, 'T').map((s, i) => (
                  <p key={i} className="text-sm text-slate-300 leading-relaxed">
                    • {s}
                  </p>
                ))}
              </div>
              {coupleScore && (
                <div className="mt-2 pt-2 border-t border-slate-700/30">
                  <span className={`text-xs num-tabular ${categoryBadgeClass[coupleScore.scoreT.category]}`}>
                    {coupleScore.scoreT.overall}đ — {categoryLabel[coupleScore.scoreT.category]}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* L's Card */}
          {showL && (
            <div className="card border-rose-500/20 glow-rose">
              <h4 className="text-sm font-bold text-rose-400 mb-2">
                {profiles.L.avatar} Lưu Nhật của {profiles.L.name}
              </h4>
              <div className="space-y-1">
                {getKeySummary(horoscopeL, 'L').map((s, i) => (
                  <p key={i} className="text-sm text-slate-300 leading-relaxed">
                    • {s}
                  </p>
                ))}
              </div>
              {coupleScore && (
                <div className="mt-2 pt-2 border-t border-slate-700/30">
                  <span className={`text-xs num-tabular ${categoryBadgeClass[coupleScore.scoreL.category]}`}>
                    {coupleScore.scoreL.overall}đ — {categoryLabel[coupleScore.scoreL.category]}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Events */}
          {visibleEvents.length > 0 && (
            <div className="card">
              <h4 className="text-sm font-bold text-white mb-2">📌 Sự kiện hôm nay</h4>
              <div className="space-y-2">
                {visibleEvents.map((evt, i) => (
                  <div
                    key={i}
                    className="text-sm leading-relaxed bg-slate-800/50 rounded-lg px-3 py-2.5 border border-slate-700/30 min-w-0 break-words"
                  >
                    <p className="text-slate-200 font-medium">{evt.title}</p>
                    {evt.description && (
                      <p className="text-slate-400 mt-0.5">{evt.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Journal */}
          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-white">📝 Ghi chú nhanh</h4>
              <button
                onClick={() => setModalOpen(true)}
                className="btn-primary text-xs py-1 px-2 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Thêm
              </button>
            </div>
            {visibleJournals.length > 0 ? (
              <div className="space-y-2">
                {visibleJournals.map((j, i) => (
                  <div
                    key={i}
                    className="text-sm leading-relaxed bg-slate-800/50 rounded-lg px-3 py-2.5 border border-slate-700/30 min-w-0 break-words"
                  >
                    {j.mood && <span className="mr-1">{j.mood}</span>}
                    <span className="text-slate-300">{j.content}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Chưa có ghi chú nào.</p>
            )}
          </div>
        </div>
      </div>

      {/* Panel rộng phía dưới: Luận Giải Nhật Vận AI cho ngày đang chọn */}
      <div className="card border-amber-500/30 glow-gold space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-amber-300">
              Luận Giải Nhật Vận AI — {formatDateVN(currentDate)}
            </h3>
          </div>
          <span className="badge-gold">Ngày {dailyAi.dayCanChi}</span>
        </div>

        {/* Khí vận chung của ngày */}
        <div className="card-subtle">
          <p className="text-sm text-slate-200 leading-relaxed">
            🔮 <strong className="text-amber-300">Tổng quan khí vận:</strong> {dailyAi.overallEnergy}
          </p>
        </div>

        {/* Bố cục 2 cột (khi chọn cả 2) hoặc 1 cột mở rộng (khi chọn 1 người) */}
        <div
          className={`grid grid-cols-1 ${
            both ? 'lg:grid-cols-2' : ''
          } gap-4`}
        >
          {showT && (
            <div className="card-subtle border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                  <span>{dailyAi.readingT.avatar}</span>
                  <span>Nhật vận AI của {dailyAi.readingT.name}</span>
                </h4>
                <span className="badge-gold num-tabular">{dailyAi.readingT.score}/100đ</span>
              </div>
              <p className="text-xs text-amber-200/90 font-medium">
                • {dailyAi.readingT.menhSummary}
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">
                💼 <strong className="text-slate-100">Công việc &amp; Tài chính:</strong>{' '}
                {dailyAi.readingT.workFinance}
              </p>
              <p className="text-sm text-slate-300 leading-relaxed">
                🌿 <strong className="text-slate-100">Cảm xúc &amp; Sức khỏe:</strong>{' '}
                {dailyAi.readingT.emotionHealth}
              </p>
              <p className="text-xs text-amber-300/90 pt-1 border-t border-slate-800">
                💡 {dailyAi.readingT.actionTip}
              </p>
            </div>
          )}

          {showL && (
            <div className="card-subtle border-rose-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-rose-400 flex items-center gap-1.5">
                  <span>{dailyAi.readingL.avatar}</span>
                  <span>Nhật vận AI của {dailyAi.readingL.name}</span>
                </h4>
                <span className="badge-rose num-tabular">{dailyAi.readingL.score}/100đ</span>
              </div>
              <p className="text-xs text-rose-200/90 font-medium">
                • {dailyAi.readingL.menhSummary}
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">
                💼 <strong className="text-slate-100">Công việc &amp; Tài chính:</strong>{' '}
                {dailyAi.readingL.workFinance}
              </p>
              <p className="text-sm text-slate-300 leading-relaxed">
                🌿 <strong className="text-slate-100">Cảm xúc &amp; Sức khỏe:</strong>{' '}
                {dailyAi.readingL.emotionHealth}
              </p>
              <p className="text-xs text-rose-300/90 pt-1 border-t border-slate-800">
                💡 {dailyAi.readingL.actionTip}
              </p>
            </div>
          )}
        </div>

        {/* Lời khuyên tương tác đôi lứa (khi chọn cả T và L) */}
        {both && (
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-rose-950/40 border border-rose-400/30">
            <p className="text-sm text-rose-100 leading-relaxed">
              💖 <strong className="text-amber-300">Lời khuyên đôi lứa trong ngày:</strong>{' '}
              {dailyAi.coupleAdvice}
            </p>
          </div>
        )}
      </div>

      {/* Journal Modal */}
      <JournalModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode="journal"
        date={dateStr}
        defaultPersonId={defaultEntryPerson(selectedPeople)}
        onSave={handleJournalSave}
      />
    </div>
  );
};

export default Tab1_DailyDashboard;
