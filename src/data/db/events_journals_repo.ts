// ============================================================================
// db/events_journals_repo.ts — CRUD Sự kiện, Nhật ký & Nhắc nhở sắp tới
// (Cách ly tuyệt đối theo `account_id` của tài khoản cá nhân đang đăng nhập)
// ============================================================================

import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import type { CalendarEvent, JournalEntry } from '../../core/types';
import { getActiveProfile } from '../profile_store';
import { getCurrentAccountId, getDb, isTauriRuntime, pad2 } from './connection';

interface EventRow {
  id: number;
  account_id: string;
  title: string;
  description: string;
  solar_date: string;
  type: string;
  is_recurring: number;
  created_at: string;
}

interface JournalRow {
  id: number;
  account_id: string;
  solar_date: string;
  content: string;
  mood: string;
  tags: string;
  created_at: string;
  updated_at: string;
}

export type CalendarEventInput = Omit<CalendarEvent, 'accountId'> & { accountId?: string };
export type JournalEntryInput = Omit<JournalEntry, 'accountId'> & { accountId?: string };

function resolveActiveAccountId(explicitAccountId?: string): string | null {
  const id = explicitAccountId || getActiveProfile()?.id || getCurrentAccountId();
  return id && id.trim() ? id.trim() : null;
}

function requireActiveAccountId(explicitAccountId?: string): string {
  const id = resolveActiveAccountId(explicitAccountId);
  if (!id) {
    throw new Error('Vui lòng đăng nhập để lưu sự kiện hoặc nhật ký cá nhân.');
  }
  return id;
}

function mapRowToEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    accountId: row.account_id,
    title: row.title,
    description: row.description,
    solarDate: row.solar_date,
    type: row.type as CalendarEvent['type'],
    isRecurring: row.is_recurring === 1,
    createdAt: row.created_at,
  };
}

function mapRowToJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    accountId: row.account_id,
    solarDate: row.solar_date,
    content: row.content,
    mood: row.mood,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Events CRUD
// ---------------------------------------------------------------------------

/** Lấy tất cả sự kiện của tài khoản hiện tại. */
export async function getEvents(accountId?: string): Promise<CalendarEvent[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE account_id = ? ORDER BY solar_date ASC',
      [accId]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events:', error);
    return [];
  }
}

/** Lấy sự kiện theo ngày dương lịch (YYYY-MM-DD) của tài khoản hiện tại. */
export async function getEventsByDate(
  solarDate: string,
  accountId?: string
): Promise<CalendarEvent[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE account_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [accId, solarDate]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by date:', error);
    return [];
  }
}

/** Lấy sự kiện theo tháng (bao gồm sự kiện lặp hằng năm) của tài khoản hiện tại. */
export async function getEventsByMonth(
  year: number,
  month: number,
  accountId?: string
): Promise<CalendarEvent[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const monthStr = String(month).padStart(2, '0');
    const start = `${year}-${monthStr}-01`;
    const nextStart =
      month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const rows = await database.select<EventRow[]>(
      `SELECT * FROM events
       WHERE account_id = ? AND ((solar_date >= ? AND solar_date < ?) OR (is_recurring = 1 AND substr(solar_date, 6, 2) = ?))
       ORDER BY substr(solar_date, 9, 2) ASC`,
      [accId, start, nextStart, monthStr]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by month:', error);
    return [];
  }
}

/** Thêm sự kiện mới gắn vào `account_id` hiện tại. Trả về ID của sự kiện vừa tạo. */
export async function addEvent(event: CalendarEventInput): Promise<number> {
  const accId = requireActiveAccountId(event.accountId);
  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO events (account_id, title, description, solar_date, type, is_recurring)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        accId,
        event.title,
        event.description || '',
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
      ]
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add event:', error);
    throw error;
  }
}

