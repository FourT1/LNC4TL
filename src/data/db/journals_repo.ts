// ============================================================================
// db/journals_repo.ts — CRUD Nhật ký (`journals`) theo `account_id` + đồng bộ ngầm Supabase
// ============================================================================

import { monthKey } from '../../core/shared/date_format';
import type { JournalEntry } from '../../core/types';
import { getDb, isTauriRuntime } from './connection';
import {
  generateClientId,
  mapRowToJournal,
  requireActiveAccountId,
  resolveActiveAccountId,
  type JournalEntryInput,
  type JournalRow,
} from './events_journals_internal';
import { deleteJournalFromSupabase, pushJournalToSupabase } from './events_journals_remote';

export type { JournalEntryInput } from './events_journals_internal';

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
    // Mẫu LIKE 'yyyy-mm-%' khớp mọi ngày trong tháng
    const pattern = `${monthKey(year, month)}-%`;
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
