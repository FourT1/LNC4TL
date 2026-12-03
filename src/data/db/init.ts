// ============================================================================
// db/init.ts — Khởi tạo bảng SQLite, migration an toàn & seed dữ liệu gốc
// ============================================================================

import type { PersonId } from '../../core/types';
import { buildNatalMonthlyReading } from '../natal_ai_readings';
import { getDb } from './connection';
import { seedDefaultFamilyAndAccounts } from './auth_repo';

/**
 * Khởi tạo database: tạo kết nối, tạo bảng, bổ sung cột cũ và seed dữ liệu ban đầu.
 */
export async function initDatabase(): Promise<void> {
  try {
    const database = await getDb();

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

    await database.execute(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        solar_date TEXT NOT NULL,
        person_id TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'expense',
        category_id TEXT NOT NULL,
        amount INTEGER NOT NULL DEFAULT 0,
        gold_chi REAL NOT NULL DEFAULT 0,
        note TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database
      .execute("ALTER TABLE transactions ADD COLUMN type TEXT DEFAULT 'expense'")
      .catch(() => {});
    await database
      .execute("ALTER TABLE events ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});
    await database
      .execute("ALTER TABLE journals ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});
    await database
      .execute("ALTER TABLE transactions ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});
    await database
      .execute("ALTER TABLE gold_vault ADD COLUMN family_id TEXT NOT NULL DEFAULT 'family_default'")
      .catch(() => {});

    await database.execute(`
      CREATE TABLE IF NOT EXISTS gold_vault (
        id TEXT PRIMARY KEY,
        family_id TEXT NOT NULL DEFAULT 'family_default',
        solar_date TEXT NOT NULL,
        action TEXT NOT NULL DEFAULT 'buy',
        gold_chi REAL NOT NULL DEFAULT 0,
        brand TEXT DEFAULT '',
        note TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute('CREATE INDEX IF NOT EXISTS idx_events_date ON events(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_events_fam_date ON events(family_id, solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_journals_fam_date ON journals(family_id, solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_tx_fam_date ON transactions(family_id, solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_gv_date ON gold_vault(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_gv_fam_date ON gold_vault(family_id, solar_date)');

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

    await database
      .execute(`
        INSERT OR IGNORE INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
        SELECT 'gv_' || id, family_id, solar_date, 'buy', gold_chi, 'Vàng Nhẫn 9999', note, created_at
        FROM transactions
        WHERE gold_chi > 0
      `)
      .catch(() => {});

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
