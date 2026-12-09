// ============================================================================
// trach_nhat/date_helpers.ts — Tiện ích ngày tháng cho vòng quét Trạch Nhật
// ============================================================================
import { dateToIsoDate } from '../shared/date_format';

/** Khoá ngày 'yyyy-mm-dd' theo giờ địa phương. */
export function toDateKey(d: Date): string {
  return dateToIsoDate(d);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isWeekend(d: Date): boolean {
  const w = d.getDay();
  return w === 0 || w === 6;
}

/** Số ngày (tính cả 2 đầu) giữa hai mốc đã đưa về đầu ngày. */
export function countDays(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86400000) + 1;
}
