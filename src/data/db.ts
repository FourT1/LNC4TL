// ============================================================================
// db.ts — SQLite database initialization and CRUD operations
// Uses @tauri-apps/plugin-sql for Tauri v2
// ============================================================================

import Database from '@tauri-apps/plugin-sql';
import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, exists, remove, rename } from '@tauri-apps/plugin-fs';
import type {
  CalendarEvent,
  JournalEntry,
  PersonId,
  TransactionRecord,
  CloudSyncConfig,
  GoldLogEntry,
  FamilySpace,
  FamilyMember,
  FamilyMemberRole,
  AuthAccount,
  AuthSession,
  RememberedAccount,
  AiChatMessage,
} from '../core/types';
import {
  mergeTransactionLists,
  mergeGoldLogEntries,
  resolveTransactionType,
} from '../core/expense_engine';
import { isPlaceholderPartnerMember } from '../core/synastry_engine';
import { getMorningCycleKey } from './morning_news';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from './natal_ai_readings';
import {
  MAX_FAMILY_MEMBERS,
  DEFAULT_FAMILY_ID,
  DEFAULT_FAMILY_NAME,
  DEFAULT_FAMILY_INVITE_CODE,
  SEEDED_ACCOUNTS,
  normalizeUsername,
  hashPassword,
  verifyPassword,
  generateInviteCode,
  validateUsername,
  validateSolarBirthDate,
  normalizeSolarBirthDate,
  resolveMemberPersonSlot,
  syncAuthBundleToSupabase,
  fetchAccountFromSupabase,
  fetchFamilyByInviteCodeFromSupabase,
} from '../core/auth';
import {
  DEFAULT_PROFILES,
  getDefaultFamilyMembers,
  setActiveFamilyMembers,
} from './profile_store';

// ---------------------------------------------------------------------------
// Singleton DB instance & Native helpers
// ---------------------------------------------------------------------------

let dbPromise: Promise<Database> | null = null;

/** Có đang chạy trong Tauri (có IPC) hay trình duyệt thuần */
export const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/**
 * Mở URL trên trình duyệt web mặc định của hệ điều hành (Chrome, Edge, Firefox...).
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (isTauriRuntime()) {
    try {
      await invoke('open_external_url', { url });
      return;
    } catch (err) {
      console.error('[OpenUrl] invoke error:', err);
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

async function getDb(): Promise<Database> {
  if (!isTauriRuntime()) {
    throw new Error('Không có Tauri IPC (đang chạy trên trình duyệt) — SQLite bị vô hiệu.');
  }
  if (!dbPromise) {
    // Cache promise để tránh load song song nhiều kết nối; reset nếu lỗi để thử lại
    dbPromise = Database.load('sqlite:lnc4tl.db').catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// Database row types (snake_case from SQLite)
// ---------------------------------------------------------------------------

interface EventRow {
  id: number;
  title: string;
  description: string;
  solar_date: string;
  type: string;
  is_recurring: number;
  person_id: string;
  created_at: string;
}

interface JournalRow {
  id: number;
  solar_date: string;
  content: string;
  mood: string;
  tags: string;
  person_id: string;
  created_at: string;
  updated_at: string;
}

interface TransactionRow {
  id: string;
  solar_date: string;
  person_id: string;
  type?: string;
  category_id: string;
  amount: number;
  gold_chi: number;
  note: string;
  created_at: string;
  updated_at: string;
}

interface GoldVaultRow {
  id: string;
  solar_date: string;
  action: string;
  gold_chi: number;
  brand: string;
  note: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Row → TypeScript mappers
// ---------------------------------------------------------------------------

function mapRowToGoldLog(row: GoldVaultRow): GoldLogEntry {
  return {
    id: row.id,
    solarDate: row.solar_date,
    action: row.action === 'sell' ? 'sell' : 'buy',
    goldChi: Number(row.gold_chi || 0),
    brand: row.brand || 'Vàng Nhẫn 9999',
    note: row.note || '',
    createdAt: row.created_at,
  };
}

function mapRowToTransaction(row: TransactionRow): TransactionRecord {
  const base: TransactionRecord = {
    id: row.id,
    solarDate: row.solar_date,
    personId: (row.person_id === 'L' ? 'L' : 'T') as PersonId,
    type: row.type === 'income' ? 'income' : 'expense',
    categoryId: row.category_id,
    amount: Number(row.amount || 0),
    goldChi: Number(row.gold_chi || 0),
    note: row.note || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  base.type = resolveTransactionType(base);
  return base;
}

function mapRowToEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    solarDate: row.solar_date,
    type: row.type as CalendarEvent['type'],
    isRecurring: row.is_recurring === 1,
    personId: row.person_id as CalendarEvent['personId'],
    createdAt: row.created_at,
  };
}

function mapRowToJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    solarDate: row.solar_date,
    content: row.content,
    mood: row.mood,
    tags: row.tags,
    personId: row.person_id as JournalEntry['personId'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

/**
 * Khởi tạo database: tạo kết nối và tạo bảng nếu chưa tồn tại.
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

    // Bổ sung cột type & family_id cho dữ liệu cũ nếu chưa có (cách ly tuyệt đối giữa các gia đình)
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

    // Tạo bảng gold_vault quản lý Kho Vàng Dự Trữ Chung (cách ly theo family_id)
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

    // -------------------------------------------------------------------------
    // Bảng Quản lý Gia đình (Tối đa 5 thành viên) & Đăng nhập (Thay MAC address)
    // -------------------------------------------------------------------------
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
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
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

    // Đồng bộ tự động các giao dịch mua vàng (gold_chi > 0) đã có trong transactions sang gold_vault (giữ đúng family_id)
    await database
      .execute(`
        INSERT OR IGNORE INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
        SELECT 'gv_' || id, family_id, solar_date, 'buy', gold_chi, 'Vàng Nhẫn 9999', note, created_at
        FROM transactions
        WHERE gold_chi > 0
      `)
      .catch(() => {});

    // Tự động nạp (seed) bản luận giải lá số AI của T và L cho tháng hiện tại vào SQLite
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

    // Không tự động đồng bộ Cloud trước khi khôi phục phiên đăng nhập (App.tsx sẽ gọi sau khi xác thực)
    console.log('[DB] Database initialized successfully.');
  } catch (error) {
    console.error('[DB] Failed to initialize database:', error);
    throw error;
  }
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

    // Nếu sang tháng mới chưa có bản ghi -> tổng hợp và lưu vào DB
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

// ---------------------------------------------------------------------------
// Events CRUD
// ---------------------------------------------------------------------------

/** Lấy family_id của phiên đăng nhập hiện tại để cách ly dữ liệu giữa các gia đình */
function getCurrentFamilyId(): string {
  return cachedAuthSession?.familyId || DEFAULT_FAMILY_ID;
}

/** Sinh khóa localStorage cách ly theo gia đình (giữ nguyên khóa cũ cho gia đình mặc định để không mất dữ liệu) */
function familyScopedKey(baseKey: string, familyId: string = getCurrentFamilyId()): string {
  return familyId === DEFAULT_FAMILY_ID ? baseKey : `${baseKey}:${familyId}`;
}

/**
 * Lấy tất cả sự kiện của gia đình hiện tại.
 */
export async function getEvents(): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE family_id = ? ORDER BY solar_date ASC',
      [famId]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events:', error);
    return [];
  }
}

/**
 * Lấy sự kiện theo ngày dương lịch (YYYY-MM-DD) của gia đình hiện tại.
 */
export async function getEventsByDate(solarDate: string): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE family_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [famId, solarDate]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by date:', error);
    return [];
  }
}

/**
 * Lấy sự kiện theo tháng (YYYY-MM-%) của gia đình hiện tại.
 */
export async function getEventsByMonth(year: number, month: number): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const monthStr = String(month).padStart(2, '0');
    const start = `${year}-${monthStr}-01`;
    const nextStart = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const rows = await database.select<EventRow[]>(
      `SELECT * FROM events
       WHERE family_id = ? AND ((solar_date >= ? AND solar_date < ?) OR (is_recurring = 1 AND substr(solar_date, 6, 2) = ?))
       ORDER BY substr(solar_date, 9, 2) ASC`,
      [famId, start, nextStart, monthStr]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by month:', error);
    return [];
  }
}

/**
 * Thêm sự kiện mới (gắn chặt vào family_id hiện tại). Trả về ID của sự kiện vừa tạo.
 */
export async function addEvent(event: CalendarEvent): Promise<number> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const result = await database.execute(
      `INSERT INTO events (family_id, title, description, solar_date, type, is_recurring, person_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        famId,
        event.title,
        event.description,
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.personId,
      ]
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add event:', error);
    throw error;
  }
}

/**
 * Cập nhật sự kiện theo ID (giới hạn trong family_id hiện tại).
 */
export async function updateEvent(event: CalendarEvent): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute(
      `UPDATE events
       SET title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?, person_id = ?
       WHERE id = ? AND family_id = ?`,
      [
        event.title,
        event.description,
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.personId,
        event.id,
        famId,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update event:', error);
    throw error;
  }
}

/**
 * Xóa sự kiện theo ID (giới hạn trong family_id hiện tại).
 */
export async function deleteEvent(id: number): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute('DELETE FROM events WHERE id = ? AND family_id = ?', [id, famId]);
  } catch (error) {
    console.error('[DB] Failed to delete event:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Journals CRUD (Cách ly theo family_id)
// ---------------------------------------------------------------------------

/**
 * Lấy tất cả nhật ký của gia đình hiện tại.
 */
export async function getJournals(): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? ORDER BY solar_date DESC',
      [famId]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals:', error);
    return [];
  }
}

/**
 * Lấy nhật ký theo ngày dương lịch (YYYY-MM-DD) của gia đình hiện tại.
 */
export async function getJournalsByDate(solarDate: string): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? AND solar_date = ? ORDER BY created_at ASC',
      [famId, solarDate]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by date:', error);
    return [];
  }
}

/**
 * Lấy nhật ký theo tháng (YYYY-MM-%) của gia đình hiện tại.
 */
export async function getJournalsByMonth(year: number, month: number): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const monthStr = String(month).padStart(2, '0');
    const pattern = `${year}-${monthStr}-%`;
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE family_id = ? AND solar_date LIKE ? ORDER BY solar_date ASC',
      [famId, pattern]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by month:', error);
    return [];
  }
}

/**
 * Thêm nhật ký mới (gắn chặt vào family_id hiện tại). Trả về ID của nhật ký vừa tạo.
 */
export async function addJournal(entry: JournalEntry): Promise<number> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    const result = await database.execute(
      `INSERT INTO journals (family_id, solar_date, content, mood, tags, person_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        famId,
        entry.solarDate,
        entry.content,
        entry.mood,
        entry.tags,
        entry.personId,
      ]
    );
    return result.lastInsertId ?? -1;
  } catch (error) {
    console.error('[DB] Failed to add journal:', error);
    throw error;
  }
}

