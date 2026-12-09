// ============================================================================
// db/events_journals_sync.ts — Đồng bộ 2 chiều `events` & `journals` SQLite ⇄ Supabase
// ============================================================================

import { callSupabaseRest } from '../../core/auth';
import { getDb, isTauriRuntime } from './connection';
import {
  resolveActiveAccountId,
  type EventRow,
  type JournalRow,
  type RemoteEventRow,
  type RemoteJournalRow,
} from './events_journals_internal';
import { pushEventToSupabase, pushJournalToSupabase } from './events_journals_remote';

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
