import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { meetsProfileRequirement } from '../core/auth';
import type { CalendarSubView, PersonProfile, ProfileRequirementLevel } from '../core/types';
import { getActiveProfile } from '../data/profile_store';
import { useIsMobileViewport } from '../components/shared/useIsMobileViewport';
import Tab3_FengShuiCalendar from './Tab3_FengShuiCalendar';
import Tab1_DailyDashboard from './Tab1_DailyDashboard';
import HomNayView from './HomNayView';

export interface CalendarHubViewProps {
  subView: CalendarSubView;
  onSubViewChange: (sub: CalendarSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  /** Báo tháng đang hiển thị trên lưới Lịch Tháng (đổi ảnh nền & palette theo tháng). */
  onVisibleMonthChange?: (year: number, month0: number) => void;
  profile: PersonProfile | null;
  /** Tăng lên mỗi khi vừa đồng bộ xong dữ liệu từ máy chủ */
  dataVersion: number;
  onRequireProfile: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
}

/**
 * Phân hệ Lịch: lưới tháng ('month') và một ngày ('daily').
 * 'daily' là màn Hôm Nay trên điện thoại, là Chi tiết Nhật Vận trên Windows.
 */
const CalendarHubView: React.FC<CalendarHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedDate,
  onDateChange,
  onVisibleMonthChange,
  profile,
  dataVersion,
  onRequireProfile,
}) => {
  const isMobile = useIsMobileViewport();

  const handleOpenDailyForDate = (date: Date) => {
    onDateChange(date);
    // Điện thoại: Hôm Nay hiện được điểm chung nên không đòi giờ sinh
    if (isMobile) {
      onSubViewChange('daily');
      return;
    }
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

  if (isMobile) {
    return (
      <HomNayView
        date={selectedDate}
        onDateChange={onDateChange}
        profile={profile}
        onRequireProfile={onRequireProfile}
        dataVersion={dataVersion}
      />
    );
  }

  return (
    <div className="w-full min-w-0">
      <div className="flex w-full max-w-7xl mx-auto px-5 pt-4 items-center justify-end">
        <button
          type="button"
          onClick={() => onSubViewChange('month')}
          className="px-3 py-1.5 rounded-lg bg-paper-card hover:bg-paper-raised border border-line/70 text-ink hover:text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors focus-ring"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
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