/**
 * Cập nhật nhật ký theo ID (giới hạn trong family_id hiện tại).
 */
export async function updateJournal(entry: JournalEntry): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute(
      `UPDATE journals
       SET solar_date = ?, content = ?, mood = ?, tags = ?, person_id = ?, updated_at = datetime('now')
       WHERE id = ? AND family_id = ?`,
      [
        entry.solarDate,
        entry.content,
        entry.mood,
        entry.tags,
        entry.personId,
        entry.id,
        famId,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update journal:', error);
    throw error;
  }
}

/**
 * Xóa nhật ký theo ID (giới hạn trong family_id hiện tại).
 */
export async function deleteJournal(id: number): Promise<void> {
  try {
    const database = await getDb();
    const famId = getCurrentFamilyId();
    await database.execute('DELETE FROM journals WHERE id = ? AND family_id = ?', [id, famId]);
  } catch (error) {
    console.error('[DB] Failed to delete journal:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Anniversaries & Upcoming Special Events
// ---------------------------------------------------------------------------

const pad2 = (n: number) => String(n).padStart(2, '0');
const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export interface UpcomingSpecialEvent {
  /** Ngày diễn ra sự kiện (YYYY-MM-DD) */
  date: string;
  /** Số ngày còn lại tính từ ngày gốc (0 = hôm nay, 1 = ngày mai...) */
  daysLeft: number;
  /** Thông tin sự kiện */
  event: CalendarEvent;
}

/**
 * Lấy danh sách các sự kiện đặc biệt (cả sự kiện lặp hằng năm và sự kiện 1 lần)
 * rơi vào khoảng `[fromDate, fromDate + days]` (mặc định 7 ngày tới).
 */
export async function getUpcomingSpecialEvents(
  days = 7,
  fromDate: Date = new Date()
): Promise<UpcomingSpecialEvent[]> {
  const allEvents = await getEvents();
  if (allEvents.length === 0) return [];
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const hits: UpcomingSpecialEvent[] = [];

  for (let offset = 0; offset <= days; offset++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    const mmdd = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const key = `${d.getFullYear()}-${mmdd}`;
    for (const e of allEvents) {
      if (e.isRecurring) {
        const eMmdd = e.solarDate.slice(5, 10);
        const match =
          eMmdd === mmdd ||
          (eMmdd === '02-29' && mmdd === '02-28' && !isLeapYear(d.getFullYear()));
        if (match) {
          hits.push({ date: key, daysLeft: offset, event: e });
        }
      } else if (e.solarDate === key) {
        hits.push({ date: key, daysLeft: offset, event: e });
      }
    }
  }
  return hits;
}

/**
 * Sự kiện lặp lại rơi vào [hôm nay, hôm nay + days], dùng cho thông báo hệ thống.
 */
export async function getUpcomingAnniversaries(days = 7): Promise<{ date: string; event: CalendarEvent }[]> {
  const hits = await getUpcomingSpecialEvents(days);
  return hits.map(({ date, event }) => ({ date, event }));
}

// ---------------------------------------------------------------------------
// Export / Import (file DB nằm ở AppConfig/lnc4tl.db)
// ---------------------------------------------------------------------------

const DB_FILE = 'lnc4tl.db';
const IMPORT_FILE = 'lnc4tl.import.db';
const BAK_FILE = 'lnc4tl.db.bak';
const APPCFG = { baseDir: BaseDirectory.AppConfig };

const REQUIRED_SCHEMA: Record<string, string[]> = {
  events: ['id', 'title', 'description', 'solar_date', 'type', 'is_recurring', 'person_id', 'created_at'],
  journals: ['id', 'solar_date', 'content', 'mood', 'tags', 'person_id', 'created_at', 'updated_at'],
};

/** Xuất DB an toàn ra file người dùng chọn (ghi file tạm trước để không mất bản sao lưu cũ nếu lỗi). */
export async function exportDatabase(): Promise<boolean> {
  const target = await save({
    defaultPath: `lnc4tl-${new Date().toISOString().slice(0, 10)}.db`,
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite'] }],
  });
  if (!target) return false;
  const tmpTarget = `${target}.tmp-${Date.now()}`;
  const database = await getDb();
  try {
    await database.execute('VACUUM INTO ?', [tmpTarget]);
    if (await exists(target)) await remove(target);
    await rename(tmpTarget, target);
    return true;
  } catch (err) {
    await remove(tmpTarget).catch(() => {});
    throw err;
  }
}

async function validateImportFile(): Promise<void> {
  const tmp = await Database.load(`sqlite:${IMPORT_FILE}`);
  try {
    const check = await tmp.select<{ quick_check: string }[]>('PRAGMA quick_check');
    if (check[0]?.quick_check !== 'ok') throw new Error('File DB bị hỏng.');
    for (const [table, cols] of Object.entries(REQUIRED_SCHEMA)) {
      const info = await tmp.select<{ name: string }[]>(`PRAGMA table_info(${table})`);
      const have = new Set(info.map((c) => c.name));
      const missing = cols.filter((c) => !have.has(c));
      if (info.length === 0) throw new Error(`Thiếu bảng "${table}".`);
      if (missing.length) throw new Error(`Bảng "${table}" thiếu cột: ${missing.join(', ')}.`);
    }
  } finally {
    await tmp.close().catch(() => {});
  }
}

async function closeMainDb(): Promise<void> {
  const p = dbPromise;
  dbPromise = null;
  if (p) await (await p).close().catch(() => {});
}

/** Nhập DB từ file. Trả về false nếu huỷ; throw nếu file không hợp lệ (DB cũ giữ nguyên). */
export async function importDatabase(): Promise<boolean> {
  const picked = await open({
    multiple: false,
    directory: false,
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite'] }],
  });
  if (!picked) return false;

  if (await exists(IMPORT_FILE, APPCFG)) await remove(IMPORT_FILE, APPCFG);
  await copyFile(picked, IMPORT_FILE, { toPathBaseDir: BaseDirectory.AppConfig });

  try {
    await validateImportFile();
  } catch (err) {
    await remove(IMPORT_FILE, APPCFG).catch(() => {});
    throw new Error(`File không hợp lệ: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Đóng kết nối chính trước khi thay file; bọc toàn bộ thao tác đổi tên trong try/catch để tự khôi phục nếu lỗi giữa chừng
  await closeMainDb();
  for (const ext of ['-wal', '-shm']) {
    if (await exists(DB_FILE + ext, APPCFG)) await remove(DB_FILE + ext, APPCFG);
  }
  if (await exists(BAK_FILE, APPCFG)) await remove(BAK_FILE, APPCFG);
  await rename(DB_FILE, BAK_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });

  try {
    await rename(IMPORT_FILE, DB_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
    await initDatabase();
  } catch (err) {
    // Đổi tên hoặc mở lại thất bại → tự động khôi phục bản dự phòng về DB chính
    await closeMainDb();
    await remove(DB_FILE, APPCFG).catch(() => {});
    if (await exists(BAK_FILE, APPCFG)) {
      await rename(BAK_FILE, DB_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
    }
    await initDatabase();
    throw err;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Quản Lý Chi Tiêu & Đồng Bộ Cloud Drive (Phương Án B: Google Drive / OneDrive)
// ---------------------------------------------------------------------------

export const GOOGLE_DRIVE_FOLDER_BROWSER_URL =
  'https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing';

export const DEFAULT_GOOGLE_DRIVE_URL =
  'https://script.google.com/macros/s/AKfycbzopJ0nWuJNO7A-bKLbX1OoVoucgJfvw8dJTXwjLer8haz2_8DPzrg9pLu4SrJGVZEWMQ/exec';

const CLOUD_SYNC_CFG_KEY = 'lnc4tl:cloud_sync_config_v1';
const DELETED_TX_IDS_KEY = 'lnc4tl:deleted_tx_ids_v1';
const LOCAL_TX_FALLBACK_KEY = 'lnc4tl:transactions_fallback_v1';
const LOCAL_GOLD_FALLBACK_KEY = 'lnc4tl:gold_vault_fallback_v1';

/** Lấy người dùng đang đăng nhập trên thiết bị này (thay thế hoàn toàn cơ chế MAC address cũ) */
export async function getDeviceOwner(): Promise<PersonId> {
  if (cachedAuthSession) {
    return cachedAuthSession.mappedPersonId;
  }
  const session = await getCurrentAuthSession();
  if (session) {
    return session.mappedPersonId;
  }
  return 'T';
}

interface CloudSyncPayload {
  personId: PersonId;
  updatedAt: string;
  cycleKey: string;
  transactions: TransactionRecord[];
  goldLogs?: GoldLogEntry[];
  deletedIds: string[];
}

function getDeletedTxIds(): string[] {
  try {
    const raw = localStorage.getItem(familyScopedKey(DELETED_TX_IDS_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addDeletedTxId(id: string): void {
  const set = new Set(getDeletedTxIds());
  set.add(id);
  localStorage.setItem(familyScopedKey(DELETED_TX_IDS_KEY), JSON.stringify(Array.from(set)));
}

function mergeDeletedTxIds(remoteDeletedIds: string[]): Set<string> {
  const set = new Set(getDeletedTxIds());
  for (const id of remoteDeletedIds) {
    if (id) set.add(id);
  }
  localStorage.setItem(familyScopedKey(DELETED_TX_IDS_KEY), JSON.stringify(Array.from(set)));
  return set;
}

/** Đọc cấu hình thư mục đồng bộ Cloud theo từng gia đình (gia đình mới KHÔNG tự dùng chung link Drive của gia đình mặc định) */
export function getCloudSyncConfig(): CloudSyncConfig {
  const famId = getCurrentFamilyId();
  const defaultUrl = famId === DEFAULT_FAMILY_ID ? DEFAULT_GOOGLE_DRIVE_URL : '';
  try {
    const raw = localStorage.getItem(familyScopedKey(CLOUD_SYNC_CFG_KEY, famId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
      let path = (parsed.folderPath ?? '').trim() || defaultUrl;
      // Tự động nâng cấp nếu đang lưu link xem web cũ của gia đình mặc định
      if (famId === DEFAULT_FAMILY_ID && path === GOOGLE_DRIVE_FOLDER_BROWSER_URL) {
        path = DEFAULT_GOOGLE_DRIVE_URL;
      }
      const isWeb = path.startsWith('http://') || path.startsWith('https://');
      return {
        folderPath: path,
        isWebUrl: isWeb,
        lastSyncCycle: parsed.lastSyncCycle ?? '',
        lastSyncTime: parsed.lastSyncTime ?? (isWeb ? 'Google Drive Web API' : 'Chưa đồng bộ'),
      };
    }
  } catch {
    // ignore
  }
  return {
    folderPath: defaultUrl,
    isWebUrl: Boolean(defaultUrl),
    lastSyncCycle: '',
    lastSyncTime: defaultUrl ? 'Google Drive Web API' : 'Chưa cấu hình đồng bộ',
  };
}

/** Lưu cấu hình thư mục / link Google Drive đồng bộ Cloud riêng cho gia đình hiện tại */
export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  const isWeb = cfg.folderPath.startsWith('http://') || cfg.folderPath.startsWith('https://');
  localStorage.setItem(
    familyScopedKey(CLOUD_SYNC_CFG_KEY),
    JSON.stringify({
      ...cfg,
      folderPath: cfg.folderPath.trim(),
      isWebUrl: isWeb,
    })
  );
}

/** Cập nhật đường dẫn / link Google Drive và lưu lại cho gia đình hiện tại */
export function setCloudSyncFolderOrUrl(pathOrUrl: string): CloudSyncConfig {
  const famId = getCurrentFamilyId();
  const fallback = famId === DEFAULT_FAMILY_ID ? DEFAULT_GOOGLE_DRIVE_URL : '';
  const trimmed = (pathOrUrl || '').trim() || fallback;
  const isWeb = trimmed.startsWith('http://') || trimmed.startsWith('https://');
  const current = getCloudSyncConfig();
  const updated: CloudSyncConfig = {
    ...current,
    folderPath: trimmed,
    isWebUrl: isWeb,
  };
  saveCloudSyncConfig(updated);
  return updated;
}

/** Mở hộp thoại chọn thư mục Google Drive / OneDrive / Dropbox trên máy tính */
export async function pickCloudSyncFolder(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const selected = await open({
    directory: true,
    multiple: false,
    title: 'Chọn thư mục đồng bộ Google Drive / OneDrive trên máy tính',
  });
  if (typeof selected === 'string' && selected.trim()) {
    const updated = setCloudSyncFolderOrUrl(selected.trim());
    return updated.folderPath;
  }
  return null;
}

/** Lấy toàn bộ giao dịch của gia đình hiện tại từ SQLite (hoặc fallback trình duyệt) */
export async function getAllTransactions(): Promise<TransactionRecord[]> {
  const famId = getCurrentFamilyId();
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId));
      return raw ? (JSON.parse(raw) as TransactionRecord[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions WHERE family_id = ? ORDER BY solar_date DESC, created_at DESC',
      [famId]
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get all transactions:', err);
    return [];
  }
}

/** Lấy các giao dịch trong một tháng cụ thể (YYYY-MM) của gia đình hiện tại */
export async function getTransactionsByMonth(
  year: number,
  month: number
): Promise<TransactionRecord[]> {
  const famId = getCurrentFamilyId();
  const monthPrefix = `${year}-${pad2(month)}-`;
  if (!isTauriRuntime()) {
    const all = await getAllTransactions();
    return all.filter((t) => t.solarDate.startsWith(monthPrefix));
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions WHERE family_id = ? AND solar_date LIKE ? ORDER BY solar_date DESC, created_at DESC',
      [famId, `${monthPrefix}%`]
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get transactions by month:', err);
    return [];
  }
}

/** Thêm mới hoặc cập nhật một giao dịch thu / chi (gắn chặt vào family_id hiện tại) */
export async function upsertTransaction(
  txInput: Omit<TransactionRecord, 'id'> & { id?: string }
): Promise<TransactionRecord> {
  const famId = getCurrentFamilyId();
  const nowIso = new Date().toISOString();
  const id =
    txInput.id && txInput.id.trim()
      ? txInput.id.trim()
      : `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const record: TransactionRecord = {
    id,
    solarDate: txInput.solarDate,
    personId: txInput.personId,
    type: txInput.type,
    categoryId: txInput.categoryId,
    amount: Math.max(0, Math.round(Number(txInput.amount || 0))),
    goldChi: Math.max(0, Number(txInput.goldChi || 0)),
    note: (txInput.note || '').trim(),
    createdAt: txInput.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
  record.type = resolveTransactionType(record);

  if (!isTauriRuntime()) {
    const list = await getAllTransactions();
    const idx = list.findIndex((item) => item.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO transactions (id, family_id, solar_date, person_id, type, category_id, amount, gold_chi, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       solar_date = excluded.solar_date,
       person_id = excluded.person_id,
       type = excluded.type,
       category_id = excluded.category_id,
       amount = excluded.amount,
       gold_chi = excluded.gold_chi,
       note = excluded.note,
       updated_at = excluded.updated_at
     WHERE transactions.family_id = excluded.family_id`,
    [
      record.id,
      famId,
      record.solarDate,
      record.personId,
      record.type,
      record.categoryId,
      record.amount,
      record.goldChi,
      record.note,
      record.createdAt,
      record.updatedAt,
    ]
  );

  // Đồng bộ chặt với Kho Vàng: nếu goldChi > 0 thì upsert; nếu sửa thành danh mục thường (goldChi = 0) thì xóa bản ghi vàng liên kết
  if (record.goldChi > 0) {
    await database
      .execute(
        `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
         VALUES (?, ?, ?, 'buy', ?, 'Vàng Nhẫn 9999', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           solar_date = excluded.solar_date,
           gold_chi = excluded.gold_chi,
           note = excluded.note
         WHERE gold_vault.family_id = excluded.family_id`,
        [`gv_${record.id}`, famId, record.solarDate, record.goldChi, record.note, record.createdAt]
      )
      .catch(() => {});
  } else {
    await database
      .execute('DELETE FROM gold_vault WHERE id = ? AND family_id = ?', [`gv_${record.id}`, famId])
      .catch(() => {});
  }

  // Tự động đẩy bản cập nhật ra thư mục Cloud nếu gia đình này đã cấu hình
  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch((e) =>
      console.warn('[CloudSync] Auto export warning:', e)
    );
  }

  return record;
}

/** Lấy toàn bộ nhật ký biến động Kho Vàng của gia đình hiện tại */
export async function getGoldVaultLogs(): Promise<GoldLogEntry[]> {
  const famId = getCurrentFamilyId();
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId));
      return raw ? (JSON.parse(raw) as GoldLogEntry[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<GoldVaultRow[]>(
      'SELECT * FROM gold_vault WHERE family_id = ? ORDER BY solar_date DESC, created_at DESC',
      [famId]
    );
    return rows.map(mapRowToGoldLog);
  } catch (err) {
    console.error('[DB] Failed to get gold_vault logs:', err);
    return [];
  }
}

/** Thêm bản ghi mới vào Kho Vàng của gia đình hiện tại (Mua vào hoặc Bán ra) */
export async function addGoldVaultLog(
  entryInput: Omit<GoldLogEntry, 'id'>
): Promise<GoldLogEntry> {
  const famId = getCurrentFamilyId();
  const nowIso = new Date().toISOString();
  const record: GoldLogEntry = {
    id: `gv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    solarDate: entryInput.solarDate,
    action: entryInput.action === 'sell' ? 'sell' : 'buy',
    goldChi: Math.max(0, Number(entryInput.goldChi || 0)),
    brand: (entryInput.brand || 'Vàng Nhẫn 9999').trim(),
    note: (entryInput.note || '').trim(),
    createdAt: nowIso,
  };

  if (!isTauriRuntime()) {
    const list = await getGoldVaultLogs();
    list.unshift(record);
    localStorage.setItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId), JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      famId,
      record.solarDate,
      record.action,
      record.goldChi,
      record.brand,
      record.note,
      record.createdAt,
    ]
  );

  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch(() => {});
  }

  return record;
}

/** Xóa một giao dịch theo ID (giới hạn trong family_id hiện tại và dọn luôn bản ghi vàng liên kết) */
export async function deleteTransaction(id: string): Promise<void> {
  const famId = getCurrentFamilyId();
  addDeletedTxId(id);
  addDeletedTxId(`gv_${id}`);

  if (!isTauriRuntime()) {
    const list = (await getAllTransactions()).filter((t) => t.id !== id);
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(list));
    const goldList = (await getGoldVaultLogs()).filter((g) => g.id !== `gv_${id}`);
    localStorage.setItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId), JSON.stringify(goldList));
    return;
  }

  const database = await getDb();
  await database.execute('DELETE FROM transactions WHERE id = ? AND family_id = ?', [id, famId]);
  await database
    .execute('DELETE FROM gold_vault WHERE id = ? AND family_id = ?', [`gv_${id}`, famId])
    .catch(() => {});

  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch((e) =>
      console.warn('[CloudSync] Auto export after delete warning:', e)
    );
  }
}

/** Kiểm tra xem đường dẫn có phải là Google Apps Script Web App URL (Phương án A) hay không */
export function isAppsScriptUrl(pathOrUrl: string): boolean {
  const s = (pathOrUrl || '').trim();
  return s.startsWith('https://script.google.com/') || s.startsWith('https://script.googleusercontent.com/');
}

/** Kiểm tra xem đường dẫn có phải là link xem thư mục Google Drive trên Web thông thường hay không */
export function isGoogleDriveFolderWebUrl(pathOrUrl: string): boolean {
  const s = (pathOrUrl || '').trim();
  return (s.startsWith('http://') || s.startsWith('https://')) && !isAppsScriptUrl(s);
}

/**
 * Mã nguồn Google Apps Script mẫu (Phương án A) gắn trực tiếp với thư mục Google Drive:
 * 17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2
 */
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Mã nguồn Đồng bộ Tự động Lưu Nhật Các (LNC4TL) qua Google Drive (Đã tăng cường bảo mật)
const FOLDER_ID = "17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2";
// NÊN ĐẶT MÃ BÍ MẬT RIÊNG trong Script Properties ("LNC_SYNC_SECRET") để chặn truy cập trái phép
function getSyncSecret() {
  return (PropertiesService.getScriptProperties().getProperty("LNC_SYNC_SECRET") || "").trim();
}

function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: false, error: "Chỉ hỗ trợ phương thức POST kèm xác thực." })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body = null;
  if (e && e.postData && e.postData.contents) {
    try { body = JSON.parse(e.postData.contents); } catch (err) {}
  }
  return handleSync(body);
}

