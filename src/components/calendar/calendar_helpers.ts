// ============================================================================
// calendar/calendar_helpers.ts — Nhãn, màu, kiểu ô ngày và hàm dùng chung của màn Lịch
// ============================================================================
import type { DayCategory, DayScore } from '../../core/types';

export const dayOfWeekHeaders = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const categoryCalClass: Record<DayCategory, string> = {
  excellent: 'cal-excellent',
  good: 'cal-good',
  neutral: 'cal-neutral',
  caution: 'cal-caution',
};

export const categoryLabel: Record<DayCategory, string> = {
  excellent: 'Đại Cát',
  good: 'Tốt',
  neutral: 'Bình Thường',
  caution: 'Cần Tránh',
};

export const categoryColor: Record<DayCategory, string> = {
  excellent: 'bg-emerald-700',
  good: 'bg-sky-700',
  neutral: 'bg-line-strong',
  caution: 'bg-red-700',
};

export const monthNames = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

/** Dữ liệu một ô ngày trên lưới Lịch Tháng */
export interface DayCellData {
  date: Date;
  solarDay: number;
  lunarDay: number;
  lunarDayName: string;
  holidayName: string | null;
  score: DayScore | null;
  isCurrentMonth: boolean;
  isToday: boolean;
}

/** Nhãn ngày âm trong ô lịch (desktop) */
export const formatCellLunarLabel = (lunarDay: number): string => {
  if (lunarDay === 0) return '—';
  if (lunarDay === 1) return 'Mùng 1';
  if (lunarDay === 15) return 'Ngày Rằm';
  return `${lunarDay}`;
};
