// ============================================================================
// db/events_journals_repo.ts — CRUD Sự kiện, Nhật ký & Đồng bộ 2 chiều Supabase
// (Cách ly theo `user_id` uuid của phiên đăng nhập cá nhân hiện tại)
// ============================================================================

import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { callSupabaseRest } from '../../core/auth';
import type { CalendarEvent, JournalEntry } from '../../core/types';
import { getActiveProfile } from '../profile_store';
import { getCurrentAccountId, getDb, isTauriRuntime, pad2 } from './connection';

interface EventRow {
  id: number;
  account_id: string;
  client_id: string;
  title: string;
  description: string;
  solar_date: string;
  type: string;
  is_recurring: number;
  created_at: string;
  updated_at?: string;
}

interface JournalRow {
  id: number;
  account_id: string;
  client_id: string;
  solar_date: string;
  content: string;
  mood: string;
  tags: string;
  created_at: string;
  updated_at: string;
}

interface RemoteEventRow {
  client_id: string;
  title: string;
  description?: string;
  solar_date: string;
  type?: string;
  is_recurring?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface RemoteJournalRow {
  client_id: string;
  solar_date: string;
  content?: string;
  mood?: string;
  tags?: string;
  created_at?: string;
  updated_at?: string;
}

export type CalendarEventInput = Omit<CalendarEvent, 'accountId'> & { accountId?: string };
export type JournalEntryInput = Omit<JournalEntry, 'accountId'> & { accountId?: string };

function generateClientId(prefix: 'ev' | 'jn'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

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
    clientId: row.client_id || undefined,
    accountId: row.account_id,
    title: row.title,
    description: row.description,
    solarDate: row.solar_date,
    type: row.type as CalendarEvent['type'],
    isRecurring: row.is_recurring === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRowToJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    clientId: row.client_id || undefined,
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
// Supabase Background Sync Helpers (`public.events` & `public.journals`)
// ---------------------------------------------------------------------------

async function pushEventToSupabase(
  userId: string,
  payload: {
    clientId: string;
    title: string;
    description: string;
    solarDate: string;
    type: string;
    isRecurring: boolean;
  }
): Promise<void> {
  if (!userId || !payload.clientId) return;
  await callSupabaseRest('events?on_conflict=user_id,client_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      client_id: payload.clientId,
      title: payload.title,
      description: payload.description || '',
      solar_date: payload.solarDate,
      type: payload.type || 'event',
      is_recurring: Boolean(payload.isRecurring),
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

async function deleteEventFromSupabase(userId: string, clientId: string): Promise<void> {
  if (!userId || !clientId) return;
  const uid = encodeURIComponent(userId);
  const cid = encodeURIComponent(clientId);
  await callSupabaseRest(`events?user_id=eq.${uid}&client_id=eq.${cid}`, {
    method: 'DELETE',
  }).catch(() => {});
}

async function pushJournalToSupabase(
  userId: string,
  payload: {
    clientId: string;
    solarDate: string;
    content: string;
    mood: string;
    tags: string;
  }
): Promise<void> {
  if (!userId || !payload.clientId) return;
  await callSupabaseRest('journals?on_conflict=user_id,client_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      client_id: payload.clientId,
      solar_date: payload.solarDate,
      content: payload.content,
      mood: payload.mood || '',
      tags: payload.tags || '',
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

async function deleteJournalFromSupabase(userId: string, clientId: string): Promise<void> {
  if (!userId || !clientId) return;
  const uid = encodeURIComponent(userId);
  const cid = encodeURIComponent(clientId);
  await callSupabaseRest(`journals?user_id=eq.${uid}&client_id=eq.${cid}`, {
    method: 'DELETE',
  }).catch(() => {});
}

/**
 * Đồng bộ 2 chiều `events` và `journals` giữa SQLite cục bộ và Supabase Cloud cho `userId`.
 */
export async function syncEventsAndJournalsWithSupabase(userId?: string): Promise<void> {
  const accId = resolveActiveAccountId(userId);
  if (!accId || !isTauriRuntime()) return;

  try {
    const database = await getDb();
    const uid = encodeURIComponent(accId);

    // 1. Đồng bộ Events
    const remoteEventsRes = await callSupabaseRest<RemoteEventRow[]>(
      `events?user_id=eq.${uid}&select=client_id,title,description,solar_date,type,is_recurring,created_at,updated_at&order=solar_date.asc`
    );
    if (remoteEventsRes.ok && Array.isArray(remoteEventsRes.data)) {
      const remoteMap = new Map<string, RemoteEventRow>();
      for (const r of remoteEventsRes.data) {
        if (r.client_id) remoteMap.set(r.client_id, r);
      }

      const localEvents = await database.select<EventRow[]>(
        'SELECT * FROM events WHERE account_id = ?',
        [accId]
      );
      for (const loc of localEvents) {
        let cid = loc.client_id;
        if (!cid) {
          cid = `local_ev_${loc.id}`;
          await database.execute('UPDATE events SET client_id = ? WHERE id = ?', [cid, loc.id]);
        }
        if (!remoteMap.has(cid)) {
          void pushEventToSupabase(accId, {
            clientId: cid,
            title: loc.title,
            description: loc.description,
            solarDate: loc.solar_date,
            type: loc.type,
            isRecurring: loc.is_recurring === 1,
          });
        }
      }

      for (const rem of remoteEventsRes.data) {
        if (!rem.client_id) continue;
        const existing = await database.select<{ id: number }[]>(
          'SELECT id FROM events WHERE account_id = ? AND client_id = ? LIMIT 1',
          [accId, rem.client_id]
        );
        if (existing.length > 0) {
          await database.execute(
            `UPDATE events
             SET title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?, updated_at = ?
             WHERE id = ? AND account_id = ?`,
            [
              rem.title,
              rem.description || '',
              rem.solar_date,
              rem.type || 'event',
              rem.is_recurring ? 1 : 0,
              rem.updated_at || new Date().toISOString(),
              existing[0].id,
              accId,
            ]
          );
        } else {
          await database.execute(
            `INSERT INTO events
             (account_id, client_id, title, description, solar_date, type, is_recurring, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              accId,
              rem.client_id,
              rem.title,
              rem.description || '',
              rem.solar_date,
              rem.type || 'event',
              rem.is_recurring ? 1 : 0,
              rem.created_at || new Date().toISOString(),
              rem.updated_at || new Date().toISOString(),
            ]
          );
        }
      }
    }

    // 2. Đồng bộ Journals
    const remoteJournalsRes = await callSupabaseRest<RemoteJournalRow[]>(
      `journals?user_id=eq.${uid}&select=client_id,solar_date,content,mood,tags,created_at,updated_at&order=solar_date.desc`
    );
    if (remoteJournalsRes.ok && Array.isArray(remoteJournalsRes.data)) {
      const remoteJMap = new Map<string, RemoteJournalRow>();
      for (const r of remoteJournalsRes.data) {
        if (r.client_id) remoteJMap.set(r.client_id, r);
      }

      const localJournals = await database.select<JournalRow[]>(
        'SELECT * FROM journals WHERE account_id = ?',
        [accId]
      );
      for (const loc of localJournals) {
        let cid = loc.client_id;
        if (!cid) {
          cid = `local_jn_${loc.id}`;
          await database.execute('UPDATE journals SET client_id = ? WHERE id = ?', [cid, loc.id]);
        }
        if (!remoteJMap.has(cid)) {
          void pushJournalToSupabase(accId, {
            clientId: cid,
            solarDate: loc.solar_date,
            content: loc.content,
            mood: loc.mood,
            tags: loc.tags,
          });
        }
      }

      for (const rem of remoteJournalsRes.data) {
        if (!rem.client_id) continue;
        const existing = await database.select<{ id: number }[]>(
          'SELECT id FROM journals WHERE account_id = ? AND client_id = ? LIMIT 1',
          [accId, rem.client_id]
        );
        if (existing.length > 0) {
          await database.execute(
            `UPDATE journals
             SET solar_date = ?, content = ?, mood = ?, tags = ?, updated_at = ?
             WHERE id = ? AND account_id = ?`,
            [
              rem.solar_date,
              rem.content || '',
              rem.mood || '',
              rem.tags || '',
              rem.updated_at || new Date().toISOString(),
              existing[0].id,
              accId,
            ]
          );
        } else {
          await database.execute(
            `INSERT INTO journals
             (account_id, client_id, solar_date, content, mood, tags, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              accId,
              rem.client_id,
              rem.solar_date,
              rem.content || '',
              rem.mood || '',
              rem.tags || '',
              rem.created_at || new Date().toISOString(),
              rem.updated_at || new Date().toISOString(),
            ]
          );
        }
      }
    }
  } catch (err) {
    console.warn('[Sync] syncEventsAndJournalsWithSupabase warning:', err);
  }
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

/** Thêm sự kiện mới gắn vào `account_id` hiện tại và đồng bộ ngầm lên Supabase. */
export async function addEvent(event: CalendarEventInput): Promise<number> {
  const accId = requireActiveAccountId(event.accountId);
  const clientId = event.clientId || generateClientId('ev');
  const nowIso = new Date().toISOString();

  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO events
       (account_id, client_id, title, description, solar_date, type, is_recurring, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        accId,
        clientId,
        event.title,
        event.description || '',
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        nowIso,
        nowIso,
      ]
    );

    void pushEventToSupabase(accId, {
      clientId,
      title: event.title,
      description: event.description || '',
      solarDate: event.solarDate,
      type: event.type,
      isRecurring: Boolean(event.isRecurring),
    });

    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add event:', error);
    throw error;
  }
}

/** Cập nhật sự kiện theo ID và đồng bộ ngầm lên Supabase. */
export async function updateEvent(event: CalendarEventInput): Promise<void> {
  const accId = requireActiveAccountId(event.accountId);
  try {
    const database = await getDb();
    const existing = await database.select<{ client_id: string }[]>(
      'SELECT client_id FROM events WHERE id = ? AND account_id = ? LIMIT 1',
      [event.id, accId]
    );
    const clientId =
      event.clientId || existing[0]?.client_id || (event.id ? `local_ev_${event.id}` : generateClientId('ev'));

    await database.execute(
      `UPDATE events
       SET client_id = ?, title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?, updated_at = ?
       WHERE id = ? AND account_id = ?`,
      [
        clientId,
        event.title,
        event.description || '',
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        new Date().toISOString(),
        event.id,
        accId,
      ]
    );

    void pushEventToSupabase(accId, {
      clientId,
      title: event.title,
      description: event.description || '',
      solarDate: event.solarDate,
      type: event.type,
      isRecurring: Boolean(event.isRecurring),
    });
  } catch (error) {
    console.error('[DB] Failed to update event:', error);
    throw error;
  }
}

/** Xóa sự kiện theo ID và đồng bộ xoá ngầm trên Supabase. */
export async function deleteEvent(id: number, accountId?: string): Promise<void> {
  const accId = requireActiveAccountId(accountId);
  try {
    const database = await getDb();
    const existing = await database.select<{ client_id: string }[]>(
      'SELECT client_id FROM events WHERE id = ? AND account_id = ? LIMIT 1',
      [id, accId]
    );
    const clientId = existing[0]?.client_id || '';

    await database.execute('DELETE FROM events WHERE id = ? AND account_id = ?', [id, accId]);

    if (clientId) {
      void deleteEventFromSupabase(accId, clientId);
    }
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

/** Thêm nhật ký mới gắn vào `account_id` hiện tại và đồng bộ ngầm lên Supabase. */
export async function addJournal(entry: JournalEntryInput): Promise<number> {
  const accId = requireActiveAccountId(entry.accountId);
  const clientId = entry.clientId || generateClientId('jn');
  const nowIso = new Date().toISOString();

  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO journals (account_id, client_id, solar_date, content, mood, tags, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [accId, clientId, entry.solarDate, entry.content, entry.mood || '', entry.tags || '', nowIso, nowIso]
    );

    void pushJournalToSupabase(accId, {
      clientId,
      solarDate: entry.solarDate,
      content: entry.content,
      mood: entry.mood || '',
      tags: entry.tags || '',
    });

    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add journal:', error);
    throw error;
  }
}

/** Cập nhật nhật ký theo ID và đồng bộ ngầm lên Supabase. */
export async function updateJournal(entry: JournalEntryInput): Promise<void> {
  const accId = requireActiveAccountId(entry.accountId);
  try {
    const database = await getDb();
    const existing = await database.select<{ client_id: string }[]>(
      'SELECT client_id FROM journals WHERE id = ? AND account_id = ? LIMIT 1',
      [entry.id, accId]
    );
    const clientId =
      entry.clientId || existing[0]?.client_id || (entry.id ? `local_jn_${entry.id}` : generateClientId('jn'));

    await database.execute(
      `UPDATE journals
       SET client_id = ?, solar_date = ?, content = ?, mood = ?, tags = ?, updated_at = ?
       WHERE id = ? AND account_id = ?`,
      [
        clientId,
        entry.solarDate,
        entry.content,
        entry.mood || '',
        entry.tags || '',
        new Date().toISOString(),
        entry.id,
        accId,
      ]
    );

    void pushJournalToSupabase(accId, {
      clientId,
      solarDate: entry.solarDate,
      content: entry.content,
      mood: entry.mood || '',
      tags: entry.tags || '',
    });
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

/** Xóa nhật ký theo ID và đồng bộ xoá ngầm trên Supabase. */
export async function deleteJournal(id: number, accountId?: string): Promise<void> {
  const accId = requireActiveAccountId(accountId);
  try {
    const database = await getDb();
    const existing = await database.select<{ client_id: string }[]>(
      'SELECT client_id FROM journals WHERE id = ? AND account_id = ? LIMIT 1',
      [id, accId]
    );
    const clientId = existing[0]?.client_id || '';

    await database.execute('DELETE FROM journals WHERE id = ? AND account_id = ?', [id, accId]);

    if (clientId) {
      void deleteJournalFromSupabase(accId, clientId);
    }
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