function readJsonFile(folder, fileName) {
  var files = folder.getFilesByName(fileName);
  if (files.hasNext()) {
    try {
      return JSON.parse(files.next().getBlob().getDataAsString());
    } catch (err) {}
  }
  return null;
}

function writeJsonFile(folder, fileName, obj) {
  var contentStr = JSON.stringify(obj, null, 2);
  var files = folder.getFilesByName(fileName);
  if (files.hasNext()) {
    files.next().setContent(contentStr);
  } else {
    folder.createFile(fileName, contentStr, MimeType.PLAIN_TEXT);
  }
}

function mergeById(existingArr, incomingArr, deletedMap) {
  var map = {};
  (existingArr || []).forEach(function(item) {
    if (item && item.id && !deletedMap[item.id]) map[item.id] = item;
  });
  (incomingArr || []).forEach(function(item) {
    if (item && item.id && !deletedMap[item.id]) {
      var prev = map[item.id];
      if (!prev || (item.updatedAt || "") >= (prev.updatedAt || "")) {
        map[item.id] = item;
      }
    }
  });
  return Object.keys(map).map(function(k) { return map[k]; });
}

function handleSync(incoming) {
  var folder = DriveApp.getFolderById(FOLDER_ID);
  var versionInfo = readJsonFile(folder, "app_version.json") || {
    latestVersion: "0.2.0",
    downloadUrl: "https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing",
    changelog: "Lưu Nhật Các"
  };

  // Kiểm tra cập nhật: CHỈ trả về versionInfo, tuyệt đối KHÔNG trả dữ liệu tài chính
  if (incoming && incoming.action === "check_update") {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, versionInfo: versionInfo })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  // Xác thực mã bí mật (nếu chủ sở hữu đã cấu hình LNC_SYNC_SECRET trong Script Properties)
  var expectedSecret = getSyncSecret();
  if (expectedSecret && (!incoming || incoming.syncSecret !== expectedSecret)) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: "Unauthorized: thiếu hoặc sai syncSecret." })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  // Dùng LockService tránh ghi đè lẫn nhau khi 2 thiết bị đồng bộ cùng lúc
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (incoming && incoming.action === "publish_update" && incoming.versionInfo) {
      var dl = String(incoming.versionInfo.downloadUrl || "");
      if (dl.indexOf("https://drive.google.com/") === 0 || dl.indexOf("https://github.com/") === 0) {
        versionInfo = incoming.versionInfo;
        writeJsonFile(folder, "app_version.json", versionInfo);
      }
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, versionInfo: versionInfo })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var existingT = readJsonFile(folder, "transactions_T.json") || {};
    var existingL = readJsonFile(folder, "transactions_L.json") || {};

    var delMap = {};
    (existingT.deletedIds || []).forEach(function(id) { delMap[id] = true; });
    (existingL.deletedIds || []).forEach(function(id) { delMap[id] = true; });
    if (incoming && Array.isArray(incoming.deletedIds)) {
      incoming.deletedIds.forEach(function(id) { delMap[id] = true; });
    }
    var allDeletedIds = Object.keys(delMap);

    var mergedGold = mergeById(
      (existingT.goldLogs || []).concat(existingL.goldLogs || []),
      incoming && incoming.goldLogs ? incoming.goldLogs : [],
      delMap
    );

    var allTxExisting = (existingT.transactions || []).concat(existingL.transactions || []);
    var allTxIncoming = incoming && Array.isArray(incoming.transactions) ? incoming.transactions : [];
    var mergedAllTx = mergeById(allTxExisting, allTxIncoming, delMap);

    var nowIso = new Date().toISOString();
    var cycleKey = (incoming && incoming.cycleKey) || nowIso.slice(0, 10);

    var payloadT = {
      personId: "T",
      updatedAt: nowIso,
      cycleKey: cycleKey,
      transactions: mergedAllTx.filter(function(t) { return t.personId === "T"; }),
      goldLogs: mergedGold,
      deletedIds: allDeletedIds
    };
    var payloadL = {
      personId: "L",
      updatedAt: nowIso,
      cycleKey: cycleKey,
      transactions: mergedAllTx.filter(function(t) { return t.personId === "L"; }),
      goldLogs: mergedGold,
      deletedIds: allDeletedIds
    };

    writeJsonFile(folder, "transactions_T.json", payloadT);
    writeJsonFile(folder, "transactions_L.json", payloadL);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, data: { T: payloadT, L: payloadL }, versionInfo: versionInfo })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;

