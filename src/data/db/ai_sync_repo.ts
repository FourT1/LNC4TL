// ============================================================================
// db/ai_sync_repo.ts — Đồng bộ `ai_readings`, `ai_chat_sessions`, `ai_chat_messages` Supabase → SQLite
// ============================================================================

import { callSupabaseRest } from '../../core/auth';
import { getActiveProfile } from '../profile_store';
import {
  MAX_RECENT_AI_SESSIONS,
  aiSessionCutoffIso,
  type RemoteAiChatMessageRow,
  type RemoteAiChatSessionRow,
  type RemoteAiReadingRow,
} from './ai_cache_internal';
import { getCurrentAccountId, getDb, isTauriRuntime } from './connection';

/**
 * Đồng bộ `ai_readings`, `ai_chat_sessions` và `ai_chat_messages` từ Supabase về SQLite khi đăng nhập.
 */
export async function syncAiDataWithSupabase(userId?: string): Promise<void> {
  const accId = userId || getActiveProfile()?.id || getCurrentAccountId();
  if (!accId || !isTauriRuntime()) return;

  try {
    const database = await getDb();
    const uid = encodeURIComponent(accId);
    const cutoffIso = aiSessionCutoffIso();

    // 1. Đồng bộ ai_readings
    const readingsRes = await callSupabaseRest<RemoteAiReadingRow[]>(
      `ai_readings?user_id=eq.${uid}&select=reading_type,period_key,profile_hash,title,content,updated_at`
    );
    if (readingsRes.ok && Array.isArray(readingsRes.data)) {
      for (const r of readingsRes.data) {
        if (!r.reading_type || !r.period_key || !r.content) continue;
        await database.execute(
          `INSERT INTO ai_readings
           (account_id, reading_type, period_key, profile_hash, title, content, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(account_id, reading_type, period_key)
           DO UPDATE SET
             profile_hash = excluded.profile_hash,
             title = excluded.title,
             content = excluded.content,
             updated_at = excluded.updated_at`,
          [
            accId,
            r.reading_type,
            r.period_key,
            r.profile_hash || '',
            r.title || '',
            r.content,
            r.updated_at || new Date().toISOString(),
          ]
        );
      }
    }

    // 2. Đồng bộ ai_chat_sessions gần nhất trong 7 ngày
    const sessionsRes = await callSupabaseRest<RemoteAiChatSessionRow[]>(
      `ai_chat_sessions?user_id=eq.${uid}&updated_at=gte.${encodeURIComponent(
        cutoffIso
      )}&select=id,title,summary,created_at,updated_at&order=updated_at.desc&limit=${MAX_RECENT_AI_SESSIONS}`
    );
    if (sessionsRes.ok && Array.isArray(sessionsRes.data) && sessionsRes.data.length > 0) {
      for (const s of sessionsRes.data) {
        if (!s.id) continue;
        await database.execute(
          `INSERT INTO ai_chat_sessions (id, account_id, title, summary, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             account_id = excluded.account_id,
             title = excluded.title,
             summary = excluded.summary,
             updated_at = excluded.updated_at`,
          [s.id, accId, s.title, s.summary || '', s.created_at, s.updated_at]
        );

        // Nếu trên máy chưa có tin nhắn nào của session này thì tải về từ Supabase
        const localMsgCount = await database.select<{ cnt: number }[]>(
          'SELECT COUNT(*) as cnt FROM ai_chat_messages WHERE account_id = ? AND session_id = ?',
          [accId, s.id]
        );
        if ((localMsgCount[0]?.cnt || 0) === 0) {
          const msgsRes = await callSupabaseRest<RemoteAiChatMessageRow[]>(
            `ai_chat_messages?user_id=eq.${uid}&session_id=eq.${encodeURIComponent(
              s.id
            )}&select=id,session_id,role,content,created_at&order=id.asc&limit=100`
          );
          if (msgsRes.ok && Array.isArray(msgsRes.data)) {
            for (const m of msgsRes.data) {
              await database.execute(
                `INSERT INTO ai_chat_messages (account_id, session_id, role, content, created_at)
                 VALUES (?, ?, ?, ?, ?)`,
                [accId, m.session_id || s.id, m.role, m.content, m.created_at]
              );
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Sync] syncAiDataWithSupabase warning:', err);
  }
}
