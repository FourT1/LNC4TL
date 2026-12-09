// ============================================================================
// db/events_upcoming.ts — Sự kiện sắp tới, ngày kỷ niệm lặp hằng năm & thông báo hệ thống
// ============================================================================

import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { dateToIsoDate, pad2 } from '../../core/shared/date_format';
import type { CalendarEvent } from '../../core/types';
import { isTauriRuntime } from './connection';
import { getEvents } from './events_repo';

/** Năm nhuận Dương lịch: chia hết cho 4 nhưng không chia hết cho 100, hoặc chia hết cho 400 */
const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export interface UpcomingSpecialEvent {
  /** Ngày diễn ra sự kiện (YYYY-MM-DD) */
  date: string;
  /** Số ngày còn lại tính từ ngày gốc (0 = hôm nay, 1 = ngày mai...) */
  daysLeft: number;
  /** Thông tin sự kiện */
  event: CalendarEvent;
}

/**
 * Lấy danh sách các sự kiện đặc biệt (cả sự kiện lặp hằng năm và sự kiện 1 lần)
 * rơi vào khoảng `[fromDate, fromDate + days]` (mặc định 7 ngày tới).
 */
export async function getUpcomingSpecialEvents(
  days = 7,
  fromDate: Date = new Date(),
  accountId?: string
): Promise<UpcomingSpecialEvent[]> {
  const allEvents = await getEvents(accountId);
  if (allEvents.length === 0) return [];
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const hits: UpcomingSpecialEvent[] = [];

  for (let offset = 0; offset <= days; offset++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    // 'mm-dd' (bỏ phần năm) để so khớp sự kiện lặp hằng năm
    const mmdd = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const key = dateToIsoDate(d);
    for (const e of allEvents) {
      if (e.isRecurring) {
        const eMmdd = e.solarDate.slice(5, 10);
        // Sự kiện 29/02 được nhắc vào 28/02 ở năm không nhuận
        const match =
          eMmdd === mmdd ||
          (eMmdd === '02-29' && mmdd === '02-28' && !isLeapYear(d.getFullYear()));
        if (match) {
          hits.push({ date: key, daysLeft: offset, event: e });
        }
      } else if (e.solarDate === key) {
        hits.push({ date: key, daysLeft: offset, event: e });
      }
    }
  }
  return hits;
}

/** Sự kiện sắp tới rơi vào [hôm nay, hôm nay + days], dùng cho thông báo hệ thống. */
export async function getUpcomingAnniversaries(
  days = 7,
  accountId?: string
): Promise<{ date: string; event: CalendarEvent }[]> {
  const hits = await getUpcomingSpecialEvents(days, new Date(), accountId);
  return hits.map(({ date, event }) => ({ date, event }));
}

/** Gửi thông báo hệ thống (OS Notification) cho các sự kiện sắp tới của tài khoản hiện tại. */
export async function notifyAnniversaries(days = 7, accountId?: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === 'granted';
    if (!granted) return;

    const items = await getUpcomingAnniversaries(days, accountId);
    for (const { date, event } of items) {
      sendNotification({
        title: `Lưu Nhật Các — ${event.title}`,
        body: event.description ? `${date}: ${event.description}` : `Sắp đến ngày ${date}`,
      });
    }
  } catch (err) {
    console.error('[DB] Anniversary notification failed:', err);
  }
}