/** Lưu dữ liệu đã hợp nhất (giao dịch + kho vàng + danh sách xóa) vào SQLite cục bộ theo đúng family_id */
async function saveMergedDataToLocalDb(
  mergedAll: TransactionRecord[],
  mergedGold: GoldLogEntry[],
  deletedSet: Set<string>
): Promise<void> {
  const famId = getCurrentFamilyId();
  const filteredGold = mergedGold.filter(
    (gv) => !deletedSet.has(gv.id) && !deletedSet.has(gv.id.replace(/^gv_/, ''))
  );

  if (!isTauriRuntime()) {
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(mergedAll));
    localStorage.setItem(
      familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId),
      JSON.stringify(filteredGold)
    );
    return;
  }

  const database = await getDb();

  for (const delId of deletedSet) {
    await database.execute('DELETE FROM transactions WHERE id = ? AND family_id = ?', [delId, famId]);
    await database
      .execute('DELETE FROM gold_vault WHERE (id = ? OR id = ?) AND family_id = ?', [
        delId,
        `gv_${delId}`,
        famId,
      ])
      .catch(() => {});
  }

  for (const gv of filteredGold) {
    await database.execute(
      `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         solar_date = excluded.solar_date,
         action = excluded.action,
         gold_chi = excluded.gold_chi,
         brand = excluded.brand,
         note = excluded.note
       WHERE gold_vault.family_id = excluded.family_id`,
      [
        gv.id,
        famId,
        gv.solarDate,
        gv.action,
        gv.goldChi,
        gv.brand || 'Vàng Nhẫn 9999',
        gv.note || '',
        gv.createdAt ?? new Date().toISOString(),
      ]
    );
  }

  for (const tx of mergedAll) {
    const txType = resolveTransactionType(tx);
    // Chỉ cập nhật nếu cùng family_id và bản mới có updated_at >= bản cục bộ (tránh phản hồi đồng bộ cũ ghi đè bản vừa sửa)
    await database.execute(
      `INSERT INTO transactions (id, family_id, solar_date, person_id, type, category_id, amount, gold_chi, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         solar_date = excluded.solar_date,
         person_id = excluded.person_id,
         type = excluded.type,
         category_id = excluded.category_id,
         amount = excluded.amount,
         gold_chi = excluded.gold_chi,
         note = excluded.note,
         updated_at = excluded.updated_at
       WHERE transactions.family_id = excluded.family_id
         AND excluded.updated_at >= transactions.updated_at`,
      [
        tx.id,
        famId,
        tx.solarDate,
        tx.personId,
        txType,
        tx.categoryId,
        tx.amount,
        tx.goldChi ?? 0,
        tx.note ?? '',
        tx.createdAt ?? new Date().toISOString(),
        tx.updatedAt ?? new Date().toISOString(),
      ]
    );
  }
}

