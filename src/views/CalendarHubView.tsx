import React from 'react';
import type { CalendarSubView, PersonProfile, ProfileRequirementLevel } from '../core/types';
import Tab3_FengShuiCalendar from './Tab3_FengShuiCalendar';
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
 * Phân hệ Lịch: lưới tháng ('month') và màn Hôm Nay của một ngày ('daily').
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
  const handleOpenDailyForDate = (date: Date) => {
    onDateChange(date);
    onSubViewChange('daily');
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
    <HomNayView
      date={selectedDate}
      onDateChange={onDateChange}
      profile={profile}
      onRequireProfile={onRequireProfile}
      dataVersion={dataVersion}
    />
  );
};

export default CalendarHubView;
