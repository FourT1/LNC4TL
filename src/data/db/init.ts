// ============================================================================
// db/init.ts — Khởi tạo SQLite Cá nhân 1–1 & Migration Supabase Email Auth v2
// ============================================================================

import type Database from '@tauri-apps/plugin-sql';
import { SUPABASE_CFG_KEY, setSupabaseTokenBundle } from '../../core/auth';
import { setActiveProfile } from '../profile_store';
import { cleanupLegacyBackupFiles } from './backup_cleanup';
import { getDb, isTauriRuntime, setCachedAuthSession } from './connection';

const RESET_SINGLE_USER_MIGRATION_ID = 'reset_single_user_v1';
const SUPABASE_AUTH_V2_MIGRATION_ID = 'supabase_auth_v2';
const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';
const BROWSER_RESET_FLAG_KEY = 'lnc4tl:reset_single_user_v1';
const BROWSER_SUPA_AUTH_V2_FLAG_KEY = 'lnc4tl:supabase_auth_v2';

/** Các khóa localStorage cấu hình máy dev & giao diện được phép giữ lại khi reset trắng dữ liệu */
const PRESERVED_LOCAL_STORAGE_KEYS = new Set<string>([
  AI_GATEWAY_CFG_KEY,
  SUPABASE_CFG_KEY,
  'lnc4tl:theme_config_v1',
  'lnc4tl:theme_palette_cache_v1',
]);

/** Xoá các khoá localStorage/sessionStorage xác thực kiểu username cũ (trước Giai đoạn 3) */
function purgeLegacyUsernameAuthWebStorage(): void {
  const legacyKeys = [
    'lnc4tl:accounts_fallback_v1',
    'lnc4tl:accounts_fallback_v2',
    'lnc4tl:auth_accounts_fallback_v1',
    'lnc4tl:remembered_accounts_v1',
    'lnc4tl:remembered_accounts_v2',
    'lnc4tl:auth_session_v1',
    'lnc4tl:auth_session_v2',
    'lnc4tl:auth_session_temp_v1',
    'lnc4tl:auth_session_temp_v2',
  ];

  try {
    if (typeof localStorage !== 'undefined') {
      for (const k of legacyKeys) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      for (const k of legacyKeys) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }

  setSupabaseTokenBundle(null);
  setCachedAuthSession(null);
  setActiveProfile(null);
}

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
        if (
          keepBrowserFlag &&
          (key === BROWSER_RESET_FLAG_KEY || key === BROWSER_SUPA_AUTH_V2_FLAG_KEY)
        ) {
          continue;
        }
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

  setSupabaseTokenBundle(null);
  setCachedAuthSession(null);
  setActiveProfile(null);
}

/**
 * Migration Giai đoạn 2 (`reset_single_user_v1`): xoá các bảng gia đình/cặp đôi cũ.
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
 * Migration Giai đoạn 3 (`supabase_auth_v2`):
 * Xoá bảng `accounts` (lưu `password_hash` kiểu username cũ) và `auth_session` cũ,
 * dọn dữ liệu cục bộ gắn với `acc_*` không phải UUID Supabase, và xoá storage auth username cũ.
 */
async function migrateSupabaseAuthV2Once(database: Database): Promise<void> {
  const applied = await database.select<{ id: string }[]>(
    'SELECT id FROM schema_migrations WHERE id = ? LIMIT 1',
    [SUPABASE_AUTH_V2_MIGRATION_ID]
  );
  if (applied.length > 0) return;

  await database.execute('DROP TABLE IF EXISTS accounts');
  await database.execute('DROP TABLE IF EXISTS auth_accounts');
  await database.execute('DROP TABLE IF EXISTS auth_session');

  // Dọn dữ liệu mồ côi gắn với tài khoản cục bộ kiểu `acc_*` trước khi chuyển sang Supabase UUID
  for (const tbl of [
    'events',
    'journals',
    'ai_readings',
    'ai_chat_sessions',
    'ai_chat_messages',
    'ai_daily_cache',
  ]) {
    await database
      .execute(`DELETE FROM ${tbl} WHERE account_id LIKE 'acc_%'`)
      .catch(() => {});
  }

  purgeLegacyUsernameAuthWebStorage();

  await database.execute(
    'INSERT OR IGNORE INTO schema_migrations (id, backup_file) VALUES (?, ?)',
    [SUPABASE_AUTH_V2_MIGRATION_ID, '']
  );
}

