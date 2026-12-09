// ============================================================================
// db/ai_chat_sessions_repo.ts — Phiên hội thoại Đại Sư Tử Vi AI (`ai_chat_sessions`)
// Giữ tối đa 5 phiên gần nhất trong 7 ngày; fallback localStorage khi chạy trình duyệt.
// ============================================================================

import type { AiChatMessage, AiChatSession } from '../../core/types';
import {
  LOCAL_AI_CHAT_FALLBACK_KEY,
  LOCAL_AI_SESSIONS_FALLBACK_KEY,
  MAX_RECENT_AI_SESSIONS,
  aiSessionCutoffIso,
  pushAiChatSessionToSupabase,
  type AiChatSessionRow,
} from './ai_cache_internal';
import { getDb, isTauriRuntime } from './connection';

/** Tự động dọn phiên chat Đại Sư Tử Vi AI: giữ tối đa 5 phiên gần nhất trong 7 ngày của tài khoản */
export async function pruneAiChatSessions(accountId: string): Promise<void> {
  if (!accountId) return;
  const cutoffIso = aiSessionCutoffIso();

  if (!isTauriRuntime()) {
    try {
      const rawSess = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      const allSess: AiChatSession[] = rawSess ? JSON.parse(rawSess) : [];
      const others = allSess.filter((s) => s.accountId !== accountId);
      const mine = allSess
        .filter((s) => s.accountId === accountId && s.updatedAt >= cutoffIso)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, MAX_RECENT_AI_SESSIONS);
      const keptIds = new Set(mine.map((s) => s.id));
      localStorage.setItem(LOCAL_AI_SESSIONS_FALLBACK_KEY, JSON.stringify([...others, ...mine]));

      const rawMsgs = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      if (rawMsgs) {
        const allMsgs: AiChatMessage[] = JSON.parse(rawMsgs);
        const prunedMsgs = allMsgs.filter((m) => {
          if (m.accountId !== accountId) return true;
          return Boolean(m.sessionId && keptIds.has(m.sessionId));
        });
        localStorage.setItem(LOCAL_AI_CHAT_FALLBACK_KEY, JSON.stringify(prunedMsgs));
      }
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();
    await database.execute(
      `DELETE FROM ai_chat_sessions WHERE account_id = ? AND updated_at < ?`,
      [accountId, cutoffIso]
    );
    const keepRows = await database.select<{ id: string }[]>(
      `SELECT id FROM ai_chat_sessions
       WHERE account_id = ?
       ORDER BY updated_at DESC
       LIMIT ?`,
      [accountId, MAX_RECENT_AI_SESSIONS]
    );
    const keptIds = keepRows.map((r) => r.id);
    if (keptIds.length === 0) {
      await database.execute(`DELETE FROM ai_chat_messages WHERE account_id = ?`, [accountId]);
      return;
    }
    const placeholders = keptIds.map(() => '?').join(', ');
    await database.execute(
      `DELETE FROM ai_chat_sessions
       WHERE account_id = ? AND id NOT IN (${placeholders})`,
      [accountId, ...keptIds]
    );
    await database.execute(
      `DELETE FROM ai_chat_messages
       WHERE account_id = ? AND (session_id = '' OR session_id NOT IN (${placeholders}))`,
      [accountId, ...keptIds]
    );
  } catch (err) {
    console.error('[DB] Failed to prune ai_chat_sessions:', err);
  }
}

/** Lấy danh sách tối đa 5 cuộc hội thoại gần nhất trong 7 ngày của tài khoản cá nhân */
export async function listAiChatSessions(accountId: string): Promise<AiChatSession[]> {
  if (!accountId) return [];
  await pruneAiChatSessions(accountId);

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      const list: AiChatSession[] = raw ? JSON.parse(raw) : [];
      return list
        .filter((s) => s.accountId === accountId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, MAX_RECENT_AI_SESSIONS);
    } catch {
      return [];
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<AiChatSessionRow[]>(
      `SELECT * FROM ai_chat_sessions
       WHERE account_id = ?
       ORDER BY updated_at DESC
       LIMIT ?`,
      [accountId, MAX_RECENT_AI_SESSIONS]
    );
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      title: r.title,
      summary: r.summary || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch (err) {
    console.error('[DB] Failed to list ai_chat_sessions:', err);
    return [];
  }
}

/** Tạo mới hoặc cập nhật thông tin & bản tóm tắt ngầm cho một phiên hội thoại */
export async function upsertAiChatSession(session: AiChatSession): Promise<void> {
  if (!session.accountId) return;

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      const list: AiChatSession[] = raw ? JSON.parse(raw) : [];
      const next = list.filter((s) => s.id !== session.id);
      next.unshift(session);
      localStorage.setItem(LOCAL_AI_SESSIONS_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    await pruneAiChatSessions(session.accountId);
    void pushAiChatSessionToSupabase(session);
    return;
  }

  try {
    const database = await getDb();
    await database.execute(
      `INSERT INTO ai_chat_sessions (id, account_id, title, summary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         account_id = excluded.account_id,
         title = excluded.title,
         summary = excluded.summary,
         updated_at = excluded.updated_at`,
      [
        session.id,
        session.accountId,
        session.title,
        session.summary,
        session.createdAt,
        session.updatedAt,
      ]
    );
    await pruneAiChatSessions(session.accountId);
    void pushAiChatSessionToSupabase(session);
  } catch (err) {
    console.error('[DB] Failed to upsert ai_chat_session:', err);
  }
}