/** Đồng bộ 2 chiều tự động qua Google Apps Script Web App (Phương án A) */
async function syncViaGoogleAppsScript(scriptUrl: string): Promise<{
  ok: boolean;
  message: string;
  totalSynced: number;
}> {
  const localTransactions = await getAllTransactions();
  const localGoldLogs = await getGoldVaultLogs();
  const localDeleted = getDeletedTxIds();
  const now = new Date();
  const cycleKey = getMorningCycleKey(now);

  const requestBody = {
    updatedAt: now.toISOString(),
    cycleKey,
    transactions: localTransactions,
    goldLogs: localGoldLogs,
    deletedIds: localDeleted,
  };

  const response = await fetch(scriptUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      // Dùng text/plain để tránh CORS preflight OPTIONS trên Google Apps Script
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script trả về mã lỗi HTTP ${response.status}`);
  }

  const rawText = await response.text();
  let parsed: {
    ok?: boolean;
    data?: Record<string, Partial<CloudSyncPayload> | null>;
    versionInfo?: any;
  };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Phản hồi từ Web App không phải JSON hợp lệ. Hãy kiểm tra quyền truy cập Web App là "Anyone" (Bất kỳ ai).'
    );
  }

  // Tự động lưu thông tin phiên bản mới nhất vào cache nếu có
  if (parsed && parsed.versionInfo) {
    try {
      localStorage.setItem('lnc4tl:latest_app_version_v1', JSON.stringify(parsed.versionInfo));
    } catch {}
  }

  const remoteTransactions: TransactionRecord[] = [];
  const remoteGoldLogs: GoldLogEntry[] = [];
  const remoteDeleted: string[] = [];

  if (parsed && parsed.data) {
    for (const person of ['T', 'L'] as PersonId[]) {
      const pData = parsed.data[person];
      if (pData) {
        if (Array.isArray(pData.transactions)) {
          remoteTransactions.push(...pData.transactions);
        }
        if (Array.isArray(pData.goldLogs)) {
          remoteGoldLogs.push(...pData.goldLogs);
        }
        if (Array.isArray(pData.deletedIds)) {
          remoteDeleted.push(...pData.deletedIds);
        }
      }
    }
  }

  const deletedSet = mergeDeletedTxIds(remoteDeleted);
  const mergedAll = mergeTransactionLists(localTransactions, remoteTransactions).filter(
    (tx) => !deletedSet.has(tx.id)
  );
  const mergedGold = mergeGoldLogEntries(localGoldLogs, remoteGoldLogs);

  await saveMergedDataToLocalDb(mergedAll, mergedGold, deletedSet);

  const timeStr = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(
    now.getHours()
  )}:${pad2(now.getMinutes())}`;

  saveCloudSyncConfig({
    folderPath: scriptUrl.trim(),
    isWebUrl: true,
    lastSyncCycle: cycleKey,
    lastSyncTime: timeStr,
  });

  return {
    ok: true,
    message: `Đã đồng bộ tự động qua Google Drive Web API (${mergedAll.length} giao dịch, ${mergedGold.length} bản ghi vàng) lúc ${timeStr}.`,
    totalSynced: mergedAll.length,
  };
}

/** Xuất 2 file snapshot `transactions_T.json` và `transactions_L.json` ra thư mục Cloud hoặc đẩy lên Apps Script */
async function exportLocalSnapshotsToCloud(folderPath: string): Promise<void> {
  if (!folderPath) return;

  // Nếu đã cấu hình Google Apps Script Web App URL (Phương án A) thì tự động đồng bộ ngầm lên Cloud
  if (isAppsScriptUrl(folderPath)) {
    await syncViaGoogleAppsScript(folderPath);
    return;
  }

  // Nếu là URL web xem thư mục thông thường thì bỏ qua ghi file cục bộ
  if (folderPath.startsWith('http://') || folderPath.startsWith('https://')) {
    return;
  }

  if (!isTauriRuntime()) return;

  const all = await getAllTransactions();
  const goldLogs = await getGoldVaultLogs();
  const deletedIds = getDeletedTxIds();
  const nowIso = new Date().toISOString();
  const cycleKey = getMorningCycleKey(new Date());

  for (const person of ['T', 'L'] as PersonId[]) {
    const payload: CloudSyncPayload = {
      personId: person,
      updatedAt: nowIso,
      cycleKey,
      transactions: all.filter((t) => t.personId === person),
      goldLogs,
      deletedIds,
    };
    const fileName = `transactions_${person}.json`;
    await invoke('write_sync_json', {
      dirPath: folderPath,
      fileName,
      content: JSON.stringify(payload, null, 2),
    });
  }
}

/**
 * Thực hiện đồng bộ qua Google Drive:
 * - Nếu là Google Apps Script Web App URL (Phương án A): tự động gửi/nhận JSON ngầm 2 chiều qua Internet.
 * - Nếu là thư mục máy tính: tự động đọc/ghi snapshot và hợp nhất vào SQLite.
 * - Nếu là link xem thư mục Google Drive thông thường: báo hướng dẫn thiết lập Web App URL.
 */
export async function syncExpensesWithCloud(): Promise<{
  ok: boolean;
  message: string;
  totalSynced: number;
}> {
  const cfg = getCloudSyncConfig();
  if (!cfg.folderPath) {
    return {
      ok: false,
      message: 'Chưa cấu hình đường dẫn Google Drive.',
      totalSynced: 0,
    };
  }

  // Trường hợp 1: Đã cấu hình Google Apps Script Web App URL (Phương án A - Đồng bộ tự động qua mạng)
  if (isAppsScriptUrl(cfg.folderPath)) {
    try {
      return await syncViaGoogleAppsScript(cfg.folderPath);
    } catch (err) {
      console.error('[CloudSync] Google Apps Script sync error:', err);
      return {
        ok: false,
        message: `Lỗi kết nối Google Apps Script: ${err instanceof Error ? err.message : String(err)}`,
        totalSynced: 0,
      };
    }
  }

  // Trường hợp 2: Đang là link web xem thư mục Google Drive thông thường (chưa phải Web App API)
  if (isGoogleDriveFolderWebUrl(cfg.folderPath)) {
    return {
      ok: false,
      message:
        'Đường dẫn hiện tại là link xem thư mục trên trình duyệt. Hãy bấm "Sửa Link" → làm theo "Hướng dẫn Phương án A" và dán Web App URL (https://script.google.com/macros/s/.../exec) để tự động đồng bộ ngầm!',
      totalSynced: 0,
    };
  }

  if (!isTauriRuntime()) {
    return {
      ok: false,
      message: 'Tính năng đồng bộ file hệ thống chỉ hoạt động trên ứng dụng Desktop.',
      totalSynced: 0,
    };
  }

  try {
    const remoteTransactions: TransactionRecord[] = [];
    const remoteGoldLogs: GoldLogEntry[] = [];
    const remoteDeleted: string[] = [];

    for (const person of ['T', 'L'] as PersonId[]) {
      const fileName = `transactions_${person}.json`;
      const rawContent = await invoke<string | null>('read_sync_json', {
        dirPath: cfg.folderPath,
        fileName,
      });
      if (rawContent) {
        try {
          const parsed = JSON.parse(rawContent) as Partial<CloudSyncPayload>;
          if (Array.isArray(parsed.transactions)) {
            remoteTransactions.push(...parsed.transactions);
          }
          if (Array.isArray(parsed.goldLogs)) {
            remoteGoldLogs.push(...parsed.goldLogs);
          }
          if (Array.isArray(parsed.deletedIds)) {
            remoteDeleted.push(...parsed.deletedIds);
          }
        } catch (parseErr) {
          console.warn(`[CloudSync] Bỏ qua file ${fileName} lỗi định dạng:`, parseErr);
        }
      }
    }

    const deletedSet = mergeDeletedTxIds(remoteDeleted);
    const localTransactions = await getAllTransactions();
    const mergedAll = mergeTransactionLists(localTransactions, remoteTransactions).filter(
      (tx) => !deletedSet.has(tx.id)
    );

    const localGoldLogs = await getGoldVaultLogs();
    const mergedGold = mergeGoldLogEntries(localGoldLogs, remoteGoldLogs);

    await saveMergedDataToLocalDb(mergedAll, mergedGold, deletedSet);

    // Xuất lại 2 file chuẩn sau khi đã hợp nhất
    await exportLocalSnapshotsToCloud(cfg.folderPath);

    const now = new Date();
    const timeStr = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(
      now.getHours()
    )}:${pad2(now.getMinutes())}`;
    const cycleKey = getMorningCycleKey(now);

    saveCloudSyncConfig({
      folderPath: cfg.folderPath,
      lastSyncCycle: cycleKey,
      lastSyncTime: timeStr,
    });

    return {
      ok: true,
      message: `Đã đồng bộ thành công (${mergedAll.length} giao dịch) lúc ${timeStr}.`,
      totalSynced: mergedAll.length,
    };
  } catch (err) {
    console.error('[CloudSync] Error:', err);
    return {
      ok: false,
      message: `Lỗi đồng bộ: ${err instanceof Error ? err.message : String(err)}`,
      totalSynced: 0,
    };
  }
}

/**
 * Tự động kiểm tra và đồng bộ chi tiêu của 2 người theo chu kỳ 07:00 sáng mỗi ngày.
 * Chỉ chạy tự động khi đã cấu hình Google Apps Script Web App URL (Phương án A) hoặc thư mục máy tính.
 */
export async function autoSyncExpensesOnMorningCycle(): Promise<void> {
  const cfg = getCloudSyncConfig();
  if (!cfg.folderPath || isGoogleDriveFolderWebUrl(cfg.folderPath)) return;
  const currentCycle = getMorningCycleKey(new Date());
  if (cfg.lastSyncCycle !== currentCycle) {
    await syncExpensesWithCloud();
  }
}

// ============================================================================
// Authentication, Session ("Nhớ tui") & Quản Lý Gia Đình (Tối đa 5 thành viên)
// ============================================================================

const AUTH_SESSION_STORAGE_KEY = 'lnc4tl:auth_session_v1';
const AUTH_SESSION_TEMP_KEY = 'lnc4tl:auth_session_temp_v1';
const REMEMBERED_ACCOUNTS_KEY = 'lnc4tl:remembered_accounts_v1';
const LOCAL_FAMILIES_FALLBACK_KEY = 'lnc4tl:families_fallback_v1';
const LOCAL_MEMBERS_FALLBACK_KEY = 'lnc4tl:family_members_fallback_v1';
const LOCAL_ACCOUNTS_FALLBACK_KEY = 'lnc4tl:auth_accounts_fallback_v1';

let cachedAuthSession: AuthSession | null = null;

interface FamilyRow {
  id: string;
  name: string;
  invite_code: string;
  sync_url: string;
  created_at: string;
  updated_at?: string;
}

interface FamilyMemberRow {
  id: string;
  family_id: string;
  slot_key: string;
  name: string;
  gender: string;
  solar_birth_date: string;
  birth_time_index: number;
  avatar: string;
  role: string;
  created_at: string;
}

interface AuthAccountRow {
  id: string;
  username_norm: string;
  username: string;
  password_hash: string;
  display_name: string;
  family_id: string;
  member_id: string;
  created_at: string;
}

interface AuthSessionRow {
  id: number;
  account_id: string;
  username: string;
  display_name: string;
  family_id: string;
  family_name: string;
  invite_code: string;
  member_id: string;
  mapped_person_id: string;
  remember_me: number;
  logged_in_at: string;
}

function mapRowToFamilyMember(row: FamilyMemberRow): FamilyMember {
  return {
    id: row.id,
    familyId: row.family_id,
    slotKey: row.slot_key || 'T',
    name: row.name,
    gender: row.gender === '女' ? '女' : '男',
    solarBirthDate: row.solar_birth_date,
    birthTimeIndex: Number(row.birth_time_index || 0),
    avatar: row.avatar || '🐉',
    role: (row.role as FamilyMemberRole) || 'member',
    createdAt: row.created_at,
  };
}

/** Lấy nhanh phiên đăng nhập đang được cache trong bộ nhớ */
export function getActiveAuthSessionSync(): AuthSession | null {
  return cachedAuthSession;
}

/** Đọc danh sách tài khoản đã lưu ("Nhớ tui") — tự động xóa sạch mọi trường password dạng rõ cũ nếu từng tồn tại */
export function getRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let hadLegacyPassword = false;
    const cleaned: RememberedAccount[] = parsed.map((item: any) => {
      if (item && 'password' in item) hadLegacyPassword = true;
      return {
        username: String(item?.username || ''),
        displayName: String(item?.displayName || ''),
        avatar: String(item?.avatar || '🐉'),
        familyName: String(item?.familyName || ''),
        memberId: String(item?.memberId || 'T'),
        lastUsedAt: String(item?.lastUsedAt || ''),
      };
    });
    if (hadLegacyPassword) {
      localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

/** Lưu hoặc cập nhật một tài khoản vào danh sách "Nhớ tui" (tuyệt đối KHÔNG lưu mật khẩu dạng rõ) */
export function saveRememberedAccount(acc: RememberedAccount): void {
  try {
    const sanitized: RememberedAccount = {
      username: acc.username,
      displayName: acc.displayName,
      avatar: acc.avatar,
      familyName: acc.familyName,
      memberId: acc.memberId,
      lastUsedAt: acc.lastUsedAt,
    };
    const list = getRememberedAccounts().filter(
      (item) => normalizeUsername(item.username) !== normalizeUsername(sanitized.username)
    );
    list.unshift(sanitized);
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore
  }
}

/** Xoá một tài khoản khỏi danh sách "Nhớ tui" */
export function removeRememberedAccount(username: string): void {
  try {
    const list = getRememberedAccounts().filter(
      (item) => normalizeUsername(item.username) !== normalizeUsername(username)
    );
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/**
 * Khởi tạo sẵn (seed) Không gian Gia đình mặc định (T & L) và 2 tài khoản bằng mã băm PBKDF2-SHA256.
 */
export async function seedDefaultFamilyAndAccounts(): Promise<void> {
  const nowIso = new Date().toISOString();
  const defaultMembers = getDefaultFamilyMembers(DEFAULT_FAMILY_ID);

  if (!isTauriRuntime()) {
    // Fallback cho trình duyệt
    try {
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      if (!fams.some((f) => f.id === DEFAULT_FAMILY_ID)) {
        fams.push({
          id: DEFAULT_FAMILY_ID,
          name: DEFAULT_FAMILY_NAME,
          inviteCode: DEFAULT_FAMILY_INVITE_CODE,
          syncUrl: DEFAULT_GOOGLE_DRIVE_URL,
          createdAt: nowIso,
        });
        localStorage.setItem(LOCAL_FAMILIES_FALLBACK_KEY, JSON.stringify(fams));
      }

      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = memsRaw ? JSON.parse(memsRaw) : [];
      for (const dm of defaultMembers) {
        if (!mems.some((m) => m.familyId === DEFAULT_FAMILY_ID && m.id === dm.id)) {
          mems.push({ ...dm, createdAt: nowIso });
        }
      }
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));

      const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const accs: Array<AuthAccount & { usernameNorm: string; passwordHash: string }> = accsRaw
        ? JSON.parse(accsRaw)
        : [];
      for (const spec of SEEDED_ACCOUNTS) {
        const norm = normalizeUsername(spec.username);
        if (!accs.some((a) => a.usernameNorm === norm)) {
          accs.push({
            id: spec.id,
            usernameNorm: norm,
            username: spec.username,
            passwordHash: spec.defaultPasswordHash,
            displayName: spec.displayName,
            familyId: spec.familyId,
            memberId: spec.memberId,
            createdAt: nowIso,
          });
        }
      }
      localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
    } catch (err) {
      console.warn('[Auth] Browser seed warning:', err);
    }
    return;
  }

  const database = await getDb();

  // 1. Seed gia đình mặc định
  await database.execute(
    `INSERT OR IGNORE INTO families (id, name, invite_code, sync_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`,
    [DEFAULT_FAMILY_ID, DEFAULT_FAMILY_NAME, DEFAULT_FAMILY_INVITE_CODE, DEFAULT_GOOGLE_DRIVE_URL]
  );

  // 2. Seed 2 thành viên T và L từ profiles.json
  for (const dm of defaultMembers) {
    await database.execute(
      `INSERT OR IGNORE INTO family_members
       (id, family_id, slot_key, name, gender, solar_birth_date, birth_time_index, avatar, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        dm.id,
        DEFAULT_FAMILY_ID,
        dm.slotKey,
        dm.name,
        dm.gender,
        dm.solarBirthDate,
        dm.birthTimeIndex,
        dm.avatar,
        dm.role,
      ]
    );
  }

  // 3. Seed 2 tài khoản mặc định bằng mã băm PBKDF2-SHA256
  for (const spec of SEEDED_ACCOUNTS) {
    const norm = normalizeUsername(spec.username);
    await database.execute(
      `INSERT OR IGNORE INTO auth_accounts
       (id, username_norm, username, password_hash, display_name, family_id, member_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        spec.id,
        norm,
        spec.username,
        spec.defaultPasswordHash,
        spec.displayName,
        spec.familyId,
        spec.memberId,
      ]
    );
  }
}

/** Lấy danh sách thành viên của một gia đình (tối đa 5 người) */
export async function getFamilyMembersByFamilyId(
  familyId: string = DEFAULT_FAMILY_ID
): Promise<FamilyMember[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const all: FamilyMember[] = raw ? JSON.parse(raw) : [];
      const filtered = all.filter((m) => m.familyId === familyId);
      return filtered.length > 0 ? filtered.slice(0, MAX_FAMILY_MEMBERS) : getDefaultFamilyMembers(familyId);
    } catch {
      return getDefaultFamilyMembers(familyId);
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<FamilyMemberRow[]>(
      `SELECT * FROM family_members WHERE family_id = ? ORDER BY created_at ASC`,
      [familyId]
    );
    if (rows.length === 0) {
      return getDefaultFamilyMembers(familyId);
    }
    // Đảm bảo thứ tự ưu tiên T -> L -> các thành viên tiếp theo
    const mapped = rows.map(mapRowToFamilyMember);
    mapped.sort((a, b) => {
      const order = (id: string) => (id === 'T' ? 0 : id === 'L' ? 1 : 2);
      return order(a.id) - order(b.id);
    });
    return mapped.slice(0, MAX_FAMILY_MEMBERS);
  } catch (err) {
    console.error('[Auth] Failed to load family members:', err);
    return getDefaultFamilyMembers(familyId);
  }
}

/** Lấy thông tin Không gian Gia đình theo ID */
export async function getFamilyById(familyId: string = DEFAULT_FAMILY_ID): Promise<FamilySpace> {
  const fallback: FamilySpace = {
    id: DEFAULT_FAMILY_ID,
    name: DEFAULT_FAMILY_NAME,
    inviteCode: DEFAULT_FAMILY_INVITE_CODE,
    syncUrl: DEFAULT_GOOGLE_DRIVE_URL,
    createdAt: new Date().toISOString(),
  };

  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const list: FamilySpace[] = raw ? JSON.parse(raw) : [];
      return list.find((f) => f.id === familyId) || fallback;
    } catch {
      return fallback;
    }
  }

  try {
    const database = await getDb();
    const rows = await database.select<FamilyRow[]>(
      'SELECT * FROM families WHERE id = ? LIMIT 1',
      [familyId]
    );
    if (rows.length > 0) {
      return {
        id: rows[0].id,
        name: rows[0].name,
        inviteCode: rows[0].invite_code,
        syncUrl: rows[0].sync_url,
        createdAt: rows[0].created_at,
        updatedAt: rows[0].updated_at,
      };
    }
  } catch (err) {
    console.error('[Auth] Failed to get family by id:', err);
  }
  return fallback;
}

/** Lưu phiên đăng nhập và nạp danh sách thành viên gia đình vào ProfileStore */
async function activateAuthSession(session: AuthSession): Promise<AuthSession> {
  cachedAuthSession = session;
  const members = await getFamilyMembersByFamilyId(session.familyId);
  setActiveFamilyMembers(members);

  try {
    sessionStorage.setItem(AUTH_SESSION_TEMP_KEY, JSON.stringify(session));
    if (session.rememberMe) {
      localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }

  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      if (session.rememberMe) {
        await database.execute(
          `INSERT INTO auth_session
           (id, account_id, username, display_name, family_id, family_name, invite_code, member_id, mapped_person_id, remember_me, logged_in_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(id) DO UPDATE SET
             account_id = excluded.account_id,
             username = excluded.username,
             display_name = excluded.display_name,
             family_id = excluded.family_id,
             family_name = excluded.family_name,
             invite_code = excluded.invite_code,
             member_id = excluded.member_id,
             mapped_person_id = excluded.mapped_person_id,
             remember_me = excluded.remember_me,
             logged_in_at = excluded.logged_in_at`,
          [
            session.accountId,
            session.username,
            session.displayName,
            session.familyId,
            session.familyName,
            session.inviteCode,
            session.memberId,
            session.mappedPersonId,
            session.loggedInAt,
          ]
        );
      } else {
        await database.execute('DELETE FROM auth_session WHERE id = 1');
      }
    } catch (err) {
      console.warn('[Auth] Save session to SQLite warning:', err);
    }
  }

  return session;
}

/**
 * Đọc phiên đăng nhập hiện tại khi mở phần mềm.
 * Tự động nạp lại danh sách thành viên gia đình vào ProfileStore nếu đã đăng nhập.
 */
export async function getCurrentAuthSession(): Promise<AuthSession | null> {
  if (cachedAuthSession) {
    return cachedAuthSession;
  }

  // 1. Kiểm tra session tạm trong phiên mở app hiện tại
  try {
    const tempRaw = sessionStorage.getItem(AUTH_SESSION_TEMP_KEY);
    if (tempRaw) {
      const parsed = JSON.parse(tempRaw) as AuthSession;
      if (parsed && parsed.accountId) {
        cachedAuthSession = parsed;
        const members = await getFamilyMembersByFamilyId(parsed.familyId);
        setActiveFamilyMembers(members);
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  // 2. Kiểm tra phiên lưu tự động ("Nhớ tui") trong SQLite
  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      const rows = await database.select<AuthSessionRow[]>(
        'SELECT * FROM auth_session WHERE id = 1 LIMIT 1'
      );
      if (rows.length > 0 && rows[0].remember_me === 1) {
        const r = rows[0];
        const session: AuthSession = {
          accountId: r.account_id,
          username: r.username,
          displayName: r.display_name,
          familyId: r.family_id,
          familyName: r.family_name,
          inviteCode: r.invite_code,
          memberId: r.member_id,
          mappedPersonId: (r.mapped_person_id === 'L' ? 'L' : 'T') as PersonId,
          rememberMe: true,
          loggedInAt: r.logged_in_at,
        };
        cachedAuthSession = session;
        const members = await getFamilyMembersByFamilyId(session.familyId);
        setActiveFamilyMembers(members);
        return session;
      }
    } catch (err) {
      console.warn('[Auth] Read SQLite session warning:', err);
    }
  }

  // 3. Fallback localStorage
  try {
    const localRaw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as AuthSession;
      if (parsed && parsed.accountId && parsed.rememberMe) {
        cachedAuthSession = parsed;
        const members = await getFamilyMembersByFamilyId(parsed.familyId);
        setActiveFamilyMembers(members);
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/** Đăng xuất khỏi phiên hiện tại */
export async function logoutAuthSession(): Promise<void> {
  cachedAuthSession = null;
  try {
    sessionStorage.removeItem(AUTH_SESSION_TEMP_KEY);
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (isTauriRuntime()) {
    try {
      const database = await getDb();
      await database.execute('DELETE FROM auth_session WHERE id = 1');
    } catch {
      // ignore
    }
  }
  setActiveFamilyMembers(getDefaultFamilyMembers(DEFAULT_FAMILY_ID));
}

/**
 * Đăng nhập bằng Tên đăng nhập & Mật khẩu (hỗ trợ cả Local SQLite và Supabase Cloud).
 */
export async function loginWithCredentials(
  usernameInput: string,
  passwordInput: string,
  rememberMe: boolean
): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const usernameTrimmed = (usernameInput || '').trim();
  const norm = normalizeUsername(usernameTrimmed);
  if (!norm || !passwordInput) {
    throw new Error('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
  }

  let accountRow: AuthAccountRow | null = null;

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AuthAccountRow[]>(
      'SELECT * FROM auth_accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    if (rows.length > 0) {
      accountRow = rows[0];
    }
  } else {
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      const found = list.find((a) => a.usernameNorm === norm);
      if (found) {
        accountRow = {
          id: found.id,
          username_norm: found.usernameNorm,
          username: found.username,
          password_hash: found.passwordHash,
          display_name: found.displayName,
          family_id: found.familyId,
          member_id: found.memberId,
          created_at: found.createdAt,
        };
      }
    } catch {
      // ignore
    }
  }

  // Nếu chưa có trên máy cục bộ, thử tìm trên Supabase Cloud (Phương án A)
  if (!accountRow) {
    const remote = await fetchAccountFromSupabase(usernameTrimmed);
    if (remote) {
      const checkRemote = await verifyPassword(
        passwordInput,
        remote.account.username,
        remote.account.passwordHash
      );
      if (!checkRemote.valid) {
        throw new Error('Mật khẩu không chính xác.');
      }
      const upgradedHash = checkRemote.needsRehash
        ? await hashPassword(passwordInput, remote.account.username)
        : remote.account.passwordHash;
      await persistFamilyAndAccountLocally(remote.family, remote.members, {
        ...remote.account,
        passwordHash: upgradedHash,
      });
      accountRow = {
        id: remote.account.id,
        username_norm: normalizeUsername(remote.account.username),
        username: remote.account.username,
        password_hash: upgradedHash,
        display_name: remote.account.displayName,
        family_id: remote.account.familyId,
        member_id: remote.account.memberId,
        created_at: remote.account.createdAt,
      };
    }
  }

  if (!accountRow) {
    throw new Error('Tài khoản không tồn tại. Hãy kiểm tra lại tên đăng nhập (VD: Four hoặc Nyra).');
  }

  const checkLocal = await verifyPassword(
    passwordInput,
    accountRow.username,
    accountRow.password_hash
  );
  if (!checkLocal.valid) {
    throw new Error('Mật khẩu không chính xác.');
  }

  // Tự động nâng cấp hash cũ (SHA-256 1 vòng) sang PBKDF2-SHA256 100.000 vòng
  if (checkLocal.needsRehash) {
    const upgradedHash = await hashPassword(passwordInput, accountRow.username);
    accountRow.password_hash = upgradedHash;
    if (isTauriRuntime()) {
      const database = await getDb();
      await database
        .execute('UPDATE auth_accounts SET password_hash = ? WHERE id = ?', [
          upgradedHash,
          accountRow.id,
        ])
        .catch(() => {});
    } else {
      try {
        const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
        const accs: Array<AuthAccount & { usernameNorm: string; passwordHash: string }> = accsRaw
          ? JSON.parse(accsRaw)
          : [];
        const idx = accs.findIndex((a) => a.id === accountRow!.id);
        if (idx >= 0) {
          accs[idx].passwordHash = upgradedHash;
          localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
        }
      } catch {
        // ignore
      }
    }
  }

  const family = await getFamilyById(accountRow.family_id);
  const members = await getFamilyMembersByFamilyId(accountRow.family_id);
  const member =
    members.find((m) => m.id === accountRow!.member_id) ||
    members[0] || {
      ...DEFAULT_PROFILES.T,
      familyId: family.id,
      slotKey: 'T',
      role: 'owner' as FamilyMemberRole,
    };

  const mappedPersonId = resolveMemberPersonSlot(member.id, member.role, member.slotKey);

  const session: AuthSession = {
    accountId: accountRow.id,
    username: accountRow.username,
    displayName: member.name || accountRow.display_name,
    familyId: family.id,
    familyName: family.name,
    inviteCode: family.inviteCode,
    memberId: member.id,
    mappedPersonId,
    rememberMe,
    loggedInAt: new Date().toISOString(),
  };

  if (rememberMe) {
    saveRememberedAccount({
      username: accountRow.username,
      displayName: member.name || accountRow.display_name,
      avatar: member.avatar || '🐉',
      familyName: family.name,
      memberId: member.id,
      lastUsedAt: session.loggedInAt,
    });
  } else {
    removeRememberedAccount(accountRow.username);
  }

  // Đồng bộ ngầm thông tin gia đình lên Supabase nếu đã bật Phương án A
  void syncAuthBundleToSupabase({
    family,
    members,
    account: {
      id: accountRow.id,
      username: accountRow.username,
      displayName: accountRow.display_name,
      familyId: accountRow.family_id,
      memberId: accountRow.member_id,
      createdAt: accountRow.created_at,
      passwordHash: accountRow.password_hash,
    },
  });

  return activateAuthSession(session);
}

/** Lưu thông tin Gia đình + Thành viên + Tài khoản vào SQLite cục bộ */
async function persistFamilyAndAccountLocally(
  family: FamilySpace,
  members: FamilyMember[],
  account?: AuthAccount & { passwordHash: string }
): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      const fIdx = fams.findIndex((f) => f.id === family.id);
      if (fIdx >= 0) fams[fIdx] = family;
      else fams.push(family);
      localStorage.setItem(LOCAL_FAMILIES_FALLBACK_KEY, JSON.stringify(fams));

      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = (memsRaw ? JSON.parse(memsRaw) : []).filter(
        (m: FamilyMember) => m.familyId !== family.id
      );
      mems.push(...members.slice(0, MAX_FAMILY_MEMBERS));
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));

      if (account) {
        const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
        const accs: any[] = accsRaw ? JSON.parse(accsRaw) : [];
        const norm = normalizeUsername(account.username);
        const aIdx = accs.findIndex((a) => a.usernameNorm === norm);
        const item = { ...account, usernameNorm: norm };
        if (aIdx >= 0) accs[aIdx] = item;
        else accs.push(item);
        localStorage.setItem(LOCAL_ACCOUNTS_FALLBACK_KEY, JSON.stringify(accs));
      }
    } catch {
      // ignore
    }
    return;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO families (id, name, invite_code, sync_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       invite_code = excluded.invite_code,
       sync_url = excluded.sync_url,
       updated_at = datetime('now')`,
    [family.id, family.name, family.inviteCode, family.syncUrl || '', family.createdAt]
  );

  for (const m of members.slice(0, MAX_FAMILY_MEMBERS)) {
    await database.execute(
      `INSERT INTO family_members
       (id, family_id, slot_key, name, gender, solar_birth_date, birth_time_index, avatar, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(family_id, id) DO UPDATE SET
         slot_key = excluded.slot_key,
         name = excluded.name,
         gender = excluded.gender,
         solar_birth_date = excluded.solar_birth_date,
         birth_time_index = excluded.birth_time_index,
         avatar = excluded.avatar,
         role = excluded.role`,
      [
        m.id,
        family.id,
        m.slotKey,
        m.name,
        m.gender,
        m.solarBirthDate,
        m.birthTimeIndex,
        m.avatar,
        m.role,
      ]
    );
  }

  if (account) {
    await database.execute(
      `INSERT INTO auth_accounts
       (id, username_norm, username, password_hash, display_name, family_id, member_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(username_norm) DO UPDATE SET
         username = excluded.username,
         password_hash = excluded.password_hash,
         display_name = excluded.display_name,
         family_id = excluded.family_id,
         member_id = excluded.member_id`,
      [
        account.id,
        normalizeUsername(account.username),
        account.username,
        account.passwordHash,
        account.displayName,
        account.familyId,
        account.memberId,
        account.createdAt,
      ]
    );
  }
}

/**
 * Tạo Không gian Cặp đôi / Gia đình mới kèm tài khoản đăng nhập.
 */
export async function registerNewFamilyAndAccount(params: {
  familyName?: string;
  username: string;
  password: string;
  memberName: string;
  gender: '男' | '女';
  solarBirthDate?: string;
  birthTimeIndex: number;
  avatar: string;
  partnerName?: string;
  partnerGender?: '男' | '女';
  partnerBirthDate?: string;
  partnerBirthTimeIndex?: number;
  partnerAvatar?: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const username = params.username.trim();
  const norm = normalizeUsername(username);
  const usernameErr = validateUsername(username);
  if (usernameErr) {
    throw new Error(usernameErr);
  }
  if (!params.password || params.password.length < 6) {
    throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }

  const rawBirth = (params.solarBirthDate || '').trim();
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 05/01/2000).');
  }
  const finalBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  // Kiểm tra trùng tên đăng nhập trên cả SQLite và localStorage
  if (isTauriRuntime()) {
    const database = await getDb();
    const existing = await database.select<{ id: string }[]>(
      'SELECT id FROM auth_accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    if (existing.length > 0) {
      throw new Error(`Tên đăng nhập "${username}" đã được sử dụng.`);
    }
  } else {
    try {
      const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const accs: Array<{ usernameNorm?: string; username?: string }> = accsRaw
        ? JSON.parse(accsRaw)
        : [];
      if (accs.some((a) => normalizeUsername(a.usernameNorm || a.username || '') === norm)) {
        throw new Error(`Tên đăng nhập "${username}" đã được sử dụng.`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('đã được sử dụng')) throw err;
    }
  }

  const hasPartnerInput = params.partnerName !== undefined;
  const displayMemberName = params.memberName.trim() || username;
  const nowIso = new Date().toISOString();
  const familyId = `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inviteCode = generateInviteCode();
  const family: FamilySpace = {
    id: familyId,
    name:
      (params.familyName || '').trim() ||
      (hasPartnerInput ? `Gia đình ${displayMemberName}` : `Không gian của ${displayMemberName}`),
    inviteCode,
    syncUrl: '',
    createdAt: nowIso,
  };

  const memberT: FamilyMember = {
    id: 'T',
    familyId,
    slotKey: 'T',
    name: displayMemberName,
    gender: params.gender,
    solarBirthDate: finalBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🐉',
    role: 'owner',
    createdAt: nowIso,
  };

  const initialMembers: FamilyMember[] = [memberT];
  if (hasPartnerInput) {
    if (!params.partnerName || !params.partnerName.trim()) {
      throw new Error(
        'Vui lòng nhập tên Người yêu / Vợ / Chồng (hoặc bỏ tích nếu chưa nhập thông tin bạn đời).'
      );
    }
    const rawPartnerBirth = (params.partnerBirthDate || '').trim();
    if (rawPartnerBirth && !validateSolarBirthDate(rawPartnerBirth)) {
      throw new Error(
        'Ngày sinh của Người yêu / Vợ / Chồng không hợp lệ (định dạng chuẩn: dd/mm/yyyy).'
      );
    }
    const memberL: FamilyMember = {
      id: 'L',
      familyId,
      slotKey: 'L',
      name: params.partnerName.trim(),
      gender: params.partnerGender || (params.gender === '男' ? '女' : '男'),
      solarBirthDate: rawPartnerBirth ? normalizeSolarBirthDate(rawPartnerBirth) : '',
      birthTimeIndex:
        typeof params.partnerBirthTimeIndex === 'number' ? params.partnerBirthTimeIndex : 6,
      avatar: params.partnerAvatar || '🦋',
      role: 'partner',
      createdAt: nowIso,
    };
    initialMembers.push(memberL);
  }

  const passwordHash = await hashPassword(params.password, username);
  const account: AuthAccount & { passwordHash: string } = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    passwordHash,
    displayName: memberT.name,
    familyId,
    memberId: 'T',
    createdAt: nowIso,
  };

  await persistFamilyAndAccountLocally(family, initialMembers, account);
  void syncAuthBundleToSupabase({ family, members: initialMembers, account });

  return loginWithCredentials(username, params.password, params.rememberMe);
}

/**
 * Tham gia vào một Gia đình đã có bằng Mã Mời (Invite Code), kiểm tra giới hạn tối đa 5 thành viên.
 */
export async function joinFamilyWithInviteCode(params: {
  inviteCode: string;
  username: string;
  password: string;
  memberName: string;
  gender: '男' | '女';
  solarBirthDate?: string;
  birthTimeIndex: number;
  avatar: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  await seedDefaultFamilyAndAccounts();

  const code = params.inviteCode.trim().toUpperCase();
  const username = params.username.trim();
  const norm = normalizeUsername(username);
  if (!code) throw new Error('Vui lòng nhập Mã Gia Đình (VD: TL2000).');
  const usernameErr = validateUsername(username);
  if (usernameErr) throw new Error(usernameErr);
  if (!params.password || params.password.length < 6) {
    throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }

  const rawBirth = (params.solarBirthDate || '').trim();
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  const finalBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  let targetFamily: FamilySpace | null = null;
  let existingMembers: FamilyMember[] = [];

  if (isTauriRuntime()) {
    const database = await getDb();
    const accCheck = await database.select<{ id: string }[]>(
      'SELECT id FROM auth_accounts WHERE username_norm = ? LIMIT 1',
      [norm]
    );
    if (accCheck.length > 0) {
      throw new Error(`Tên đăng nhập "${username}" đã tồn tại.`);
    }

    const famRows = await database.select<FamilyRow[]>(
      'SELECT * FROM families WHERE UPPER(invite_code) = ? LIMIT 1',
      [code]
    );
    if (famRows.length > 0) {
      targetFamily = {
        id: famRows[0].id,
        name: famRows[0].name,
        inviteCode: famRows[0].invite_code,
        syncUrl: famRows[0].sync_url,
        createdAt: famRows[0].created_at,
      };
      existingMembers = await getFamilyMembersByFamilyId(targetFamily.id);
    }
  } else {
    try {
      const accsRaw = localStorage.getItem(LOCAL_ACCOUNTS_FALLBACK_KEY);
      const accs: Array<{ usernameNorm?: string; username?: string }> = accsRaw
        ? JSON.parse(accsRaw)
        : [];
      if (accs.some((a) => normalizeUsername(a.usernameNorm || a.username || '') === norm)) {
        throw new Error(`Tên đăng nhập "${username}" đã tồn tại.`);
      }
      const famsRaw = localStorage.getItem(LOCAL_FAMILIES_FALLBACK_KEY);
      const fams: FamilySpace[] = famsRaw ? JSON.parse(famsRaw) : [];
      const foundFam = fams.find((f) => (f.inviteCode || '').trim().toUpperCase() === code);
      if (foundFam) {
        targetFamily = foundFam;
        existingMembers = await getFamilyMembersByFamilyId(foundFam.id);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('đã tồn tại')) throw err;
    }
  }

  if (!targetFamily) {
    const remote = await fetchFamilyByInviteCodeFromSupabase(code);
    if (remote) {
      targetFamily = remote.family;
      existingMembers = remote.members;
    }
  }

  if (!targetFamily) {
    throw new Error(`Không tìm thấy Gia đình có mã mời "${code}".`);
  }

  if (existingMembers.length >= MAX_FAMILY_MEMBERS) {
    throw new Error(
      `Gia đình "${targetFamily.name}" đã đủ tối đa ${MAX_FAMILY_MEMBERS} thành viên.`
    );
  }

  const nextIndex = existingMembers.length + 1;
  const newMemberId =
    !existingMembers.some((m) => m.id === 'L')
      ? 'L'
      : `M${nextIndex}_${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

  const newMember: FamilyMember = {
    id: newMemberId,
    familyId: targetFamily.id,
    slotKey: newMemberId === 'L' ? 'L' : nextIndex % 2 === 0 ? 'L' : 'T',
    name: params.memberName.trim() || username,
    gender: params.gender,
    solarBirthDate: finalBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🌟',
    role: newMemberId === 'L' ? 'partner' : 'member',
    createdAt: new Date().toISOString(),
  };

  const passwordHash = await hashPassword(params.password, username);
  const account: AuthAccount & { passwordHash: string } = {
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    passwordHash,
    displayName: newMember.name,
    familyId: targetFamily.id,
    memberId: newMember.id,
    createdAt: new Date().toISOString(),
  };

  const updatedMembers = [...existingMembers, newMember].slice(0, MAX_FAMILY_MEMBERS);
  await persistFamilyAndAccountLocally(targetFamily, updatedMembers, account);
  void syncAuthBundleToSupabase({ family: targetFamily, members: updatedMembers, account });

  return loginWithCredentials(username, params.password, params.rememberMe);
}

/**
 * Thêm hoặc cập nhật một thành viên trong gia đình hiện tại (tối đa 5 thành viên).
 * Có thể tạo kèm tài khoản đăng nhập riêng cho thành viên đó.
 */
export async function upsertFamilyMemberInDb(params: {
  familyId: string;
  memberId?: string;
  name: string;
  gender: '男' | '女';
  solarBirthDate: string;
  birthTimeIndex: number;
  avatar: string;
  role?: FamilyMemberRole;
  slotKey?: 'T' | 'L';
  username?: string;
  password?: string;
  requireBirthDate?: boolean;
}): Promise<FamilyMember[]> {
  if (!params.name.trim()) {
    throw new Error('Vui lòng nhập tên thành viên.');
  }
  const rawBirth = (params.solarBirthDate || '').trim();
  if (params.requireBirthDate && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Vui lòng nhập ngày sinh Dương lịch hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  if (rawBirth && !validateSolarBirthDate(rawBirth)) {
    throw new Error('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy).');
  }
  const normalizedBirthDate = rawBirth ? normalizeSolarBirthDate(rawBirth) : '';

  const family = await getFamilyById(params.familyId);
  const current = await getFamilyMembersByFamilyId(params.familyId);
  const existingIdx = params.memberId
    ? current.findIndex((m) => m.id === params.memberId)
    : -1;

  if (existingIdx < 0 && current.length >= MAX_FAMILY_MEMBERS) {
    throw new Error(`Gia đình chỉ được phép có tối đa ${MAX_FAMILY_MEMBERS} thành viên.`);
  }

  const usedIds = new Set(current.map((m) => m.id));
  let targetId = params.memberId || '';
  if (!targetId) {
    for (const candidate of ['T', 'L', 'M3', 'M4', 'M5']) {
      if (!usedIds.has(candidate)) {
        targetId = candidate;
        break;
      }
    }
    if (!targetId) {
      targetId = `M_${Date.now().toString(36).toUpperCase()}`;
    }
  }

  const resolvedRole: FamilyMemberRole =
    params.role ||
    (existingIdx >= 0
      ? current[existingIdx].role
      : targetId === 'T'
      ? 'owner'
      : 'member');

  if (resolvedRole === 'partner') {
    const anotherPartner = current.find(
      (m) =>
        m.id !== targetId &&
        m.role === 'partner' &&
        !isPlaceholderPartnerMember(m)
    );
    if (anotherPartner) {
      throw new Error(
        `Gia đình đã có ${anotherPartner.name} giữ vai trò Người yêu / Vợ / Chồng. Hãy đổi vai trò thành viên cũ trước khi gán người mới.`
      );
    }
  }
  if (resolvedRole === 'owner') {
    const anotherOwner = current.find((m) => m.id !== targetId && m.role === 'owner');
    if (anotherOwner) {
      throw new Error(`Gia đình đã có ${anotherOwner.name} giữ vai trò Chủ hộ.`);
    }
  }

  const member: FamilyMember = {
    id: targetId,
    familyId: params.familyId,
    slotKey:
      params.slotKey ||
      (resolvedRole === 'partner' || targetId === 'L'
        ? 'L'
        : existingIdx >= 0
        ? current[existingIdx].slotKey
        : 'T'),
    name: params.name.trim(),
    gender: params.gender,
    solarBirthDate: normalizedBirthDate,
    birthTimeIndex: params.birthTimeIndex,
    avatar: params.avatar || '🌟',
    role: resolvedRole,
    createdAt: existingIdx >= 0 ? current[existingIdx].createdAt : new Date().toISOString(),
  };

  const nextList = [...current];
  if (existingIdx >= 0) {
    nextList[existingIdx] = member;
  } else {
    nextList.push(member);
  }

  let optionalAccount: (AuthAccount & { passwordHash: string }) | undefined;
  if (params.username && params.username.trim() && params.password && params.password.trim()) {
    const uname = params.username.trim();
    const passwordHash = await hashPassword(params.password, uname);
    optionalAccount = {
      id: `acc_${params.familyId}_${targetId.toLowerCase()}`,
      username: uname,
      passwordHash,
      displayName: member.name,
      familyId: params.familyId,
      memberId: targetId,
      createdAt: new Date().toISOString(),
    };
  }

  await persistFamilyAndAccountLocally(family, nextList, optionalAccount);
  setActiveFamilyMembers(nextList);

  if (cachedAuthSession && cachedAuthSession.memberId === targetId) {
    cachedAuthSession = {
      ...cachedAuthSession,
      displayName: member.name,
    };
  }

  void syncAuthBundleToSupabase({
    family,
    members: nextList,
    account: optionalAccount,
  });

  return nextList;
}

/** Xoá một thành viên khỏi gia đình (không cho xoá thành viên duy nhất hoặc tài khoản đang đăng nhập) */
export async function deleteFamilyMemberFromDb(
  familyId: string,
  memberId: string
): Promise<FamilyMember[]> {
  const current = await getFamilyMembersByFamilyId(familyId);
  if (current.length <= 1) {
    throw new Error('Không thể xoá thành viên duy nhất còn lại trong gia đình.');
  }
  if (
    cachedAuthSession &&
    cachedAuthSession.familyId === familyId &&
    cachedAuthSession.memberId === memberId
  ) {
    throw new Error('Không thể xoá hồ sơ của tài khoản đang đăng nhập.');
  }

  const nextList = current.filter((m) => m.id !== memberId);

  if (isTauriRuntime()) {
    const database = await getDb();
    await database.execute(
      'DELETE FROM family_members WHERE family_id = ? AND id = ?',
      [familyId, memberId]
    );
    await database.execute(
      'DELETE FROM auth_accounts WHERE family_id = ? AND member_id = ?',
      [familyId, memberId]
    );
  } else {
    try {
      const memsRaw = localStorage.getItem(LOCAL_MEMBERS_FALLBACK_KEY);
      const mems: FamilyMember[] = (memsRaw ? JSON.parse(memsRaw) : []).filter(
        (m: FamilyMember) => !(m.familyId === familyId && m.id === memberId)
      );
      localStorage.setItem(LOCAL_MEMBERS_FALLBACK_KEY, JSON.stringify(mems));
    } catch {
      // ignore
    }
  }

  setActiveFamilyMembers(nextList);
  const family = await getFamilyById(familyId);
  void syncAuthBundleToSupabase({ family, members: nextList });
  return nextList;
}

/** Đổi mật khẩu của tài khoản đang đăng nhập */
export async function changeCurrentAccountPassword(
  accountId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  if (!newPassword || newPassword.length < 4) {
    throw new Error('Mật khẩu mới phải có ít nhất 4 ký tự.');
  }

  if (isTauriRuntime()) {
    const database = await getDb();
    const rows = await database.select<AuthAccountRow[]>(
      'SELECT * FROM auth_accounts WHERE id = ? LIMIT 1',
      [accountId]
    );
    if (rows.length === 0) throw new Error('Không tìm thấy tài khoản.');
    const acc = rows[0];
    const checkOld = await verifyPassword(oldPassword, acc.username, acc.password_hash);
    if (!checkOld.valid) {
      throw new Error('Mật khẩu hiện tại không đúng.');
    }
    const newHash = await hashPassword(newPassword, acc.username);
    await database.execute(
      'UPDATE auth_accounts SET password_hash = ? WHERE id = ?',
      [newHash, accountId]
    );
  }
}

// ============================================================================
// Lịch Sử Trò Chuyện Chuyên Gia Tử Vi AI & Cache Nhật Vận AI (gemini-argon)
// ============================================================================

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
