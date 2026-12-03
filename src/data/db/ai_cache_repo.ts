// ============================================================================
// db/ai_cache_repo.ts — Lưu & đọc lịch sử Chuyên Gia Tử Vi AI + Cache AI
// ============================================================================

import type { AiChatMessage, AiChatSession, PersonId } from '../../core/types';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from '../natal_ai_readings';
import { getDb, isTauriRuntime } from './connection';

const LOCAL_AI_CHAT_FALLBACK_KEY = 'lnc4tl:ai_chat_messages_fallback_v1';
const LOCAL_AI_SESSIONS_FALLBACK_KEY = 'lnc4tl:ai_chat_sessions_fallback_v1';
const LOCAL_AI_DAILY_CACHE_KEY = 'lnc4tl:ai_daily_cache_fallback_v1';

const MAX_RECENT_AI_SESSIONS = 5;
const AI_SESSION_RETENTION_DAYS = 7;

interface AiChatMessageRow {
  id: number;
  family_id: string;
  member_id: string;
  session_id?: string;
  role: string;
  content: string;
  created_at: string;
}

interface AiChatSessionRow {
  id: string;
  family_id: string;
  member_id: string;
  title: string;
  summary: string;
  created_at: string;
  updated_at: string;
}

/**
 * Đọc bản luận giải lá số AI của T hoặc L theo tháng từ SQLite Database.
 * Nếu sang tháng mới chưa có trong DB thì tự động tổng hợp và lưu vào DB.
 */
export async function getNatalAiReadingFromDb(
  personId: PersonId,
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1
): Promise<NatalAiReadingPayload> {
  const periodKey = `${year}-${String(month).padStart(2, '0')}`;
  const fallback = () => buildNatalMonthlyReading(personId, year, month);

  if (!isTauriRuntime()) {
    return fallback();
  }

  try {
    const database = await getDb();
    const rows = await database.select<{ content: string }[]>(
      `SELECT content FROM ai_readings
       WHERE person_id = ? AND reading_type = 'natal_monthly' AND period_key = ?
       LIMIT 1`,
      [personId, periodKey]
    );
    if (rows.length > 0 && rows[0].content) {
      return JSON.parse(rows[0].content) as NatalAiReadingPayload;
    }

    const fresh = fallback();
    await database.execute(
      `INSERT INTO ai_readings (person_id, reading_type, period_key, title, content, updated_at)
       VALUES (?, 'natal_monthly', ?, ?, ?, datetime('now'))
       ON CONFLICT(person_id, reading_type, period_key)
       DO UPDATE SET title = excluded.title, content = excluded.content, updated_at = datetime('now')`,
      [personId, fresh.periodKey, fresh.title, JSON.stringify(fresh)]
    );
    return fresh;
  } catch (err) {
    console.error('[DB] Failed to read ai_readings, using fallback:', err);
    return fallback();
  }
}

