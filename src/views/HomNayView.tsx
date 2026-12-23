// ============================================================================
// views/HomNayView.tsx — Hôm Nay: màn mở đầu trên điện thoại (dưới 768px).
// Kết luận của ngày trước, việc cần nhớ sau, phần phân tích thu gọn ở cuối.
// ============================================================================
import React, { useState } from 'react';
import { MessageSquare, RefreshCw } from 'lucide-react';
import { formatIsoDate } from '../core/date_utils';
import type { CalendarEvent, PersonProfile, ProfileRequirementLevel } from '../core/types';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';
import { DailyAiReadingBody } from '../components/daily/DailyAiReadingPanel';
import DayBar from '../components/daily/DayBar';
import FoldRow from '../components/daily/FoldRow';
import QuickJournalCard from '../components/daily/QuickJournalCard';
import UpcomingCard from '../components/daily/UpcomingCard';
import VerdictCard from '../components/daily/VerdictCard';
import { getKeySummary } from '../components/daily/daily_helpers';
import { useDayReading } from '../components/daily/useDayReading';
import JournalModal from '../components/JournalModal';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import WeatherRow from '../components/reminder/WeatherRow';
import { useHorizontalSwipe } from '../components/shared/useHorizontalSwipe';
import { emitLacFlock } from '../components/theme/lacFlockBus';

export interface HomNayViewProps {
  date: Date;
  onDateChange: (date: Date) => void;
  profile: PersonProfile | null;
  onRequireProfile: (featureName: string, level: ProfileRequirementLevel, onReady: () => void) => void;
  /** Tăng lên mỗi khi vừa đồng bộ xong dữ liệu từ máy chủ */
  dataVersion: number;
}

type ModalState = { mode: 'journal' } | { mode: 'event'; event?: CalendarEvent } | null;

const HomNayView: React.FC<HomNayViewProps> = ({
  date,
  onDateChange,
  profile,
  onRequireProfile,
  dataVersion,
}) => {
  const day = useDayReading(date, profile, dataVersion);
  const { lunarInfo, dayScore, dailyAi, canRenderNatal } = day;
  const { chatOpen, setChatOpen, openMasterChat } = useMasterChatLauncher(onRequireProfile, canRenderNatal);
  const [modal, setModal] = useState<ModalState>(null);
  const [savedCount, setSavedCount] = useState(0);

  const isToday = day.dateStr === formatIsoDate(new Date());

  const goDay = (delta: number) =>
    onDateChange(new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta));

  // Vuốt trái → ngày kế tiếp, vuốt phải → ngày trước; chim Lạc bay cùng chiều ngón tay
  const swipe = useHorizontalSwipe({
    onSwipeLeft: () => {
      goDay(1);
      emitLacFlock('left');
    },
    onSwipeRight: () => {
      goDay(-1);
      emitLacFlock('right');
    },
  });

  const handleSaved = async () => {
    setSavedCount((n) => n + 1);
    await day.reloadJournals();
  };

  if (!lunarInfo) {
    return <p className="py-16 text-center text-sm text-ink-soft">Đang tải dữ liệu ngày...</p>;
  }

  return (
    <div className="w-full px-3 pt-2.5 pb-4 space-y-3 min-w-0 animate-fade-in">
      <DayBar date={date} info={lunarInfo} isToday={isToday} swipe={swipe} />

      <VerdictCard
        date={date}
        info={lunarInfo}
        dayScore={dayScore}
        mascotGender={profile?.gender}
        swipe={swipe}
      />

      {!canRenderNatal && (
        <section aria-label="Hoàn thiện hồ sơ" className="card max-md:rounded-[16px] max-md:p-4 space-y-3">
          <p className="text-sm text-ink leading-relaxed">
            Đây là điểm chung của ngày. Thêm ngày và giờ sinh để xem điểm theo lá số của bạn.
          </p>
          <button
            type="button"
            onClick={() => onRequireProfile('Điểm theo lá số', 'full_chart', () => {})}
            className="btn-primary w-full min-h-[44px] focus-ring"
          >
            Hoàn thiện hồ sơ
          </button>
        </section>
      )}

      <WeatherRow />

      <UpcomingCard
        date={date}
        isToday={isToday}
        reloadKey={`${dataVersion}-${savedCount}`}
        onAdd={() => setModal({ mode: 'event' })}
        onEdit={(event) => setModal({ mode: 'event', event })}
      />

      <QuickJournalCard journals={day.journals} onAdd={() => setModal({ mode: 'journal' })} />

      <section aria-label="Xem kỹ hơn" className="card max-md:rounded-[16px] max-md:px-4 max-md:py-1">
        {dayScore && (
          <FoldRow title={`Vì sao ${dayScore.overall} điểm?`}>
            <ul className="space-y-1">
              {dayScore.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </FoldRow>
        )}
        <FoldRow title="Tất cả việc nên làm và nên tránh">
          <p>
            <strong className="text-emerald-700">Nghi (nên làm):</strong>{' '}
            {lunarInfo.yiList.join(', ') || 'không có'}
          </p>
          <p>
            <strong className="text-red-700">Kỵ (nên tránh):</strong> {lunarInfo.jiList.join(', ') || 'không có'}
          </p>
        </FoldRow>
        {canRenderNatal && (
          <FoldRow title="Sao Lưu Nhật">
            {getKeySummary(day.horoscope).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </FoldRow>
        )}
        {canRenderNatal && dailyAi && (
          <FoldRow title="Luận giải AI">
            <DailyAiReadingBody dailyAi={dailyAi} />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void day.upgradeDailyAi()}
                disabled={day.upgradingAi}
                className="btn-secondary min-h-[44px] !px-2 inline-flex items-center justify-center gap-1.5 disabled:opacity-60 focus-ring"
              >
                <RefreshCw
                  className={`w-4 h-4 shrink-0 ${day.upgradingAi ? 'animate-spin' : ''}`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                {day.upgradingAi ? 'Đang luận…' : 'Luận sâu'}
              </button>
              <button
                type="button"
                onClick={openMasterChat}
                className="btn-secondary min-h-[44px] !px-2 inline-flex items-center justify-center gap-1.5 focus-ring"
              >
                <MessageSquare className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                Hỏi Đại Sư
              </button>
            </div>
          </FoldRow>
        )}
      </section>

      <JournalModal
        isOpen={modal !== null}
        onClose={() => setModal(null)}
        mode={modal?.mode ?? 'event'}
        date={modal?.mode === 'event' && modal.event ? modal.event.solarDate : day.dateStr}
        existingEntry={modal?.mode === 'event' ? modal.event : undefined}
        onSaved={handleSaved}
      />

      {profile && day.natalChart && (
        <MasterTuViChatModal
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          profile={profile}
          chart={day.natalChart}
          horoscope={day.horoscope}
          selectedDate={date}
        />
      )}
    </div>
  );
};

export default HomNayView;
