import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  AlertTriangle,
  Plus,
  RefreshCw,
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { hasFullNatalProfile } from '../core/auth';
import type {
  LunarDateInfo,
  DailyHoroscope,
  DayScore,
  JournalEntry,
  CalendarEvent,
  NatalChart,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import { getLunarDateInfo } from '../core/calendar_engine';
import { formatDMY, formatIsoDate, formatLunarShort } from '../core/date_utils';
import { getDailyHoroscope, getNatalChart } from '../core/tuvi_engine';
import { scoreDayForPerson } from '../core/trach_cat_engine';
import { getEventsByDate, getJournalsByDate } from '../data/db';
import {
  buildDailyAiReading,
  fetchMasterDailyAiReading,
  type DailyAiReadingResult,
} from '../data/natal_ai_readings';
import { getActiveProfile, getProfileFingerprint } from '../data/profile_store';
import JournalModal from '../components/JournalModal';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';
import { useHorizontalSwipe } from '../components/shared/useHorizontalSwipe';
import { emitLacFlock } from '../components/theme/lacFlockBus';

export interface Tab1Props {
  selectedDate: Date;
  onDateChange?: (date: Date) => void;
  profile: PersonProfile | null;
  onRequireProfile?: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
  embedded?: boolean;
}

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

/** Trích các sao Lưu Nhật tiêu biểu tại cung Mệnh lưu của đương số */
const getKeySummary = (horoscope: DailyHoroscope | null): string[] => {
  if (!horoscope) return ['Chưa có dữ liệu sao lưu cho ngày này.'];
  const summaries: string[] = [];
  try {
    const daily = horoscope.daily;
    if (daily.palaceOverlays.length > 0) {
      const menhOverlay = daily.palaceOverlays.find(
        (o) => o.palaceIndex === daily.soulPalaceIndex
      );
      if (menhOverlay && menhOverlay.stars.length > 0) {
        summaries.push(`Mệnh lưu: ${menhOverlay.stars.map((s) => s.name).join(', ')}`);
      }
      if (menhOverlay && menhOverlay.mutagens.length > 0) {
        summaries.push(`Tứ Hóa lưu: ${menhOverlay.mutagens.join(', ')}`);
      }
    }
  } catch {
    summaries.push('Dữ liệu sao lưu đang được chuẩn bị...');
  }
  if (summaries.length === 0) {
    summaries.push('Khí vận Lưu Nhật vận chuyển ổn định, không có sao biến động mạnh.');
  }
  return summaries;
};

/** Số nhãn Nghi/Kỵ tối đa hiện sẵn trên mobile; phần còn lại mở bằng nút "+N". */
const NGHI_KY_LIMIT = 8;

const Tab1_DailyDashboard: React.FC<Tab1Props> = ({
  selectedDate: initialDate,
  onDateChange,
  profile: propProfile,
  onRequireProfile,
  embedded = false,
}) => {
  const activeProfile = propProfile ?? getActiveProfile();
  const profileFp = getProfileFingerprint(activeProfile);
  const canRenderNatal = hasFullNatalProfile(activeProfile);

  const [currentDate, setCurrentDate] = useState<Date>(initialDate);
  const [lunarInfo, setLunarInfo] = useState<LunarDateInfo | null>(null);
  const [horoscope, setHoroscope] = useState<DailyHoroscope | null>(null);
  const [dayScore, setDayScore] = useState<DayScore | null>(null);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  // Thẻ Luận Giải Nhật Vận AI mặc định thu gọn cho UI gọn (không lưu trạng thái)
  const [aiExpanded, setAiExpanded] = useState(false);
  // Mobile: phân tích điểm thu gọn; Nghi/Kỵ hiện tối đa NGHI_KY_LIMIT nhãn, bấm "+N" để xem hết
  const [scoreDetailOpen, setScoreDetailOpen] = useState(false);
  const [yiAll, setYiAll] = useState(false);
  const [jiAll, setJiAll] = useState(false);
  const { chatOpen, setChatOpen, openMasterChat: handleOpenMasterChat } =
    useMasterChatLauncher(onRequireProfile, canRenderNatal);

  // Kết quả nâng cấp qua AI Gateway (nếu người dùng bấm "Luận sâu AI")
  const [upgradedAi, setUpgradedAi] = useState<{
    key: string;
    data: DailyAiReadingResult;
  } | null>(null);
  const [upgradingAi, setUpgradingAi] = useState(false);

  // Đồng bộ ngày khi người dùng thay đổi từ TopWorkspaceBar
  useEffect(() => {
    setCurrentDate(initialDate);
  }, [initialDate]);

  const dateStr = formatIsoDate(currentDate);
  const aiScopeKey = `${dateStr}:${profileFp}`;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const y = currentDate.getFullYear();
      const m = currentDate.getMonth() + 1;
      const d = currentDate.getDate();
      const dateIztro = `${y}-${m}-${d}`;

      const [lunar, horo, score, evts, jnls] = await Promise.allSettled([
        Promise.resolve(getLunarDateInfo(y, m, d)),
        Promise.resolve(
          activeProfile && canRenderNatal ? getDailyHoroscope(activeProfile, dateIztro) : null
        ),
        Promise.resolve(scoreDayForPerson(y, m, d, activeProfile)),
        getEventsByDate(dateStr),
        getJournalsByDate(dateStr),
      ]);

      setLunarInfo(lunar.status === 'fulfilled' ? lunar.value : null);
      setHoroscope(horo.status === 'fulfilled' ? horo.value : null);
      setDayScore(score.status === 'fulfilled' ? score.value : null);
      setEvents(evts.status === 'fulfilled' ? evts.value : []);
      setJournals(jnls.status === 'fulfilled' ? jnls.value : []);
    } catch (err) {
      console.error('Tab1 loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [currentDate, dateStr, activeProfile, canRenderNatal]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const natalChart = useMemo<NatalChart | null>(() => {
    if (!activeProfile || !canRenderNatal) return null;
    try {
      return getNatalChart(activeProfile);
    } catch {
      return null;
    }
  }, [activeProfile, canRenderNatal]);

  const baseDailyAi = useMemo<DailyAiReadingResult | null>(() => {
    if (!activeProfile) return null;
    try {
      return buildDailyAiReading(currentDate, activeProfile);
    } catch (err) {
      console.error('[Tab1] buildDailyAiReading error:', err);
      return null;
    }
  }, [currentDate, activeProfile]);

  const dailyAi =
    upgradedAi && upgradedAi.key === aiScopeKey ? upgradedAi.data : baseDailyAi;

  const handleUpgradeDailyAi = async () => {
    if (!activeProfile || upgradingAi) return;
    if (!canRenderNatal && onRequireProfile) {
      onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {});
      return;
    }
    setUpgradingAi(true);
    try {
      const res = await fetchMasterDailyAiReading(currentDate, activeProfile);
      setUpgradedAi({ key: aiScopeKey, data: res });
    } catch (err) {
      console.error('[Tab1] fetchMasterDailyAiReading error:', err);
    } finally {
      setUpgradingAi(false);
    }
  };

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

  const isViewingToday = formatIsoDate(currentDate) === formatIsoDate(new Date());

  // Mobile: vuốt trái → ngày kế tiếp, vuốt phải → ngày trước (thay 2 nút ‹ ›)
  const daySwipe = useHorizontalSwipe({
    // Chim Lạc bay cùng chiều ngón tay (chỉ khi vuốt; bấm nút / chọn ngày thì không)
    onSwipeLeft: () => {
      goDay(1);
      emitLacFlock('left');
    },
    onSwipeRight: () => {
      goDay(-1);
      emitLacFlock('right');
    },
  });

  const handleJournalSaved = async () => {
    setJournals(await getJournalsByDate(dateStr));
  };

  const scoreHeading = activeProfile?.name
    ? `Điểm ngày của ${activeProfile.name}`
    : 'Điểm ngày cá nhân';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-16">
        <div className="text-center">
          <div className="animate-spin w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Đang tải dữ liệu Nhật Vận...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-3 pb-4 pt-2.5 md:px-5 md:pb-5 md:pt-3' : 'px-3 py-3 md:p-5'
      } space-y-3 md:space-y-4 min-w-0 animate-fade-in`}
    >
      {/* Date Banner gọn chuẩn PC & Mobile 2B */}
      {/* Mobile: ô ngày tô vàng khi đang xem hôm nay (thay nút "Về hôm nay"); vuốt ngang để đổi ngày */}
      <div
        {...daySwipe}
        className={`card-glass max-md:rounded-[18px] max-md:px-2 max-md:py-1.5 md:py-4 glow-gold ${
          isViewingToday ? 'max-md:!border-amber-400/70 max-md:!bg-amber-500/15' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 md:gap-4">
          <ChevronLeft className="md:hidden w-4 h-4 text-slate-400/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <button
            type="button"
            onClick={() => goDay(-1)}
            className="max-md:hidden btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
            title="Ngày trước"
            aria-label="Ngày trước"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <div className="text-center min-w-0 flex-1">
            <div className="flex items-center justify-center gap-1.5 md:gap-2 flex-wrap">
              <h2
                className={`text-sm md:text-lg font-bold num-tabular ${
                  isViewingToday ? 'max-md:text-amber-300 md:text-white' : 'text-white'
                }`}
              >
                {formatDateVN(currentDate)}
              </h2>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={goToday}
                  className="hidden md:inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 items-center transition-colors focus-ring"
                >
                  Về hôm nay
                </button>
              )}
            </div>
            {/* Mobile: âm lịch + can chi + tiết khí gộp MỘT dòng 11px, cắt ngắn khi quá dài */}
            {lunarInfo && (
              <p
                className="md:hidden mt-0.5 text-[11px] leading-snug truncate py-[0.08em]"
                title={`Âm lịch: ${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName} — Ngày ${lunarInfo.dayCanChi}, năm ${lunarInfo.yearCanChi} (${lunarInfo.zodiac})${lunarInfo.jieQi ? ` — Tiết ${lunarInfo.jieQi}` : ''}`}
              >
                <span className="text-amber-400 font-medium num-tabular">
                  AL {formatLunarShort(lunarInfo.lunarDay, lunarInfo.lunarMonth, lunarInfo.isLeapMonth)}
                </span>
                <span className="text-slate-400">
                  {' · '}
                  {lunarInfo.dayCanChi} · {lunarInfo.yearCanChi}
                </span>
                {lunarInfo.jieQi && <span className="text-emerald-400"> · {lunarInfo.jieQi}</span>}
              </p>
            )}
            {lunarInfo && (
              <div className="hidden md:flex mt-1 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-sm">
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

          <ChevronRight className="md:hidden w-4 h-4 text-slate-400/40 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <button
            type="button"
            onClick={() => goDay(1)}
            className="max-md:hidden btn-secondary p-2 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 focus-ring"
            title="Ngày kế tiếp"
            aria-label="Ngày kế tiếp"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Bố cục 2 cột (PC 60/40, Mobile 1 cột) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 md:gap-4 min-w-0">
        {/* Cột trái (60%) */}
        <div className="lg:col-span-3 space-y-3 md:space-y-4 min-w-0">
          {/* Thông tin & Điểm ngày */}
          {lunarInfo && (
            <div {...daySwipe} className="card-glass max-md:rounded-[16px] max-md:p-3.5">
              <h3 className="text-[15px] md:text-base font-bold text-white mb-2 md:mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={1.5} />
                Thông Tin Ngày
              </h3>
              <div className="flex flex-wrap gap-1.5 md:gap-2 mb-2.5 md:mb-3">
                <span className="badge-gold">Trực: {lunarInfo.zhi}</span>
                <span className="badge-sky">Sao: {lunarInfo.xiu}</span>
                <span className={lunarInfo.isHuangDao ? 'badge-emerald' : 'badge-red'}>
                  {lunarInfo.isHuangDao ? '✦ Hoàng Đạo' : '✧ Hắc Đạo'}
                </span>
                {dayScore && (
                  <span className={`${categoryBadgeClass[dayScore.category]} num-tabular`}>
                    {categoryLabel[dayScore.category]} — {dayScore.overall}đ
                  </span>
                )}
              </div>

              {dayScore && (
                <div className="mb-1">
                  <div className="flex items-center justify-between gap-2 text-sm mb-1">
                    <span className="text-slate-400 min-w-0 truncate py-[0.08em]">
                      {scoreHeading}
                    </span>
                    <span className="text-white font-bold num-tabular shrink-0">
                      {dayScore.overall}/100
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        dayScore.category === 'excellent'
                          ? 'bg-emerald-400'
                          : dayScore.category === 'good'
                          ? 'bg-sky-400'
                          : dayScore.category === 'neutral'
                          ? 'bg-slate-400'
                          : 'bg-red-400'
                      }`}
                      style={{ width: `${dayScore.overall}%` }}
                    />
                  </div>
                  <p className="text-[13px] md:text-sm text-slate-400 mt-1.5 leading-relaxed">
                    {dayScore.summary}
                  </p>
                  {/* Lưu Nhật gộp vào đây trên mobile (thẻ riêng ẩn khi đã đủ lá số) */}
                  {activeProfile && canRenderNatal && (
                    <p className="md:hidden mt-1.5 text-[13px] text-amber-300/90 leading-relaxed">
                      {activeProfile.avatar} Lưu Nhật: {getKeySummary(horoscope).join(' · ')}
                    </p>
                  )}
                  {dayScore.details.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setScoreDetailOpen((v) => !v)}
                      aria-expanded={scoreDetailOpen}
                      className="md:hidden mt-1 text-xs text-slate-400 hover:text-amber-300 inline-flex items-center gap-0.5 focus-ring rounded"
                    >
                      {scoreDetailOpen ? <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />}
                      Chi tiết điểm ({dayScore.details.length})
                    </button>
                  )}
                  {dayScore.details.length > 0 && (
                    <ul className={`mt-1.5 space-y-0.5 ${scoreDetailOpen ? '' : 'max-md:hidden'}`}>
                      {dayScore.details.map((detail, idx) => (
                        <li key={idx} className="text-xs text-slate-500 leading-relaxed">
                          • {detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Nghi / Kỵ — co khít 320px–390px không tràn ngang */}
          {lunarInfo && (
            <div className="grid grid-cols-1 md:grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 md:gap-4 min-w-0">
              <div className="card-glass max-md:rounded-[16px] max-md:p-3">
                <h4 className="text-sm font-bold text-emerald-400 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Nghi
                </h4>
                <div className="flex flex-wrap gap-1.5 min-w-0">
                  {lunarInfo.yiList.length > 0 ? (
                    <>
                      {lunarInfo.yiList.map((yi, i) => (
                        <span
                          key={i}
                          className={`badge-emerald max-md:whitespace-normal max-md:break-words max-w-full ${
                            !yiAll && i >= NGHI_KY_LIMIT ? 'max-md:hidden' : ''
                          }`}
                        >
                          {yi}
                        </span>
                      ))}
                      {lunarInfo.yiList.length > NGHI_KY_LIMIT && (
                        <button
                          type="button"
                          onClick={() => setYiAll((v) => !v)}
                          className="md:hidden badge-emerald !bg-transparent border-dashed focus-ring"
                        >
                          {yiAll ? 'Thu gọn' : `+${lunarInfo.yiList.length - NGHI_KY_LIMIT}`}
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-sm text-slate-500">Không có</span>
                  )}
                </div>
              </div>

              <div className="card-glass max-md:rounded-[16px] max-md:p-3">
                <h4 className="text-sm font-bold text-red-400 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Kỵ
                </h4>
                <div className="flex flex-wrap gap-1.5 min-w-0">
                  {lunarInfo.jiList.length > 0 ? (
                    <>
                      {lunarInfo.jiList.map((ji, i) => (
                        <span
                          key={i}
                          className={`badge-red max-md:whitespace-normal max-md:break-words max-w-full ${
                            !jiAll && i >= NGHI_KY_LIMIT ? 'max-md:hidden' : ''
                          }`}
                        >
                          {ji}
                        </span>
                      ))}
                      {lunarInfo.jiList.length > NGHI_KY_LIMIT && (
                        <button
                          type="button"
                          onClick={() => setJiAll((v) => !v)}
                          className="md:hidden badge-red !bg-transparent border-dashed focus-ring"
                        >
                          {jiAll ? 'Thu gọn' : `+${lunarInfo.jiList.length - NGHI_KY_LIMIT}`}
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-sm text-slate-500">Không có</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Cột phải (40%) */}
        <div className="lg:col-span-2 space-y-3 md:space-y-4 min-w-0">
          {/* Thẻ Lưu Nhật cá nhân */}
          {activeProfile && (
            <div className={`card-glass max-md:rounded-[16px] max-md:p-3.5 border-amber-500/25 glow-gold ${canRenderNatal ? 'max-md:hidden' : ''}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h4 className="text-sm font-bold text-amber-400 truncate py-[0.08em]">
                  {activeProfile.avatar} Lưu Nhật của {activeProfile.name}
                </h4>
                {dayScore && (
                  <span
                    className={`text-xs num-tabular shrink-0 ${categoryBadgeClass[dayScore.category]}`}
                  >
                    {dayScore.overall}đ — {categoryLabel[dayScore.category]}
                  </span>
                )}
              </div>

              {canRenderNatal ? (
                <div className="space-y-1">
                  {getKeySummary(horoscope).map((s, i) => (
                    <p key={i} className="text-sm text-slate-300 leading-relaxed">
                      • {s}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Nhập đầy đủ ngày sinh và giờ sinh Âm lịch để cá nhân hoá sao Lưu Nhật theo lá
                    số Tử Vi của bạn.
                  </p>
                  {onRequireProfile && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {})
                      }
                      className="btn-primary min-h-[44px] md:min-h-0 inline-flex items-center justify-center text-xs py-1.5 px-3 focus-ring"
                    >
                      Hoàn thiện hồ sơ ngày giờ sinh
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Sự kiện trong ngày */}
          {events.length > 0 && (
            <div className="card-glass max-md:rounded-[16px] max-md:p-3.5">
              <h4 className="text-sm font-bold text-white mb-2">📌 Sự kiện trong ngày</h4>
              <div className="space-y-2">
                {events.map((evt, i) => (
                  <div
                    key={evt.id ?? i}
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

          {/* Ghi chú / Nhật ký nhanh */}
          <div className="card-glass max-md:rounded-[16px] max-md:p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h4 className="text-sm font-bold text-white">📝 Ghi chú nghiệm lý</h4>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="btn-primary max-md:min-h-[36px] max-md:px-3 text-xs py-1 px-2 inline-flex items-center justify-center gap-1 focus-ring"
              >
                <Plus className="w-3.5 h-3.5 md:w-3 md:h-3" strokeWidth={1.5} /> Thêm
              </button>
            </div>
            {journals.length > 0 ? (
              <div className="space-y-2">
                {journals.map((j, i) => (
                  <div
                    key={j.id ?? i}
                    className="text-sm leading-relaxed bg-slate-800/50 rounded-lg px-3 py-2.5 border border-slate-700/30 min-w-0 break-words"
                  >
                    {j.mood && <span className="mr-1">{j.mood}</span>}
                    <span className="text-slate-300">{j.content}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs md:text-sm text-slate-500">Chưa có ghi chú nào cho ngày này.</p>
            )}
          </div>
        </div>
      </div>

      {/* Panel rộng phía dưới: Luận Giải Nhật Vận AI cá nhân */}
      {dailyAi && (
        <div className="card-glass max-md:rounded-[16px] max-md:p-3.5 border-amber-500/30 glow-gold space-y-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-2.5 ${
              aiExpanded ? 'pb-3 border-b border-slate-700/50' : ''
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 md:w-5 md:h-5 text-amber-400 shrink-0" strokeWidth={1.5} />
              {/* Mobile: tiêu đề ngắn (ngày đã có ở thanh ngày phía trên) */}
              <h3 className="text-[15px] md:text-base font-bold text-amber-300 num-tabular">
                <span className="md:hidden">Luận giải AI</span>
                <span className="hidden md:inline">Luận Giải Nhật Vận AI — {formatDateVN(currentDate)}</span>
              </h3>
            </div>
            <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
              <span className="badge-gold hidden sm:inline-flex">Ngày {dailyAi.dayCanChi}</span>
              <button
                type="button"
                onClick={() => {
                  // Bấm độn sâu thì mở thẻ để thấy kết quả mới
                  setAiExpanded(true);
                  void handleUpgradeDailyAi();
                }}
                disabled={upgradingAi}
                className="min-h-[40px] sm:min-h-0 px-2 sm:px-2.5 py-2 sm:py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 focus-ring"
                title="Bấm độn sâu qua AI Gateway cho ngày đang xem"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${upgradingAi ? 'animate-spin' : ''}`}
                  strokeWidth={1.5}
                />
                <span className="truncate py-[0.08em]">
                  {upgradingAi ? 'Đang độn…' : <>Luận sâu<span className="hidden sm:inline"> AI</span></>}
                </span>
              </button>
              <button
                type="button"
                onClick={handleOpenMasterChat}
                className="min-h-[40px] sm:min-h-0 px-2 sm:px-2.5 py-2 sm:py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-ring"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                <span className="truncate py-[0.08em]">Hỏi Đại Sư<span className="hidden sm:inline"> Tử Vi AI</span></span>
              </button>
              <button
                type="button"
                onClick={() => setAiExpanded((v) => !v)}
                aria-expanded={aiExpanded}
                className="min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors focus-ring"
              >
                {aiExpanded ? (
                  <>
                    <ChevronUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.5} />
                    <span>Thu gọn</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.5} />
                    <span>Xem<span className="hidden sm:inline"> luận giải</span></span>
                  </>
                )}
              </button>
            </div>
          </div>

          {aiExpanded && (
          <>
          {/* Khí vận chung của ngày */}
          <div className="card-subtle">
            <p className="text-sm text-slate-200 leading-relaxed">
              🔮 <strong className="text-amber-300">Tổng quan khí vận:</strong>{' '}
              {dailyAi.overallEnergy}
            </p>
          </div>

          {/* Thẻ Nhật Vận cá nhân 1 người */}
          <div className="card-subtle border-amber-500/30 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-amber-400 flex items-center gap-1.5 min-w-0">
                <span>{dailyAi.reading.avatar}</span>
                <span className="truncate py-[0.08em]">Nhật vận của {dailyAi.reading.name}</span>
              </h4>
              <span className="badge-gold num-tabular shrink-0">{dailyAi.reading.score}/100đ</span>
            </div>
            <p className="text-xs text-amber-200/90 font-medium">
              • {dailyAi.reading.menhSummary}
            </p>
            <p className="text-sm text-slate-200 leading-relaxed">
              💼 <strong className="text-slate-100">Công việc &amp; Tài chính:</strong>{' '}
              {dailyAi.reading.workFinance}
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              🌿 <strong className="text-slate-100">Cảm xúc &amp; Sức khỏe:</strong>{' '}
              {dailyAi.reading.emotionHealth}
            </p>
            <p className="text-xs text-amber-300/90 pt-1.5 border-t border-slate-800">
              💡 {dailyAi.reading.actionTip}
            </p>
          </div>

          {/* Lời khuyên cá nhân trong ngày */}
          {dailyAi.personalAdvice && (
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/25 border border-amber-500/30">
              <p className="text-sm text-amber-100 leading-relaxed">
                🧭 <strong className="text-amber-300">Lời khuyên hành động trong ngày:</strong>{' '}
                {dailyAi.personalAdvice}
              </p>
            </div>
          )}
          </>
          )}
        </div>
      )}

      {/* Journal Modal */}
      <JournalModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode="journal"
        date={dateStr}
        onSaved={handleJournalSaved}
      />

      {/* Hỏi Đại Sư Tử Vi AI Modal */}
      {activeProfile && natalChart && (
        <MasterTuViChatModal
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          profile={activeProfile}
          chart={natalChart}
          horoscope={horoscope}
          selectedDate={currentDate}
        />
      )}
    </div>
  );
};

export default Tab1_DailyDashboard;
