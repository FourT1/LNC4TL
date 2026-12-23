// ============================================================================
// views/Tab1_DailyDashboard.tsx — Chi tiết Nhật Vận trên Windows
// (điện thoại dùng HomNayView)
// ============================================================================
import React, { useState, useEffect } from 'react';
import type { PersonProfile, ProfileRequirementLevel } from '../core/types';
import { formatIsoDate } from '../core/date_utils';
import { getActiveProfile } from '../data/profile_store';
import DailyAiReadingPanel from '../components/daily/DailyAiReadingPanel';
import DateBanner from '../components/daily/DateBanner';
import DayEventsCard from '../components/daily/DayEventsCard';
import DayInfoCard from '../components/daily/DayInfoCard';
import LuuNhatCard from '../components/daily/LuuNhatCard';
import NghiKyCard from '../components/daily/NghiKyCard';
import QuickJournalCard from '../components/daily/QuickJournalCard';
import { useDayReading } from '../components/daily/useDayReading';
import JournalModal from '../components/JournalModal';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';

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

  const [currentDate, setCurrentDate] = useState<Date>(initialDate);
  const [modalOpen, setModalOpen] = useState(false);
  // Thẻ Luận Giải Nhật Vận AI mặc định thu gọn cho UI gọn (không lưu trạng thái)
  const [aiExpanded, setAiExpanded] = useState(false);

  const {
    dateStr,
    canRenderNatal,
    lunarInfo,
    horoscope,
    dayScore,
    journals,
    events,
    loading,
    natalChart,
    dailyAi,
    upgradingAi,
    upgradeDailyAi,
    reloadJournals,
  } = useDayReading(currentDate, activeProfile);
  const { chatOpen, setChatOpen, openMasterChat: handleOpenMasterChat } =
    useMasterChatLauncher(onRequireProfile, canRenderNatal);

  // Đồng bộ ngày khi người dùng thay đổi từ TopWorkspaceBar
  useEffect(() => {
    setCurrentDate(initialDate);
  }, [initialDate]);

  const handleUpgradeDailyAi = async () => {
    if (!canRenderNatal && onRequireProfile) {
      onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {});
      return;
    }
    await upgradeDailyAi();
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
        embedded ? 'md:px-5 md:pb-5 md:pt-3' : 'md:p-5'
      } space-y-3 md:space-y-4 min-w-0 animate-fade-in`}
    >
      <DateBanner
        currentDate={currentDate}
        lunarInfo={lunarInfo}
        isViewingToday={isViewingToday}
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
              lunarInfo={lunarInfo}
              dayScore={dayScore}
              activeProfile={activeProfile}
            />
          )}

          {/* Nghi / Kỵ */}
          {lunarInfo && (
            <NghiKyCard lunarInfo={lunarInfo} />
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
        onSaved={reloadJournals}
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
