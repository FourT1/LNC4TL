import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { CalendarSubView, PersonId } from '../core/types';
import Tab3_FengShuiCalendar from './Tab3_FengShuiCalendar';
import Tab1_DailyDashboard from './Tab1_DailyDashboard';

interface CalendarHubViewProps {
  subView: CalendarSubView;
  onSubViewChange: (sub: CalendarSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  selectedPeople: PersonId[];
  isSoloAccount: boolean;
  hasBirthProfile: boolean;
  onRequireBirthProfile: (featureName: string, onReady: () => void) => void;
}

/**
 * Phân hệ gộp Lịch Trạch Cát (Tổng quan tháng) -> Trạch Nhật (Chi tiết ngày).
 * Mặc định mở Lịch Trạch Cát; bấm đúp ô ngày hoặc chọn "Xem Trạch Nhật chi tiết" để đi sâu.
 */
const CalendarHubView: React.FC<CalendarHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedDate,
  onDateChange,
  selectedPeople,
  isSoloAccount,
  hasBirthProfile,
  onRequireBirthProfile,
}) => {
  const handleOpenDailyForDate = (date: Date) => {
    onDateChange(date);
    onRequireBirthProfile('Trạch Nhật chi tiết', () => {
      onDateChange(date);
      onSubViewChange('daily');
    });
  };

  if (subView === 'month') {
    return (
      <Tab3_FengShuiCalendar
        selectedDate={selectedDate}
        onDateSelect={onDateChange}
        onOpenDailyDetail={handleOpenDailyForDate}
        selectedPeople={selectedPeople}
        isSoloAccount={isSoloAccount}
        hasBirthProfile={hasBirthProfile}
        onRequireBirthProfile={onRequireBirthProfile}
      />
    );
  }

  return (
    <div className="w-full min-w-0">
      <div className="w-full max-w-7xl mx-auto px-5 pt-4 flex items-center justify-end">
        <button
          type="button"
          onClick={() => onSubViewChange('month')}
          className="px-3 py-1.5 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/70 text-slate-200 hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại Lịch Tháng</span>
        </button>
      </div>

      <Tab1_DailyDashboard
        selectedDate={selectedDate}
        onDateChange={onDateChange}
        selectedPeople={selectedPeople}
        isSoloAccount={isSoloAccount}
        embedded
      />
    </div>
  );
};

export default CalendarHubView;
