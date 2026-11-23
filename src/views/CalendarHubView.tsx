import React from 'react';
import { CalendarDays, Sun, ArrowLeft, ArrowRight } from 'lucide-react';
import type { CalendarSubView, PersonId } from '../core/types';
import { formatDMY } from '../core/calendar_engine';
import Tab3_FengShuiCalendar from './Tab3_FengShuiCalendar';
import Tab1_DailyDashboard from './Tab1_DailyDashboard';

interface CalendarHubViewProps {
  subView: CalendarSubView;
  onSubViewChange: (sub: CalendarSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  selectedPeople: PersonId[];
}

/**
 * Phân hệ gộp Lịch Trạch Cát (Tổng quan tháng) -> Trạch Nhật (Chi tiết ngày).
 * Mặc định mở Lịch Trạch Cát; người dùng bấm đúp ô ngày hoặc chọn nút chi tiết để đi sâu.
 */
const CalendarHubView: React.FC<CalendarHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedDate,
  onDateChange,
  selectedPeople,
}) => {
  const handleOpenDailyForDate = (date: Date) => {
    onDateChange(date);
    onSubViewChange('daily');
  };

  const handleOpenTodayDaily = () => {
    onDateChange(new Date());
    onSubViewChange('daily');
  };

  return (
    <div className="w-full min-w-0">
      {/* Thanh chuyển cấp độ Tổng thể (Tháng) <-> Chi tiết (Ngày) */}
      <div className="w-full max-w-7xl mx-auto px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1118] border border-slate-800"
          role="tablist"
          aria-label="Chế độ xem Lịch và Trạch Nhật"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'month'}
            onClick={() => onSubViewChange('month')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring ${
              subView === 'month'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Lịch Trạch Cát</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'daily'}
            onClick={() => onSubViewChange('daily')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring num-tabular ${
              subView === 'daily'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Trạch Nhật · {formatDMY(selectedDate)}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {subView === 'month' ? (
            <>
              <span className="hidden md:inline text-xs text-slate-400">
                Bấm đúp vào ô ngày để xem Trạch Nhật chi tiết
              </span>
              <button
                type="button"
                onClick={handleOpenTodayDaily}
                className="px-3 py-1.5 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-amber-500/35 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
              >
                <span>Trạch Nhật hôm nay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onSubViewChange('month')}
              className="px-3 py-1.5 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/70 text-slate-200 hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Lịch Tháng</span>
            </button>
          )}
        </div>
      </div>

      {subView === 'month' ? (
        <Tab3_FengShuiCalendar
          selectedDate={selectedDate}
          onDateSelect={onDateChange}
          onOpenDailyDetail={handleOpenDailyForDate}
          selectedPeople={selectedPeople}
          embedded
        />
      ) : (
        <Tab1_DailyDashboard
          selectedDate={selectedDate}
          onDateChange={onDateChange}
          selectedPeople={selectedPeople}
          embedded
        />
      )}
    </div>
  );
};

export default CalendarHubView;
