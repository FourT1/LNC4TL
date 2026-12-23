import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
import { formatIsoDate } from '../core/date_utils';
import { getDailyHoroscope, getNatalChart } from '../core/tuvi_engine';
import { scoreDayForPerson } from '../core/trach_cat_engine';
import { getEventsByDate, getJournalsByDate } from '../data/db';
import {
  buildDailyAiReading,
  fetchMasterDailyAiReading,
  type DailyAiReadingResult,
} from '../data/natal_ai_readings';
import { getActiveProfile, getProfileFingerprint } from '../data/profile_store';
import DailyAiReadingPanel from '../components/daily/DailyAiReadingPanel';
import DateBanner from '../components/daily/DateBanner';
import DayEventsCard from '../components/daily/DayEventsCard';
import DayInfoCard from '../components/daily/DayInfoCard';
import LuuNhatCard from '../components/daily/LuuNhatCard';
import NghiKyCard from '../components/daily/NghiKyCard';
import QuickJournalCard from '../components/daily/QuickJournalCard';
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-16">
        <div className="text-center">
          <div className="animate-spin w-6 h-6 border-2 border-accent border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-ink-soft text-sm">Đang tải dữ liệu Nhật Vận...</p>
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
      <DateBanner
        currentDate={currentDate}
        lunarInfo={lunarInfo}
        isViewingToday={isViewingToday}
        daySwipe={daySwipe}
        onGoDay={goDay}
        onGoToday={goToday}
      />

      {/* Bố cục 2 cột (PC 60/40, Mobile 1 cột) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 md:gap-4 min-w-0">
        {/* Cột trái (60%) */}
        <div className="lg:col-span-3 space-y-3 md:space-y-4 min-w-0">
          {/* Thông tin & Điểm ngày */}
          {lunarInfo && (
            <DayInfoCard
              date={currentDate}
              lunarInfo={lunarInfo}
              dayScore={dayScore}
              horoscope={horoscope}
              activeProfile={activeProfile}
              canRenderNatal={canRenderNatal}
              scoreDetailOpen={scoreDetailOpen}
              onToggleScoreDetail={() => setScoreDetailOpen((v) => !v)}
              daySwipe={daySwipe}
            />
          )}

          {/* Nghi / Kỵ — co khít 320px–390px không tràn ngang */}
          {lunarInfo && (
            <NghiKyCard
              lunarInfo={lunarInfo}
              yiAll={yiAll}
              jiAll={jiAll}
              onToggleYi={() => setYiAll((v) => !v)}
              onToggleJi={() => setJiAll((v) => !v)}
            />
          )}
        </div>

        {/* Cột phải (40%) */}
        <div className="lg:col-span-2 space-y-3 md:space-y-4 min-w-0">
          {/* Thẻ Lưu Nhật cá nhân */}
          {activeProfile && (
            <LuuNhatCard
              activeProfile={activeProfile}
              canRenderNatal={canRenderNatal}
              dayScore={dayScore}
              horoscope={horoscope}
              onCompleteProfile={
                onRequireProfile &&
                (() => onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {}))
              }
            />
          )}

          {/* Sự kiện trong ngày */}
          {events.length > 0 && <DayEventsCard events={events} />}

          {/* Ghi chú / Nhật ký nhanh */}
          <QuickJournalCard journals={journals} onAdd={() => setModalOpen(true)} />
        </div>
      </div>

      {/* Panel rộng phía dưới: Luận Giải Nhật Vận AI cá nhân */}
      {dailyAi && (
        <DailyAiReadingPanel
          currentDate={currentDate}
          dailyAi={dailyAi}
          aiExpanded={aiExpanded}
          upgradingAi={upgradingAi}
          onToggleExpanded={() => setAiExpanded((v) => !v)}
          onUpgrade={() => {
            // Bấm độn sâu thì mở thẻ để thấy kết quả mới
            setAiExpanded(true);
            void handleUpgradeDailyAi();
          }}
          onOpenMasterChat={handleOpenMasterChat}
        />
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