/** Tự động dọn phiên chat Đại Sư Tử Vi AI: giữ tối đa 5 phiên gần nhất trong 7 ngày */
export async function pruneAiChatSessions(familyId: string, memberId: string): Promise<void> {
  const cutoffIso = new Date(Date.now() - AI_SESSION_RETENTION_DAYS * 86400_000).toISOString();

  if (!isTauriRuntime()) {
    try {
      const rawSess = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      const allSess: AiChatSession[] = rawSess ? JSON.parse(rawSess) : [];
      const others = allSess.filter((s) => !(s.familyId === familyId && s.memberId === memberId));
      const mine = allSess
        .filter((s) => s.familyId === familyId && s.memberId === memberId && s.updatedAt >= cutoffIso)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, MAX_RECENT_AI_SESSIONS);
      const keptIds = new Set(mine.map((s) => s.id));
      localStorage.setItem(LOCAL_AI_SESSIONS_FALLBACK_KEY, JSON.stringify([...others, ...mine]));

      const rawMsgs = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      if (rawMsgs) {
        const allMsgs: AiChatMessage[] = JSON.parse(rawMsgs);
        const prunedMsgs = allMsgs.filter((m) => {
          if (m.familyId !== familyId || m.memberId !== memberId) return true;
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
      `DELETE FROM ai_chat_sessions WHERE family_id = ? AND member_id = ? AND updated_at < ?`,
      [familyId, memberId, cutoffIso]
    );
    const keepRows = await database.select<{ id: string }[]>(
      `SELECT id FROM ai_chat_sessions
       WHERE family_id = ? AND member_id = ?
       ORDER BY updated_at DESC
       LIMIT ?`,
      [familyId, memberId, MAX_RECENT_AI_SESSIONS]
    );
    const keptIds = keepRows.map((r) => r.id);
    if (keptIds.length === 0) {
      await database.execute(
        `DELETE FROM ai_chat_messages WHERE family_id = ? AND member_id = ?`,
        [familyId, memberId]
      );
      return;
    }
    const placeholders = keptIds.map(() => '?').join(', ');
    await database.execute(
      `DELETE FROM ai_chat_sessions
       WHERE family_id = ? AND member_id = ? AND id NOT IN (${placeholders})`,
      [familyId, memberId, ...keptIds]
    );
    await database.execute(
      `DELETE FROM ai_chat_messages
       WHERE family_id = ? AND member_id = ? AND (session_id = '' OR session_id NOT IN (${placeholders}))`,
      [familyId, memberId, ...keptIds]
    );
  } catch (err) {
    console.error('[DB] Failed to prune ai_chat_sessions:', err);
  }
}

/** Lấy danh sách tối đa 5 cuộc hội thoại gần nhất trong 7 ngày của một thành viên */
export async function listAiChatSessions(
  familyId: string,
  memberId: string
): Promise<AiChatSession[]> {
  await pruneAiChatSessions(familyId, memberId);

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      const list: AiChatSession[] = raw ? JSON.parse(raw) : [];
      return list
        .filter((s) => s.familyId === familyId && s.memberId === memberId)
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
       WHERE family_id = ? AND member_id = ?
       ORDER BY updated_at DESC
       LIMIT ?`,
      [familyId, memberId, MAX_RECENT_AI_SESSIONS]
    );
    return rows.map((r) => ({
      id: r.id,
      familyId: r.family_id,
      memberId: r.member_id,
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
    await pruneAiChatSessions(session.familyId, session.memberId);
    return;
  }

  try {
    const database = await getDb();
    await database.execute(
      `INSERT INTO ai_chat_sessions (id, family_id, member_id, title, summary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         summary = excluded.summary,
         updated_at = excluded.updated_at`,
      [
        session.id,
        session.familyId,
        session.memberId,
        session.title,
        session.summary,
        session.createdAt,
        session.updatedAt,
      ]
    );
    await pruneAiChatSessions(session.familyId, session.memberId);
  } catch (err) {
    console.error('[DB] Failed to upsert ai_chat_session:', err);
  }
}

/** Lấy lịch sử luận giải & hỏi đáp với Chuyên Gia Tử Vi AI của một thành viên */
export async function getAiChatMessages(
  familyId: string,
  memberId: string,
  sessionId?: string
): Promise<AiChatMessage[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = raw ? JSON.parse(raw) : [];
      return list.filter(
        (m) =>
          m.familyId === familyId &&
          m.memberId === memberId &&
          (!sessionId || m.sessionId === sessionId)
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
           WHERE family_id = ? AND member_id = ? AND session_id = ?
           ORDER BY id ASC
           LIMIT 100`,
          [familyId, memberId, sessionId]
        )
      : await database.select<AiChatMessageRow[]>(
          `SELECT * FROM ai_chat_messages
           WHERE family_id = ? AND member_id = ?
           ORDER BY id ASC
           LIMIT 100`,
          [familyId, memberId]
        );
    return rows.map((r) => ({
      id: r.id,
      familyId: r.family_id,
      memberId: r.member_id,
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

/** Thêm một tin nhắn mới vào lịch sử Chuyên Gia Tử Vi AI */
export async function appendAiChatMessage(
  familyId: string,
  memberId: string,
  role: 'user' | 'assistant',
  content: string,
  sessionId = ''
): Promise<AiChatMessage> {
  const nowIso = new Date().toISOString();

  if (!isTauriRuntime()) {
    const item: AiChatMessage = {
      id: Date.now(),
      familyId,
      memberId,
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
    return item;
  }

  const database = await getDb();
  const res = await database.execute(
    `INSERT INTO ai_chat_messages (family_id, member_id, session_id, role, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [familyId, memberId, sessionId, role, content, nowIso]
  );

  return {
    id: Number(res.lastInsertId || Date.now()),
    familyId,
    memberId,
    sessionId,
    role,
    content,
    createdAt: nowIso,
  };
}

/** Xoá lịch sử trò chuyện Chuyên Gia Tử Vi AI (theo phiên hoặc toàn bộ thành viên) */
export async function clearAiChatMessages(
  familyId: string,
  memberId: string,
  sessionId?: string
): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = (raw ? JSON.parse(raw) : []).filter((m: AiChatMessage) => {
        if (m.familyId !== familyId || m.memberId !== memberId) return true;
        if (sessionId) return m.sessionId !== sessionId;
        return false;
      });
      localStorage.setItem(LOCAL_AI_CHAT_FALLBACK_KEY, JSON.stringify(list));

      const rawSess = localStorage.getItem(LOCAL_AI_SESSIONS_FALLBACK_KEY);
      if (rawSess) {
        const sessList: AiChatSession[] = JSON.parse(rawSess);
        const nextSess = sessList.filter((s) => {
          if (s.familyId !== familyId || s.memberId !== memberId) return true;
          if (sessionId) return s.id !== sessionId;
          return false;
        });
        localStorage.setItem(LOCAL_AI_SESSIONS_FALLBACK_KEY, JSON.stringify(nextSess));
      }
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();
    if (sessionId) {
      await database.execute(
        'DELETE FROM ai_chat_messages WHERE family_id = ? AND member_id = ? AND session_id = ?',
        [familyId, memberId, sessionId]
      );
      await database.execute(
        'DELETE FROM ai_chat_sessions WHERE family_id = ? AND member_id = ? AND id = ?',
        [familyId, memberId, sessionId]
      );
    } else {
      await database.execute(
        'DELETE FROM ai_chat_messages WHERE family_id = ? AND member_id = ?',
        [familyId, memberId]
      );
      await database.execute(
        'DELETE FROM ai_chat_sessions WHERE family_id = ? AND member_id = ?',
        [familyId, memberId]
      );
    }
  } catch (err) {
    console.error('[DB] Failed to clear ai_chat_messages:', err);
  }
}

/** Đọc bản cache Nhật Vận AI (theo ngày) từ SQLite */
export async function getDailyAiCache(
  familyId: string,
  memberId: string,
  solarDate: string
): Promise<string | null> {
  const key = `${familyId}:${memberId}:${solarDate}`;
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(`${LOCAL_AI_DAILY_CACHE_KEY}:${key}`);
      return raw || null;
    } catch {
      return null;
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<{ content_json: string }[]>(
      `SELECT content_json FROM ai_daily_cache
       WHERE family_id = ? AND member_id = ? AND solar_date = ?
       LIMIT 1`,
      [familyId, memberId, solarDate]
    );
    return rows.length > 0 ? rows[0].content_json : null;
  } catch {
    return null;
  }
}

/** Lưu bản cache Nhật Vận AI (theo ngày) vào SQLite */
export async function saveDailyAiCache(
  familyId: string,
  memberId: string,
  solarDate: string,
  contentJson: string
): Promise<void> {
  const key = `${familyId}:${memberId}:${solarDate}`;
  if (!isTauriRuntime()) {
    try {
      localStorage.setItem(`${LOCAL_AI_DAILY_CACHE_KEY}:${key}`, contentJson);
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();
    await database.execute(
      `INSERT INTO ai_daily_cache (family_id, member_id, solar_date, content_json, created_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(family_id, member_id, solar_date)
       DO UPDATE SET content_json = excluded.content_json, created_at = datetime('now')`,
      [familyId, memberId, solarDate, contentJson]
    );
  } catch (err) {
    console.warn('[DB] Failed to save daily AI cache:', err);
  }
}