/** Cập nhật sự kiện theo ID (giới hạn trong `account_id` hiện tại). */
export async function updateEvent(event: CalendarEventInput): Promise<void> {
  const accId = requireActiveAccountId(event.accountId);
  try {
    const database = await getDb();
    await database.execute(
      `UPDATE events
       SET title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?
       WHERE id = ? AND account_id = ?`,
      [
        event.title,
        event.description || '',
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.id,
        accId,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update event:', error);
    throw error;
  }
}

/** Xóa sự kiện theo ID (giới hạn trong `account_id` hiện tại). */
export async function deleteEvent(id: number, accountId?: string): Promise<void> {
  const accId = requireActiveAccountId(accountId);
  try {
    const database = await getDb();
    await database.execute('DELETE FROM events WHERE id = ? AND account_id = ?', [id, accId]);
  } catch (error) {
    console.error('[DB] Failed to delete event:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Journals CRUD
// ---------------------------------------------------------------------------

/** Lấy tất cả nhật ký của tài khoản hiện tại. */
export async function getJournals(accountId?: string): Promise<JournalEntry[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE account_id = ? ORDER BY solar_date DESC, id DESC',
      [accId]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals:', error);
    return [];
  }
}

/** Lấy danh sách nhật ký gần nhất của tài khoản hiện tại. */
export async function getRecentJournals(
  limit = 20,
  accountId?: string
): Promise<JournalEntry[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE account_id = ? ORDER BY solar_date DESC, id DESC LIMIT ?',
      [accId, Math.max(1, limit)]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get recent journals:', error);
    return [];
  }
}

/** Lấy nhật ký theo ngày dương lịch (YYYY-MM-DD) của tài khoản hiện tại. */
export async function getJournalsByDate(
  solarDate: string,
  accountId?: string
): Promise<JournalEntry[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE account_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [accId, solarDate]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by date:', error);
    return [];
  }
}

/** Lấy nhật ký theo tháng (YYYY-MM-%) của tài khoản hiện tại. */
export async function getJournalsByMonth(
  year: number,
  month: number,
  accountId?: string
): Promise<JournalEntry[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const monthStr = String(month).padStart(2, '0');
    const pattern = `${year}-${monthStr}-%`;
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE account_id = ? AND solar_date LIKE ? ORDER BY solar_date ASC',
      [accId, pattern]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by month:', error);
    return [];
  }
}

/** Thêm nhật ký mới gắn vào `account_id` hiện tại. Trả về ID của nhật ký vừa tạo. */
export async function addJournal(entry: JournalEntryInput): Promise<number> {
  const accId = requireActiveAccountId(entry.accountId);
  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO journals (account_id, solar_date, content, mood, tags)
       VALUES (?, ?, ?, ?, ?)`,
      [accId, entry.solarDate, entry.content, entry.mood || '', entry.tags || '']
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add journal:', error);
    throw error;
  }
}

/** Cập nhật nhật ký theo ID (giới hạn trong `account_id` hiện tại). */
export async function updateJournal(entry: JournalEntryInput): Promise<void> {
  const accId = requireActiveAccountId(entry.accountId);
  try {
    const database = await getDb();
    await database.execute(
      `UPDATE journals
       SET solar_date = ?, content = ?, mood = ?, tags = ?, updated_at = datetime('now')
       WHERE id = ? AND account_id = ?`,
      [entry.solarDate, entry.content, entry.mood || '', entry.tags || '', entry.id, accId]
    );
  } catch (error) {
    console.error('[DB] Failed to update journal:', error);
    throw error;
  }
}

/** Thêm mới hoặc cập nhật nhật ký (nếu `entry.id` đã tồn tại). Trả về ID bản ghi. */
export async function saveJournal(entry: JournalEntryInput): Promise<number> {
  if (typeof entry.id === 'number' && entry.id > 0) {
    await updateJournal(entry);
    return entry.id;
  }
  return addJournal(entry);
}

/** Xóa nhật ký theo ID (giới hạn trong `account_id` hiện tại). */
export async function deleteJournal(id: number, accountId?: string): Promise<void> {
  const accId = requireActiveAccountId(accountId);
  try {
    const database = await getDb();
    await database.execute('DELETE FROM journals WHERE id = ? AND account_id = ?', [id, accId]);
  } catch (error) {
    console.error('[DB] Failed to delete journal:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Anniversaries & Upcoming Special Events
// ---------------------------------------------------------------------------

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
    const mmdd = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const key = `${d.getFullYear()}-${mmdd}`;
    for (const e of allEvents) {
      if (e.isRecurring) {
        const eMmdd = e.solarDate.slice(5, 10);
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
