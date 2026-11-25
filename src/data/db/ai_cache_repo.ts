// ============================================================================
// db/ai_cache_repo.ts — Lưu & đọc lịch sử Chuyên Gia Tử Vi AI + Cache AI
// ============================================================================

import type { AiChatMessage, PersonId } from '../../core/types';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from '../natal_ai_readings';
import { getDb, isTauriRuntime } from './connection';

const LOCAL_AI_CHAT_FALLBACK_KEY = 'lnc4tl:ai_chat_messages_fallback_v1';
const LOCAL_AI_DAILY_CACHE_KEY = 'lnc4tl:ai_daily_cache_fallback_v1';

interface AiChatMessageRow {
  id: number;
  family_id: string;
  member_id: string;
  role: string;
  content: string;
  created_at: string;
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

/** Lấy lịch sử luận giải & hỏi đáp với Chuyên Gia Tử Vi AI của một thành viên */
export async function getAiChatMessages(
  familyId: string,
  memberId: string
): Promise<AiChatMessage[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = raw ? JSON.parse(raw) : [];
      return list.filter((m) => m.familyId === familyId && m.memberId === memberId);
    } catch {
      return [];
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<AiChatMessageRow[]>(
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
  content: string
): Promise<AiChatMessage> {
  const nowIso = new Date().toISOString();

  if (!isTauriRuntime()) {
    const item: AiChatMessage = {
      id: Date.now(),
      familyId,
      memberId,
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
    `INSERT INTO ai_chat_messages (family_id, member_id, role, content, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [familyId, memberId, role, content, nowIso]
  );

  return {
    id: Number(res.lastInsertId || Date.now()),
    familyId,
    memberId,
    role,
    content,
    createdAt: nowIso,
  };
}

/** Xoá toàn bộ lịch sử trò chuyện Chuyên Gia Tử Vi AI của một thành viên để bấm độn lại từ đầu */
export async function clearAiChatMessages(familyId: string, memberId: string): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_AI_CHAT_FALLBACK_KEY);
      const list: AiChatMessage[] = (raw ? JSON.parse(raw) : []).filter(
        (m: AiChatMessage) => !(m.familyId === familyId && m.memberId === memberId)
      );
      localStorage.setItem(LOCAL_AI_CHAT_FALLBACK_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();
    await database.execute(
      'DELETE FROM ai_chat_messages WHERE family_id = ? AND member_id = ?',
      [familyId, memberId]
    );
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
