// ============================================================================
// db/daily_ai_cache_repo.ts — Đọc / ghi cache Nhật Vận AI theo tài khoản
// Tách khỏi ai_cache_repo.ts để natal_ai_readings.ts dùng mà không tạo import
// vòng (ai_cache_repo → natal_ai_readings → db.ts → ai_cache_repo).
// ============================================================================

import { getDb, isTauriRuntime } from './connection';

const LOCAL_AI_DAILY_CACHE_KEY = 'lnc4tl:ai_daily_cache_fallback_v3';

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
