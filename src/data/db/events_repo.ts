// ============================================================================
// db/events_repo.ts — CRUD Sự kiện (`events`) theo `account_id` + đồng bộ ngầm Supabase
// ============================================================================

import { pad2, toIsoDate } from '../../core/shared/date_format';
import { eventFallsOn } from '../../core/calendar/event_match';
import type { CalendarEvent } from '../../core/types';
import { getDb, isTauriRuntime } from './connection';
import {
  generateClientId,
  mapRowToEvent,
  requireActiveAccountId,
  resolveActiveAccountId,
  type CalendarEventInput,
  type EventRow,
} from './events_journals_internal';
import { deleteEventFromSupabase, pushEventToSupabase } from './events_journals_remote';

export type { CalendarEventInput } from './events_journals_internal';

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

/** Lấy sự kiện của một ngày dương lịch (YYYY-MM-DD), gồm cả sự kiện lặp hằng năm rơi vào ngày đó. */
export async function getEventsByDate(
  solarDate: string,
  accountId?: string
): Promise<CalendarEvent[]> {
  const accId = resolveActiveAccountId(accountId);
  if (!accId || !isTauriRuntime()) return [];

  try {
    const database = await getDb();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE account_id = ? AND (solar_date = ? OR is_recurring = 1) ORDER BY created_at ASC',
      [accId, solarDate]
    );
    return rows.map(mapRowToEvent).filter((event) => eventFallsOn(event, solarDate));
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
    const monthStr = pad2(month);
    // Khoảng [ngày 1 tháng này, ngày 1 tháng sau) — tháng 12 thì sang 01/01 năm sau
    const start = toIsoDate(year, month, 1);
    const nextStart = month === 12 ? toIsoDate(year + 1, 1, 1) : toIsoDate(year, month + 1, 1);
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
