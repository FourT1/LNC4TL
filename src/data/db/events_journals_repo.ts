// ============================================================================
// db/events_journals_repo.ts — CRUD Sự kiện, Nhật ký & Nhắc nhở sắp tới
// (Cách ly tuyệt đối theo family_id)
// ============================================================================

import type { CalendarEvent, JournalEntry } from '../../core/types';
import { getDb, getCurrentFamilyId, pad2 } from './connection';

interface EventRow {
  id: number;
  title: string;
  description: string;
  solar_date: string;
  type: string;
  is_recurring: number;
  person_id: string;
  created_at: string;
}

interface JournalRow {
  id: number;
  solar_date: string;
  content: string;
  mood: string;
  tags: string;
  person_id: string;
  created_at: string;
  updated_at: string;
}

function mapRowToEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    solarDate: row.solar_date,
    type: row.type as CalendarEvent['type'],
    isRecurring: row.is_recurring === 1,
    personId: row.person_id as CalendarEvent['personId'],
    createdAt: row.created_at,
  };
}

function mapRowToJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    solarDate: row.solar_date,
    content: row.content,
    mood: row.mood,
    tags: row.tags,
    personId: row.person_id as JournalEntry['personId'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Events CRUD
// ---------------------------------------------------------------------------

/** Lấy tất cả sự kiện của gia đình hiện tại. */
export async function getEvents(): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE family_id = ? ORDER BY solar_date ASC',
      [famId]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events:', error);
    return [];
  }
}

/** Lấy sự kiện theo ngày dương lịch (YYYY-MM-DD) của gia đình hiện tại. */
export async function getEventsByDate(solarDate: string): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE family_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [famId, solarDate]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by date:', error);
    return [];
  }
}

/** Lấy sự kiện theo tháng (YYYY-MM-%) của gia đình hiện tại. */
export async function getEventsByMonth(year: number, month: number): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const monthStr = String(month).padStart(2, '0');
    const start = `${year}-${monthStr}-01`;
    const nextStart =
      month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const rows = await database.select<EventRow[]>(
      `SELECT * FROM events
       WHERE family_id = ? AND ((solar_date >= ? AND solar_date < ?) OR (is_recurring = 1 AND substr(solar_date, 6, 2) = ?))
       ORDER BY substr(solar_date, 9, 2) ASC`,
      [famId, start, nextStart, monthStr]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by month:', error);
    return [];
  }
}

/** Thêm sự kiện mới (gắn chặt vào family_id hiện tại). Trả về ID của sự kiện vừa tạo. */
export async function addEvent(event: CalendarEvent): Promise<number> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const result = await database.execute(
      `INSERT INTO events (family_id, title, description, solar_date, type, is_recurring, person_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        famId,
        event.title,
        event.description,
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.personId,
      ]
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add event:', error);
    throw error;
  }
}

/** Cập nhật sự kiện theo ID (giới hạn trong family_id hiện tại). */
export async function updateEvent(event: CalendarEvent): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute(
      `UPDATE events
       SET title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?, person_id = ?
       WHERE id = ? AND family_id = ?`,
      [
        event.title,
        event.description,
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.personId,
        event.id,
        famId,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update event:', error);
    throw error;
  }
}

/** Xóa sự kiện theo ID (giới hạn trong family_id hiện tại). */
export async function deleteEvent(id: number): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute('DELETE FROM events WHERE id = ? AND family_id = ?', [id, famId]);
  } catch (error) {
    console.error('[DB] Failed to delete event:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Journals CRUD
// ---------------------------------------------------------------------------

/** Lấy tất cả nhật ký của gia đình hiện tại. */
export async function getJournals(): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? ORDER BY solar_date DESC',
      [famId]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals:', error);
    return [];
  }
}

/** Lấy nhật ký theo ngày dương lịch (YYYY-MM-DD) của gia đình hiện tại. */
export async function getJournalsByDate(solarDate: string): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [famId, solarDate]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by date:', error);
    return [];
  }
}

/** Lấy nhật ký theo tháng (YYYY-MM-%) của gia đình hiện tại. */
export async function getJournalsByMonth(year: number, month: number): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const monthStr = String(month).padStart(2, '0');
    const pattern = `${year}-${monthStr}-%`;
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? AND solar_date LIKE ? ORDER BY solar_date ASC',
      [famId, pattern]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by month:', error);
    return [];
  }
}

/** Thêm nhật ký mới (gắn chặt vào family_id hiện tại). Trả về ID của nhật ký vừa tạo. */
export async function addJournal(entry: JournalEntry): Promise<number> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const result = await database.execute(
      `INSERT INTO journals (family_id, solar_date, content, mood, tags, person_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [famId, entry.solarDate, entry.content, entry.mood, entry.tags, entry.personId]
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add journal:', error);
    throw error;
  }
}

/** Cập nhật nhật ký theo ID (giới hạn trong family_id hiện tại). */
export async function updateJournal(entry: JournalEntry): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute(
      `UPDATE journals
       SET solar_date = ?, content = ?, mood = ?, tags = ?, person_id = ?, updated_at = datetime('now')
       WHERE id = ? AND family_id = ?`,
      [entry.solarDate, entry.content, entry.mood, entry.tags, entry.personId, entry.id, famId]
    );
  } catch (error) {
    console.error('[DB] Failed to update journal:', error);
    throw error;
  }
}

/** Xóa nhật ký theo ID (giới hạn trong family_id hiện tại). */
export async function deleteJournal(id: number): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute('DELETE FROM journals WHERE id = ? AND family_id = ?', [id, famId]);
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
  fromDate: Date = new Date()
): Promise<UpcomingSpecialEvent[]> {
  const allEvents = await getEvents();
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

/** Sự kiện lặp lại rơi vào [hôm nay, hôm nay + days], dùng cho thông báo hệ thống. */
export async function getUpcomingAnniversaries(
  days = 7
): Promise<{ date: string; event: CalendarEvent }[]> {
  const hits = await getUpcomingSpecialEvents(days);
  return hits.map(({ date, event }) => ({ date, event }));
}
