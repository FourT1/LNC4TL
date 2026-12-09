// ============================================================================
// db/natal_ai_reading_repo.ts — Cache luận giải lá số AI theo tháng (`ai_readings` natal_monthly)
// ============================================================================

import { monthKey } from '../../core/shared/date_format';
import type { PersonProfile } from '../../core/types';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from '../natal_ai_readings';
import { getProfileFingerprint } from '../profile_store';
import { pushAiReadingToSupabase } from './ai_cache_internal';
import { getDb, isTauriRuntime } from './connection';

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
  // Khoá kỳ 'yyyy-mm'
  const periodKey = monthKey(year, month);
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
