// ============================================================================
// day_labels.ts — Bộ nhãn DUY NHẤT cho mức độ của một ngày, dùng ở mọi màn.
// ============================================================================
import type { DayCategory } from './types';

export const DAY_CATEGORY_LABEL: Record<DayCategory, string> = {
  excellent: 'Đại Cát',
  good: 'Tốt',
  neutral: 'Bình Thường',
  caution: 'Cần Tránh',
};