/**
 * Khởi tạo database cá nhân 1–1 theo kiến trúc Supabase Email Auth + Offline Cache (`user_id` uuid).
 */
export async function initDatabase(): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      if (typeof localStorage !== 'undefined') {
        if (!localStorage.getItem(BROWSER_RESET_FLAG_KEY)) {
          purgeLegacyWebStorage(false);
          localStorage.setItem(BROWSER_RESET_FLAG_KEY, '1');
        }
        if (!localStorage.getItem(BROWSER_SUPA_AUTH_V2_FLAG_KEY)) {
          purgeLegacyUsernameAuthWebStorage();
          localStorage.setItem(BROWSER_SUPA_AUTH_V2_FLAG_KEY, '1');
        }
      }
    } catch {
      // ignore
    }
    return;
  }

  try {
    const database = await getDb();

    await migrateResetSingleUserOnce(database);
    await migrateSupabaseAuthV2Once(database);

    // Bộ đệm hồ sơ cá nhân & role từ `public.profiles` (TUYỆT ĐỐI không lưu password_hash)
    await database.execute(`
      CREATE TABLE IF NOT EXISTS profiles_cache (
        user_id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        gender TEXT NOT NULL DEFAULT '男',
        solar_birth_date TEXT NOT NULL DEFAULT '',
        birth_time_index INTEGER NOT NULL DEFAULT -1,
        avatar TEXT NOT NULL DEFAULT '🐉',
        role TEXT NOT NULL DEFAULT 'user',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    // Phiên đăng nhập Supabase hiện tại trên thiết bị
    await database.execute(`
      CREATE TABLE IF NOT EXISTS auth_session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        display_name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        access_token TEXT NOT NULL DEFAULT '',
        refresh_token TEXT NOT NULL DEFAULT '',
        expires_at INTEGER NOT NULL DEFAULT 0,
        remember_me INTEGER NOT NULL DEFAULT 1,
        logged_in_at TEXT NOT NULL
      );
    `);

    await database.execute(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        client_id TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        solar_date TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'event',
        is_recurring INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database
      .execute("ALTER TABLE events ADD COLUMN client_id TEXT NOT NULL DEFAULT ''")
      .catch(() => {});
    await database
      .execute("ALTER TABLE events ADD COLUMN updated_at TEXT DEFAULT (datetime('now'))")
      .catch(() => {});
    await database
      .execute("UPDATE events SET client_id = 'local_ev_' || id WHERE client_id = ''")
      .catch(() => {});

    await database.execute(`
      CREATE TABLE IF NOT EXISTS journals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL,
        client_id TEXT NOT NULL DEFAULT '',
        solar_date TEXT NOT NULL,
        content TEXT NOT NULL,
        mood TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database
      .execute("ALTER TABLE journals ADD COLUMN client_id TEXT NOT NULL DEFAULT ''")
      .catch(() => {});
    await database
      .execute("UPDATE journals SET client_id = 'local_jn_' || id WHERE client_id = ''")
      .catch(() => {});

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
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_events_account_client ON events(account_id, client_id) WHERE client_id != ''"
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_journals_account_date ON journals(account_id, solar_date)'
    );
    await database.execute(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_journals_account_client ON journals(account_id, client_id) WHERE client_id != ''"
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_account_updated ON ai_chat_sessions(account_id, updated_at DESC)'
    );
    await database.execute(
      'CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_account_session ON ai_chat_messages(account_id, session_id, id ASC)'
    );

    console.log('[DB] Supabase-backed personal database initialized successfully.');
  } catch (error) {
    console.error('[DB] Failed to initialize database:', error);
    throw error;
  }
}
