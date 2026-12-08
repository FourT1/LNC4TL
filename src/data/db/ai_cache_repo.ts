// ============================================================================
// db/ai_cache_repo.ts — Lưu & đọc lịch sử Chuyên Gia Tử Vi AI + Đồng bộ Supabase
// ============================================================================

import { callSupabaseRest } from '../../core/auth';
import type { AiChatMessage, AiChatSession, PersonProfile } from '../../core/types';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from '../natal_ai_readings';
import { getActiveProfile, getProfileFingerprint } from '../profile_store';
import { getCurrentAccountId, getDb, isTauriRuntime } from './connection';

const LOCAL_AI_CHAT_FALLBACK_KEY = 'lnc4tl:ai_chat_messages_fallback_v3';
const LOCAL_AI_SESSIONS_FALLBACK_KEY = 'lnc4tl:ai_chat_sessions_fallback_v3';
const LOCAL_AI_DAILY_CACHE_KEY = 'lnc4tl:ai_daily_cache_fallback_v3';

const MAX_RECENT_AI_SESSIONS = 5;
const AI_SESSION_RETENTION_DAYS = 7;

interface AiChatMessageRow {
  id: number;
  account_id: string;
  session_id?: string;
  role: string;
  content: string;
  created_at: string;
}

interface AiChatSessionRow {
  id: string;
  account_id: string;
  title: string;
  summary: string;
  created_at: string;
  updated_at: string;
}

interface RemoteAiReadingRow {
  reading_type: string;
  period_key: string;
  profile_hash?: string;
  title?: string;
  content: string;
  updated_at?: string;
}

interface RemoteAiChatSessionRow {
  id: string;
  title: string;
  summary?: string;
  created_at: string;
  updated_at: string;
}

interface RemoteAiChatMessageRow {
  id: number;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Supabase Cloud Sync Helpers (`ai_readings`, `ai_chat_sessions`, `ai_chat_messages`)
// ---------------------------------------------------------------------------

async function pushAiReadingToSupabase(
  userId: string,
  payload: {
    readingType: string;
    periodKey: string;
    profileHash: string;
    title: string;
    content: string;
  }
): Promise<void> {
  if (!userId) return;
  await callSupabaseRest('ai_readings?on_conflict=user_id,reading_type,period_key', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      reading_type: payload.readingType,
      period_key: payload.periodKey,
      profile_hash: payload.profileHash,
      title: payload.title,
      content: payload.content,
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

async function pushAiChatSessionToSupabase(session: AiChatSession): Promise<void> {
  if (!session.accountId || !session.id) return;
  await callSupabaseRest('ai_chat_sessions?on_conflict=user_id,id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      id: session.id,
      user_id: session.accountId,
      title: session.title,
      summary: session.summary || '',
      created_at: session.createdAt,
      updated_at: session.updatedAt,
    },
  }).catch(() => {});
}

async function pushAiChatMessageToSupabase(msg: {
  accountId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}): Promise<void> {
  if (!msg.accountId) return;
  await callSupabaseRest('ai_chat_messages', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      user_id: msg.accountId,
      session_id: msg.sessionId || '',
      role: msg.role,
      content: msg.content,
      created_at: msg.createdAt,
    },
  }).catch(() => {});
}

async function deleteAiChatFromSupabase(userId: string, sessionId?: string): Promise<void> {
  if (!userId) return;
  const uid = encodeURIComponent(userId);
  if (sessionId) {
    const sid = encodeURIComponent(sessionId);
    await Promise.all([
      callSupabaseRest(`ai_chat_messages?user_id=eq.${uid}&session_id=eq.${sid}`, {
        method: 'DELETE',
      }).catch(() => {}),
      callSupabaseRest(`ai_chat_sessions?user_id=eq.${uid}&id=eq.${sid}`, {
        method: 'DELETE',
      }).catch(() => {}),
    ]);
    return;
  }
  await Promise.all([
    callSupabaseRest(`ai_chat_messages?user_id=eq.${uid}`, {
      method: 'DELETE',
    }).catch(() => {}),
    callSupabaseRest(`ai_chat_sessions?user_id=eq.${uid}`, {
      method: 'DELETE',
    }).catch(() => {}),
  ]);
}

/**
 * Đồng bộ `ai_readings`, `ai_chat_sessions` và `ai_chat_messages` từ Supabase về SQLite khi đăng nhập.
 */
