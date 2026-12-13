import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { meetsProfileRequirement } from '../core/auth';
import type { CalendarSubView, PersonProfile, ProfileRequirementLevel } from '../core/types';
import { getActiveProfile } from '../data/profile_store';
import Tab3_FengShuiCalendar from './Tab3_FengShuiCalendar';
import Tab1_DailyDashboard from './Tab1_DailyDashboard';

export interface CalendarHubViewProps {
  subView: CalendarSubView;
  onSubViewChange: (sub: CalendarSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  /** Báo tháng đang hiển thị trên lưới Lịch Tháng (đổi ảnh nền & palette theo tháng). */
  onVisibleMonthChange?: (year: number, month0: number) => void;
  profile: PersonProfile | null;
  onRequireProfile: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
}

/**
 * Phân hệ Lịch Trạch Cát (Tổng quan tháng) -> Chi tiết Nhật Vận (Theo ngày).
 * Mặc định mở Lịch Trạch Cát; bấm đúp ô ngày hoặc chọn "Xem Chi tiết Nhật Vận" để đi sâu.
 */
const CalendarHubView: React.FC<CalendarHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedDate,
  onDateChange,
  onVisibleMonthChange,
  profile,
  onRequireProfile,
}) => {
  const handleOpenDailyForDate = (date: Date) => {
    onDateChange(date);
    // Đối chiếu cả store đồng bộ để mở ngay sau khi người dùng vừa lưu trên Popup hồ sơ
    const latestProfile = getActiveProfile() ?? profile;
    if (meetsProfileRequirement(latestProfile, 'full_chart')) {
      onSubViewChange('daily');
      return;
    }
    onRequireProfile('Chi tiết Nhật Vận', 'full_chart', () => {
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
        onVisibleMonthChange={onVisibleMonthChange}
        profile={profile}
        onRequireProfile={onRequireProfile}
      />
    );
  }

  return (
    <div className="w-full min-w-0">
      {/* Nút quay lại chỉ có trên desktop: mobile đã có tab Lịch ở thanh dưới */}
      <div className="hidden md:flex w-full max-w-7xl mx-auto px-5 pt-4 items-center justify-end">
        <button
          type="button"
          onClick={() => onSubViewChange('month')}
          className="min-h-[44px] md:min-h-0 px-3.5 md:px-3 py-2 md:py-1.5 rounded-xl md:rounded-lg bg-obsidian-card/90 md:bg-obsidian-card hover:bg-obsidian-elevated border border-slate-700/70 text-slate-200 hover:text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors focus-ring"
        >
          <ArrowLeft className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" strokeWidth={1.5} />
          <span>Quay lại Lịch Tháng</span>
        </button>
      </div>

      <Tab1_DailyDashboard
        selectedDate={selectedDate}
        onDateChange={onDateChange}
        profile={profile}
        onRequireProfile={onRequireProfile}
        embedded
      />
    </div>
  );
};

export default CalendarHubView;
