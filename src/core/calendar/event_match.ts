// ============================================================================
// calendar/event_match.ts — Sự kiện có rơi vào một ngày hay không.
// Dùng chung cho Lịch, Nhật Vận và nhắc nhở để ba nơi luôn cho cùng kết quả.
// ============================================================================
import type { CalendarEvent } from '../types';

/** Năm nhuận Dương lịch: chia hết cho 4 nhưng không chia hết cho 100, hoặc chia hết cho 400 */
const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/**
 * Sự kiện có rơi vào ngày `isoDate` (YYYY-MM-DD) không.
 * Sự kiện lặp hằng năm so theo tháng-ngày; ngày 29/2 tính vào 28/2 ở năm không nhuận.
 */
export function eventFallsOn(
  event: Pick<CalendarEvent, 'solarDate' | 'isRecurring'>,
  isoDate: string
): boolean {
  if (event.solarDate === isoDate) return true;
  if (!event.isRecurring) return false;
  const eventDay = event.solarDate.slice(5, 10);
  const day = isoDate.slice(5, 10);
  return (
    eventDay === day ||
    (eventDay === '02-29' && day === '02-28' && !isLeapYear(Number(isoDate.slice(0, 4))))
  );
}