export async function syncAiDataWithSupabase(userId?: string): Promise<void> {
  const accId = userId || getActiveProfile()?.id || getCurrentAccountId();
  if (!accId || !isTauriRuntime()) return;

  try {
    const database = await getDb();
    const uid = encodeURIComponent(accId);
    const cutoffIso = new Date(Date.now() - AI_SESSION_RETENTION_DAYS * 86400_000).toISOString();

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

/**
 * Đọc bản luận giải lá số AI theo tháng của hồ sơ cá nhân từ SQLite (kèm đồng bộ Supabase).
 * Lưu kèm `profile_hash = getProfileFingerprint(profile)` để tự động làm mới ngay khi sửa ngày/giờ sinh.
 */
export async function getNatalAiReadingFromDb(
  profile: PersonProfile,
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1
): Promise<NatalAiReadingPayload> {
  const accountId = profile.id;
  const periodKey = `${year}-${String(month).padStart(2, '0')}`;
  const profileHash = getProfileFingerprint(profile);
  const fallback = () => buildNatalMonthlyReading(profile, year, month);

  if (!isTauriRuntime() || !accountId) {
    return fallback();
  }

  try {
    const database = await getDb();
    const rows = await database.select<{ content: string; profile_hash: string }[]>(
      `SELECT content, profile_hash FROM ai_readings
       WHERE account_id = ? AND reading_type = 'natal_monthly' AND period_key = ?
       LIMIT 1`,
      [accountId, periodKey]
    );
    if (rows.length > 0 && rows[0].content && rows[0].profile_hash === profileHash) {
      return JSON.parse(rows[0].content) as NatalAiReadingPayload;
    }

    const fresh = fallback();
    const contentJson = JSON.stringify(fresh);
    const finalPeriod = fresh.periodKey || periodKey;
    const finalTitle = fresh.title || '';

    await database.execute(
      `INSERT INTO ai_readings
       (account_id, reading_type, period_key, profile_hash, title, content, updated_at)
       VALUES (?, 'natal_monthly', ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(account_id, reading_type, period_key)
       DO UPDATE SET
         profile_hash = excluded.profile_hash,
         title = excluded.title,
         content = excluded.content,
         updated_at = datetime('now')`,
      [accountId, finalPeriod, profileHash, finalTitle, contentJson]
    );

    void pushAiReadingToSupabase(accountId, {
      readingType: 'natal_monthly',
      periodKey: finalPeriod,
      profileHash,
      title: finalTitle,
      content: contentJson,
    });

    return fresh;
  } catch (err) {
    console.error('[DB] Failed to read ai_readings, using fallback:', err);
    return fallback();
  }
}

/** Tự động dọn phiên chat Đại Sư Tử Vi AI: giữ tối đa 5 phiên gần nhất trong 7 ngày của tài khoản */
export async function pruneAiChatSessions(accountId: string): Promise<void> {
  if (!accountId) return;
  const cutoffIso = new Date(Date.now() - AI_SESSION_RETENTION_DAYS * 86400_000).toISOString();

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

/** Đọc bản cache Nhật Vận AI (theo `accountId` và `cacheKey`) từ SQLite */
export async function getDailyAiCache(
  accountId: string,
  cacheKey: string
): Promise<string | null> {
  if (!accountId || !cacheKey) return null;

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(`${LOCAL_AI_DAILY_CACHE_KEY}:${accountId}:${cacheKey}`);
      return raw || null;
    } catch {
      return null;
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<{ payload_json: string }[]>(
      `SELECT payload_json FROM ai_daily_cache
       WHERE account_id = ? AND cache_key = ?
       LIMIT 1`,
      [accountId, cacheKey]
    );
    return rows.length > 0 ? rows[0].payload_json : null;
  } catch {
    return null;
  }
}

/** Lưu bản cache Nhật Vận AI (theo `accountId` và `cacheKey`) vào SQLite */
export async function saveDailyAiCache(
  accountId: string,
  cacheKey: string,
  payloadJson: string
): Promise<void> {
  if (!accountId || !cacheKey) return;

  if (!isTauriRuntime()) {
    try {
      localStorage.setItem(`${LOCAL_AI_DAILY_CACHE_KEY}:${accountId}:${cacheKey}`, payloadJson);
    } catch {
      // ignore
    }
    return;
  }

  const nowIso = new Date().toISOString();
  try {
    const database = await getDb();
    await database.execute(
      `INSERT INTO ai_daily_cache (account_id, cache_key, payload_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(account_id, cache_key)
       DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
      [accountId, cacheKey, payloadJson, nowIso]
    );
  } catch (err) {
    console.warn('[DB] Failed to save daily AI cache:', err);
  }
}
