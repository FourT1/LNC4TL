// ============================================================================
// db/ai_chat_messages_repo.ts — Tin nhắn hội thoại Đại Sư Tử Vi AI (`ai_chat_messages`)
// Fallback localStorage khi chạy trình duyệt; đồng bộ ngầm lên Supabase.
// ============================================================================

import type { AiChatMessage, AiChatSession } from '../../core/types';
import {
  LOCAL_AI_CHAT_FALLBACK_KEY,
  LOCAL_AI_SESSIONS_FALLBACK_KEY,
  deleteAiChatFromSupabase,
  pushAiChatMessageToSupabase,
  type AiChatMessageRow,
} from './ai_cache_internal';
import { getDb, isTauriRuntime } from './connection';

/** Lấy lịch sử luận giải & hỏi đáp với Chuyên Gia Tử Vi AI của tài khoản cá nhân */
export async function getAiChatMessages(
  accountId: string,
  sessionId?: string
): Promise<AiChatMessage[]> {
  if (!accountId) return [];

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = raw ? JSON.parse(raw) : [];
      return list.filter(
        (m) => m.accountId === accountId && (!sessionId || m.sessionId === sessionId)
      );
    } catch {
      return [];
    }
  }

  try {
    const database = await getDb();
    const rows = sessionId
      ? await database.select<AiChatMessageRow[]>(
          `SELECT * FROM ai_chat_messages
           WHERE account_id = ? AND session_id = ?
           ORDER BY id ASC
           LIMIT 100`,
          [accountId, sessionId]
        )
      : await database.select<AiChatMessageRow[]>(
          `SELECT * FROM ai_chat_messages
           WHERE account_id = ?
           ORDER BY id ASC
           LIMIT 100`,
          [accountId]
        );
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      sessionId: r.session_id || '',
      role: r.role === 'user' ? 'user' : 'assistant',
      content: r.content,
      createdAt: r.created_at,
    }));
  } catch (err) {
    console.error('[DB] Failed to load ai_chat_messages:', err);
    return [];
  }
}

/** Thêm một tin nhắn mới vào lịch sử Chuyên Gia Tử Vi AI (đồng bộ ngầm lên Supabase) */
export async function appendAiChatMessage(
  accountId: string,
  role: 'user' | 'assistant',
  content: string,
  sessionId = ''
): Promise<AiChatMessage> {
  const nowIso = new Date().toISOString();

  if (!isTauriRuntime()) {
    const item: AiChatMessage = {
      id: Date.now(),
      accountId,
      sessionId,
      role,
      content,
      createdAt: nowIso,
    };
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = raw ? JSON.parse(raw) : [];
      list.push(item);
      localStorage.setItem(LOCAL_AI_CHAT_FALLBACK_KEY, JSON.stringify(list.slice(-200)));
    } catch {
      // ignore
    }
    void pushAiChatMessageToSupabase({
      accountId,
      sessionId,
      role,
      content,
      createdAt: nowIso,
    });
    return item;
  }

  const database = await getDb();
  const res = await database.execute(
    `INSERT INTO ai_chat_messages (account_id, session_id, role, content, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [accountId, sessionId, role, content, nowIso]
  );

  void pushAiChatMessageToSupabase({
    accountId,
    sessionId,
    role,
    content,
    createdAt: nowIso,
  });

  return {
    id: Number(res.lastInsertId || Date.now()),
    accountId,
    sessionId,
    role,
    content,
    createdAt: nowIso,
  };
}

/** Xoá lịch sử trò chuyện Chuyên Gia Tử Vi AI (cả SQLite cục bộ và Supabase Cloud) */
export async function clearAiChatMessages(
  accountId: string,
  sessionId?: string
): Promise<void> {
  if (!accountId) return;

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = (raw ? JSON.parse(raw) : []).filter((m: AiChatMessage) => {
        if (m.accountId !== accountId) return true;
        if (sessionId) return m.sessionId !== sessionId;
        return false;
      });
      localStorage.setItem(LOCAL_AI_CHAT_FALLBACK_KEY, JSON.stringify(list));

      const rawSess = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      if (rawSess) {
        const sessList: AiChatSession[] = JSON.parse(rawSess);
        const nextSess = sessList.filter((s) => {
          if (s.accountId !== accountId) return true;
          if (sessionId) return s.id !== sessionId;
          return false;
        });
        localStorage.setItem(LOCAL_AI_SESSIONS_FALLBACK_KEY, JSON.stringify(nextSess));
      }
    } catch {
      // ignore
    }
    void deleteAiChatFromSupabase(accountId, sessionId);
    return;
  }

  try {
    const database = await getDb();
    if (sessionId) {
      await database.execute(
        'DELETE FROM ai_chat_messages WHERE account_id = ? AND session_id = ?',
        [accountId, sessionId]
      );
      await database.execute(
        'DELETE FROM ai_chat_sessions WHERE account_id = ? AND id = ?',
        [accountId, sessionId]
      );
    } else {
      await database.execute('DELETE FROM ai_chat_messages WHERE account_id = ?', [accountId]);
      await database.execute('DELETE FROM ai_chat_sessions WHERE account_id = ?', [accountId]);
    }
    void deleteAiChatFromSupabase(accountId, sessionId);
  } catch (err) {
    console.error('[DB] Failed to clear ai_chat_messages:', err);
  }
}
