// ============================================================================
// db/init.ts — Khởi tạo bảng SQLite, migration an toàn & seed dữ liệu gốc
// ============================================================================

import type Database from '@tauri-apps/plugin-sql';
import type { PersonId } from '../../core/types';
import { buildNatalMonthlyReading } from '../natal_ai_readings';
import { getDb } from './connection';
import { createLocalBackupBeforeMigration } from './backup_service';
import { seedDefaultFamilyAndAccounts } from './auth_repo';

const DROP_FINANCE_MIGRATION_ID = 'drop_finance_tables_v1';

/**
 * Migration chạy 1 lần: sao lưu file SQLite cục bộ rồi xoá 2 bảng tài chính cũ
 * (`transactions`, `gold_vault`) sau khi gỡ bỏ tính năng Chi Tiêu & Giá Vàng.
 * Idempotent nhờ cờ trong bảng `schema_migrations`; nếu sao lưu lỗi thì giữ nguyên bảng.
 */
async function migrateDropFinanceTablesOnce(database: Database): Promise<void> {
  await database.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      backup_file TEXT DEFAULT '',
      applied_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const applied = await database.select<{ id: string }[]>(
    'SELECT id FROM schema_migrations WHERE id = ? LIMIT 1',
    [DROP_FINANCE_MIGRATION_ID]
  );
  if (applied.length > 0) return;

  const legacyTables = await database.select<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('transactions', 'gold_vault')"
  );

  let backupFile = '';
  if (legacyTables.length > 0) {
    try {
      backupFile = await createLocalBackupBeforeMigration('drop_finance_v1', database);
      console.log(`[DB Migration] Đã sao lưu SQLite trước khi xoá bảng tài chính: ${backupFile}`);
    } catch (err) {
      // Không DROP nếu sao lưu thất bại để bảo toàn dữ liệu; sẽ tự thử lại lần khởi động sau
      console.error(
        '[DB Migration] Sao lưu SQLite thất bại — bỏ qua DROP bảng transactions/gold_vault:',
        err
      );
      return;
    }
  }

  // Xoá 2 bảng tài chính thừa (các index thuộc bảng được SQLite tự động gỡ theo)
  await database.execute('DROP TABLE IF EXISTS transactions');
  await database.execute('DROP TABLE IF EXISTS gold_vault');

  await database.execute(
    'INSERT OR IGNORE INTO schema_migrations (id, backup_file) VALUES (?, ?)',
    [DROP_FINANCE_MIGRATION_ID, backupFile]
  );
}

/**
 * Khởi tạo database: tạo kết nối, chạy migration 1 lần, tạo bảng, bổ sung cột cũ và seed dữ liệu ban đầu.
 */
export async function initDatabase(): Promise<void> {
  try {
    const database = await getDb();

    // Chạy trước khi seed/cập nhật bảng khác để bản sao lưu giữ đúng trạng thái DB cũ
    await migrateDropFinanceTablesOnce(database);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        solar_date TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'event',
        is_recurring INTEGER DEFAULT 0,
        person_id TEXT DEFAULT 'both',
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS journals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        solar_date TEXT NOT NULL,
        content TEXT NOT NULL,
        mood TEXT DEFAULT '',
        tags TEXT DEFAULT '',
        person_id TEXT DEFAULT 'both',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id TEXT NOT NULL,
        reading_type TEXT NOT NULL,
        period_key TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        UNIQUE(person_id, reading_type, period_key)
      );
    `);

    await database
      .execute("ALTER TABLE events ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});
    await database
      .execute("ALTER TABLE journals ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});

    await database.execute('CREATE INDEX IF NOT EXISTS idx_events_date ON events(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_events_fam_date ON events(family_id, solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_journals_fam_date ON journals(family_id, solar_date)');

    await database.execute(`
      CREATE TABLE IF NOT EXISTS families (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        invite_code TEXT UNIQUE NOT NULL,
        sync_url TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS family_members (
        id TEXT NOT NULL,
        family_id TEXT NOT NULL,
        slot_key TEXT NOT NULL DEFAULT 'T',
        name TEXT NOT NULL,
        gender TEXT NOT NULL DEFAULT '男',
        solar_birth_date TEXT NOT NULL,
        birth_time_index INTEGER NOT NULL DEFAULT 0,
        avatar TEXT NOT NULL DEFAULT '🐉',
        role TEXT NOT NULL DEFAULT 'member',
        created_at TEXT DEFAULT (datetime('now')),
        PRIMARY KEY (family_id, id)
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS auth_accounts (
        id TEXT PRIMARY KEY,
        username_norm TEXT UNIQUE NOT NULL,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        family_id TEXT NOT NULL,
        member_id TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS auth_session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        account_id TEXT NOT NULL,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        family_id TEXT NOT NULL,
        family_name TEXT NOT NULL,
        invite_code TEXT NOT NULL,
        member_id TEXT NOT NULL,
        mapped_person_id TEXT NOT NULL,
        remember_me INTEGER NOT NULL DEFAULT 1,
        logged_in_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        family_id TEXT NOT NULL DEFAULT 'family_default',
        member_id TEXT NOT NULL,
        session_id TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database
      .execute(`ALTER TABLE ai_chat_messages ADD COLUMN session_id TEXT NOT NULL DEFAULT ''`)
      .catch(() => {});

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_chat_sessions (
        id TEXT PRIMARY KEY,
        family_id TEXT NOT NULL DEFAULT 'family_default',
        member_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_daily_cache (
        family_id TEXT NOT NULL DEFAULT 'family_default',
        member_id TEXT NOT NULL,
        solar_date TEXT NOT NULL,
        content_json TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        PRIMARY KEY (family_id, member_id, solar_date)
      );
    `);

    await seedDefaultFamilyAndAccounts();

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    for (const p of ['T', 'L'] as PersonId[]) {
      const payload = buildNatalMonthlyReading(p, curYear, curMonth);
      await database.execute(
        `INSERT INTO ai_readings (person_id, reading_type, period_key, title, content, updated_at)
         VALUES (?, 'natal_monthly', ?, ?, ?, datetime('now'))
         ON CONFLICT(person_id, reading_type, period_key)
         DO UPDATE SET title = excluded.title, content = excluded.content, updated_at = datetime('now')`,
        [p, payload.periodKey, payload.title, JSON.stringify(payload)]
      );
    }

    console.log('[DB] Database initialized successfully.');
  } catch (error) {
    console.error('[DB] Failed to initialize database:', error);
    throw error;
  }
}
