// ============================================================================
// db/init.ts — Khởi tạo SQLite Cá nhân 1–1 & Migration reset trắng dữ liệu cũ
// ============================================================================

import type Database from '@tauri-apps/plugin-sql';
import { SUPABASE_CFG_KEY } from '../../core/auth';
import { setActiveProfile } from '../profile_store';
import { cleanupLegacyBackupFiles } from './backup_service';
import { getDb, isTauriRuntime, setCachedAuthSession } from './connection';

const RESET_SINGLE_USER_MIGRATION_ID = 'reset_single_user_v1';
const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';
const BROWSER_RESET_FLAG_KEY = 'lnc4tl:reset_single_user_v1';

/** Các khóa localStorage cấu hình máy dev được phép giữ lại khi reset trắng dữ liệu */
const PRESERVED_LOCAL_STORAGE_KEYS = new Set<string>([
  AI_GATEWAY_CFG_KEY,
  SUPABASE_CFG_KEY,
]);

/**
 * Dọn sạch mọi key `localStorage` và `sessionStorage` bắt đầu bằng `lnc4tl:`,
 * ngoại trừ đúng 2 key cấu hình máy dev (AI Gateway & Supabase).
 */
function purgeLegacyWebStorage(keepBrowserFlag = false): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('lnc4tl:')) continue;
        if (PRESERVED_LOCAL_STORAGE_KEYS.has(key)) continue;
        if (keepBrowserFlag && key === BROWSER_RESET_FLAG_KEY) continue;
        keysToRemove.push(key);
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const sessionKeys: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith('lnc4tl:')) {
          sessionKeys.push(key);
        }
      }
      for (const key of sessionKeys) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // ignore
  }

  setCachedAuthSession(null);
  setActiveProfile(null);
}

/**
 * Migration chạy 1 lần duy nhất (`reset_single_user_v1`):
 * Xoá toàn bộ các bảng gia đình/cặp đôi/tài chính/phiên cũ, dọn backup cũ và dọn sạch localStorage cũ.
 */
async function migrateResetSingleUserOnce(database: Database): Promise<void> {
  await database.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      backup_file TEXT DEFAULT '',
      applied_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const applied = await database.select<{ id: string }[]>(
    'SELECT id FROM schema_migrations WHERE id = ? LIMIT 1',
    [RESET_SINGLE_USER_MIGRATION_ID]
  );
  if (applied.length > 0) return;

  const tablesToDrop = [
    'families',
    'family_members',
    'auth_accounts',
    'accounts',
    'auth_session',
    'transactions',
    'gold_vault',
    'events',
    'journals',
    'ai_readings',
    'ai_chat_messages',
    'ai_chat_sessions',
    'ai_daily_cache',
  ];

  for (const table of tablesToDrop) {
    await database.execute(`DROP TABLE IF EXISTS ${table}`);
  }

  await cleanupLegacyBackupFiles();
  purgeLegacyWebStorage(false);

  await database.execute(
    'INSERT OR IGNORE INTO schema_migrations (id, backup_file) VALUES (?, ?)',
    [RESET_SINGLE_USER_MIGRATION_ID, '']
  );
}

/**
 * Khởi tạo database cá nhân 1–1: chạy migration reset 1 lần và tạo schema sạch theo `account_id`.
 * KHÔNG seed bất kỳ tài khoản hay hồ sơ mặc định nào.
 */
export async function initDatabase(): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      if (typeof localStorage !== 'undefined' && !localStorage.getItem(BROWSER_RESET_FLAG_KEY)) {
        purgeLegacyWebStorage(false);
        localStorage.setItem(BROWSER_RESET_FLAG_KEY, '1');
      }
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();

    await migrateResetSingleUserOnce(database);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        username_norm TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        gender TEXT NOT NULL DEFAULT '男',
        solar_birth_date TEXT NOT NULL DEFAULT '',
        birth_time_index INTEGER NOT NULL DEFAULT -1,
        avatar TEXT NOT NULL DEFAULT '🐉',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS auth_session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        account_id TEXT NOT NULL,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        remember_me INTEGER NOT NULL DEFAULT 1,
        logged_in_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        solar_date TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'event',
        is_recurring INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS journals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        solar_date TEXT NOT NULL,
        content TEXT NOT NULL,
        mood TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        reading_type TEXT NOT NULL,
        period_key TEXT NOT NULL,
        profile_hash TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now')),
        UNIQUE(account_id, reading_type, period_key)
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_chat_sessions (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        session_id TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS ai_daily_cache (
        account_id TEXT NOT NULL,
        cache_key TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (account_id, cache_key)
      );
    `);

    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_events_account_date ON events(account_id, solar_date)'
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_journals_account_date ON journals(account_id, solar_date)'
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_account_updated ON ai_chat_sessions(account_id, updated_at DESC)'
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_account_session ON ai_chat_messages(account_id, session_id, id ASC)'
    );

    console.log('[DB] Personal 1-1 database initialized successfully.');
  } catch (error) {
    console.error('[DB] Failed to initialize database:', error);
    throw error;
  }
}
