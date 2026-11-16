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
} from '../core/types';
import {
  mergeTransactionLists,
  mergeGoldLogEntries,
  resolveTransactionType,
} from '../core/expense_engine';
import { getMorningCycleKey } from './morning_news';
import { buildNatalMonthlyReading, type NatalAiReadingPayload } from './natal_ai_readings';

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

    // Bổ sung cột type cho bảng transactions cũ nếu chưa có
    await database
      .execute("ALTER TABLE transactions ADD COLUMN type TEXT DEFAULT 'expense'")
      .catch(() => {});

    // Tạo bảng gold_vault quản lý Kho Vàng Dự Trữ Chung (T & L)
    await database.execute(`
      CREATE TABLE IF NOT EXISTS gold_vault (
        id TEXT PRIMARY KEY,
        solar_date TEXT NOT NULL,
        action TEXT NOT NULL DEFAULT 'buy',
        gold_chi REAL NOT NULL DEFAULT 0,
        brand TEXT DEFAULT '',
        note TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    await database.execute('CREATE INDEX IF NOT EXISTS idx_events_date ON events(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(solar_date)');
    await database.execute('CREATE INDEX IF NOT EXISTS idx_gv_date ON gold_vault(solar_date)');

    // Đồng bộ tự động các giao dịch mua vàng (gold_chi > 0) đã có trong transactions sang gold_vault
    await database
      .execute(`
        INSERT OR IGNORE INTO gold_vault (id, solar_date, action, gold_chi, brand, note, created_at)
        SELECT 'gv_' || id, solar_date, 'buy', gold_chi, 'Vàng Nhẫn 9999', note, created_at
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

    // Tự động kiểm tra đồng bộ Cloud Drive theo chu kỳ 07:00 sáng
    await autoSyncExpensesOnMorningCycle().catch((err) => {
      console.warn('[DB] Auto cloud sync skipped:', err);
    });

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

/**
 * Lấy tất cả sự kiện.
 */
export async function getEvents(): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events ORDER BY solar_date ASC'
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events:', error);
    return [];
  }
}

/**
 * Lấy sự kiện theo ngày dương lịch (YYYY-MM-DD).
 */
export async function getEventsByDate(solarDate: string): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const rows = await database.select<EventRow[]>(
      'SELECT * FROM events WHERE solar_date = ? ORDER BY created_at ASC',
      [solarDate]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by date:', error);
    return [];
  }
}

/**
 * Lấy sự kiện theo tháng (YYYY-MM-%).
 */
export async function getEventsByMonth(year: number, month: number): Promise<CalendarEvent[]> {
  try {
    const database = await getDb();
    const monthStr = String(month).padStart(2, '0');
    const start = `${year}-${monthStr}-01`;
    const nextStart = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const rows = await database.select<EventRow[]>(
      `SELECT * FROM events
       WHERE (solar_date >= ? AND solar_date < ?) OR (is_recurring = 1 AND substr(solar_date, 6, 2) = ?)
       ORDER BY substr(solar_date, 9, 2) ASC`,
      [start, nextStart, monthStr]
    );
    return rows.map(mapRowToEvent);
  } catch (error) {
    console.error('[DB] Failed to get events by month:', error);
    return [];
  }
}

/**
 * Thêm sự kiện mới. Trả về ID của sự kiện vừa tạo.
 */
export async function addEvent(event: CalendarEvent): Promise<number> {
  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO events (title, description, solar_date, type, is_recurring, person_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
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
 * Cập nhật sự kiện theo ID.
 */
export async function updateEvent(event: CalendarEvent): Promise<void> {
  try {
    const database = await getDb();
    await database.execute(
      `UPDATE events
       SET title = ?, description = ?, solar_date = ?, type = ?, is_recurring = ?, person_id = ?
       WHERE id = ?`,
      [
        event.title,
        event.description,
        event.solarDate,
        event.type,
        event.isRecurring ? 1 : 0,
        event.personId,
        event.id,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update event:', error);
    throw error;
  }
}

/**
 * Xóa sự kiện theo ID.
 */
export async function deleteEvent(id: number): Promise<void> {
  try {
    const database = await getDb();
    await database.execute('DELETE FROM events WHERE id = ?', [id]);
  } catch (error) {
    console.error('[DB] Failed to delete event:', error);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Journals CRUD
// ---------------------------------------------------------------------------

/**
 * Lấy tất cả nhật ký.
 */
export async function getJournals(): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals ORDER BY solar_date DESC'
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals:', error);
    return [];
  }
}

/**
 * Lấy nhật ký theo ngày dương lịch (YYYY-MM-DD).
 */
export async function getJournalsByDate(solarDate: string): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE solar_date = ? ORDER BY created_at ASC',
      [solarDate]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by date:', error);
    return [];
  }
}

/**
 * Lấy nhật ký theo tháng (YYYY-MM-%).
 */
export async function getJournalsByMonth(year: number, month: number): Promise<JournalEntry[]> {
  try {
    const database = await getDb();
    const monthStr = String(month).padStart(2, '0');
    const pattern = `${year}-${monthStr}-%`;
    const rows = await database.select<JournalRow[]>(
      'SELECT * FROM journals WHERE solar_date LIKE ? ORDER BY solar_date ASC',
      [pattern]
    );
    return rows.map(mapRowToJournal);
  } catch (error) {
    console.error('[DB] Failed to get journals by month:', error);
    return [];
  }
}

/**
 * Thêm nhật ký mới. Trả về ID của nhật ký vừa tạo.
 */
export async function addJournal(entry: JournalEntry): Promise<number> {
  try {
    const database = await getDb();
    const result = await database.execute(
      `INSERT INTO journals (solar_date, content, mood, tags, person_id)
       VALUES (?, ?, ?, ?, ?)`,
      [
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
 * Cập nhật nhật ký theo ID.
 */
export async function updateJournal(entry: JournalEntry): Promise<void> {
  try {
    const database = await getDb();
    await database.execute(
      `UPDATE journals
       SET solar_date = ?, content = ?, mood = ?, tags = ?, person_id = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        entry.solarDate,
        entry.content,
        entry.mood,
        entry.tags,
        entry.personId,
        entry.id,
      ]
    );
  } catch (error) {
    console.error('[DB] Failed to update journal:', error);
    throw error;
  }
}

/**
 * Xóa nhật ký theo ID.
 */
export async function deleteJournal(id: number): Promise<void> {
  try {
    const database = await getDb();
    await database.execute('DELETE FROM journals WHERE id = ?', [id]);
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

/** Xuất DB ra file người dùng chọn. Trả về false nếu huỷ. */
export async function exportDatabase(): Promise<boolean> {
  const target = await save({
    defaultPath: `lnc4tl-${new Date().toISOString().slice(0, 10)}.db`,
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite'] }],
  });
  if (!target) return false;
  // VACUUM INTO yêu cầu file đích chưa tồn tại
  if (await exists(target)) await remove(target);
  const database = await getDb();
  await database.execute('VACUUM INTO ?', [target]);
  return true;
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

  // Đóng kết nối chính trước khi thay file
  await closeMainDb();
  for (const ext of ['-wal', '-shm']) {
    if (await exists(DB_FILE + ext, APPCFG)) await remove(DB_FILE + ext, APPCFG);
  }
  if (await exists(BAK_FILE, APPCFG)) await remove(BAK_FILE, APPCFG);
  await rename(DB_FILE, BAK_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
  await rename(IMPORT_FILE, DB_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });

  try {
    await initDatabase();
  } catch (err) {
    // Mở lại thất bại → khôi phục bản cũ
    await closeMainDb();
    await remove(DB_FILE, APPCFG).catch(() => {});
    await rename(BAK_FILE, DB_FILE, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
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

/** Lấy chủ sở hữu thiết bị này (T hoặc L) tự động qua mã MAC card mạng vật lý */
export async function getDeviceOwner(): Promise<PersonId> {
  if (isTauriRuntime()) {
    try {
      const owner = await invoke<string>('get_device_owner');
      if (owner === 'L' || owner === 'T') {
        return owner;
      }
    } catch (err) {
      console.warn('[Device] Failed to get device owner via IPC:', err);
    }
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
    const raw = localStorage.getItem(DELETED_TX_IDS_KEY);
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
  localStorage.setItem(DELETED_TX_IDS_KEY, JSON.stringify(Array.from(set)));
}

function mergeDeletedTxIds(remoteDeletedIds: string[]): Set<string> {
  const set = new Set(getDeletedTxIds());
  for (const id of remoteDeletedIds) {
    if (id) set.add(id);
  }
  localStorage.setItem(DELETED_TX_IDS_KEY, JSON.stringify(Array.from(set)));
  return set;
}

/** Đọc cấu hình thư mục đồng bộ Cloud hiện tại (mặc định trỏ về link Google Drive của bạn) */
export function getCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_SYNC_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
      let path = (parsed.folderPath ?? '').trim() || DEFAULT_GOOGLE_DRIVE_URL;
      // Tự động nâng cấp nếu đang lưu link xem web cũ
      if (path === GOOGLE_DRIVE_FOLDER_BROWSER_URL) {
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
    folderPath: DEFAULT_GOOGLE_DRIVE_URL,
    isWebUrl: true,
    lastSyncCycle: '',
    lastSyncTime: 'Google Drive Web API',
  };
}

/** Lưu cấu hình thư mục / link Google Drive đồng bộ Cloud */
export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  const isWeb = cfg.folderPath.startsWith('http://') || cfg.folderPath.startsWith('https://');
  localStorage.setItem(
    CLOUD_SYNC_CFG_KEY,
    JSON.stringify({
      ...cfg,
      folderPath: cfg.folderPath.trim(),
      isWebUrl: isWeb,
    })
  );
}

/** Cập nhật đường dẫn / link Google Drive và lưu lại */
export function setCloudSyncFolderOrUrl(pathOrUrl: string): CloudSyncConfig {
  const trimmed = (pathOrUrl || '').trim() || DEFAULT_GOOGLE_DRIVE_URL;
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

/** Lấy toàn bộ giao dịch từ SQLite (hoặc fallback trình duyệt) */
export async function getAllTransactions(): Promise<TransactionRecord[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_TX_FALLBACK_KEY);
      return raw ? (JSON.parse(raw) as TransactionRecord[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions ORDER BY solar_date DESC, created_at DESC'
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get all transactions:', err);
    return [];
  }
}

/** Lấy các giao dịch trong một tháng cụ thể (YYYY-MM) */
export async function getTransactionsByMonth(
  year: number,
  month: number
): Promise<TransactionRecord[]> {
  const monthPrefix = `${year}-${pad2(month)}-`;
  if (!isTauriRuntime()) {
    const all = await getAllTransactions();
    return all.filter((t) => t.solarDate.startsWith(monthPrefix));
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions WHERE solar_date LIKE ? ORDER BY solar_date DESC, created_at DESC',
      [`${monthPrefix}%`]
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get transactions by month:', err);
    return [];
  }
}

/** Thêm mới hoặc cập nhật một giao dịch thu / chi */
export async function upsertTransaction(
  txInput: Omit<TransactionRecord, 'id'> & { id?: string }
): Promise<TransactionRecord> {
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
    localStorage.setItem(LOCAL_TX_FALLBACK_KEY, JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO transactions (id, solar_date, person_id, type, category_id, amount, gold_chi, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       solar_date = excluded.solar_date,
       person_id = excluded.person_id,
       type = excluded.type,
       category_id = excluded.category_id,
       amount = excluded.amount,
       gold_chi = excluded.gold_chi,
       note = excluded.note,
       updated_at = excluded.updated_at`,
    [
      record.id,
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

  // Nếu là giao dịch mua vàng 9999 (goldChi > 0) thì tự động ghi nhận vào Kho Vàng Dự Trữ Chung
  if (record.goldChi > 0) {
    await database
      .execute(
        `INSERT INTO gold_vault (id, solar_date, action, gold_chi, brand, note, created_at)
         VALUES (?, ?, 'buy', ?, 'Vàng Nhẫn 9999', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           solar_date = excluded.solar_date,
           gold_chi = excluded.gold_chi,
           note = excluded.note`,
        [`gv_${record.id}`, record.solarDate, record.goldChi, record.note, record.createdAt]
      )
      .catch(() => {});
  }

  // Tự động đẩy bản cập nhật ra thư mục Cloud nếu đã cấu hình
  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch((e) =>
      console.warn('[CloudSync] Auto export warning:', e)
    );
  }

  return record;
}

/** Lấy toàn bộ nhật ký biến động Kho Vàng Dự Trữ Chung (T & L) */
export async function getGoldVaultLogs(): Promise<GoldLogEntry[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(LOCAL_GOLD_FALLBACK_KEY);
      return raw ? (JSON.parse(raw) as GoldLogEntry[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<GoldVaultRow[]>(
      'SELECT * FROM gold_vault ORDER BY solar_date DESC, created_at DESC'
    );
    return rows.map(mapRowToGoldLog);
  } catch (err) {
    console.error('[DB] Failed to get gold_vault logs:', err);
    return [];
  }
}

/** Thêm bản ghi mới vào Kho Vàng Dự Trữ Chung (Mua vào hoặc Bán ra) */
export async function addGoldVaultLog(
  entryInput: Omit<GoldLogEntry, 'id'>
): Promise<GoldLogEntry> {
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
    localStorage.setItem(LOCAL_GOLD_FALLBACK_KEY, JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO gold_vault (id, solar_date, action, gold_chi, brand, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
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

/** Xóa một giao dịch theo ID */
export async function deleteTransaction(id: string): Promise<void> {
  addDeletedTxId(id);

  if (!isTauriRuntime()) {
    const list = (await getAllTransactions()).filter((t) => t.id !== id);
    localStorage.setItem(LOCAL_TX_FALLBACK_KEY, JSON.stringify(list));
    return;
  }

  const database = await getDb();
  await database.execute('DELETE FROM transactions WHERE id = ?', [id]);
  await database.execute('DELETE FROM gold_vault WHERE id = ?', [`gv_${id}`]).catch(() => {});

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
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Mã nguồn Đồng bộ Tự động Lưu Nhật Các (LNC4TL) qua Google Drive
const FOLDER_ID = "17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2";

function doGet(e) {
  return handleSync(null);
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
    {}
  );

  var allTxExisting = (existingT.transactions || []).concat(existingL.transactions || []);
  var allTxIncoming = incoming && Array.isArray(incoming.transactions) ? incoming.transactions : [];
  var mergedAllTx = mergeById(allTxExisting, allTxIncoming, delMap);

  var nowIso = new Date().toISOString();
  var cycleKey = (incoming && incoming.cycleKey) || nowIso.slice(0, 10);

  // Đọc hoặc cập nhật thông tin phiên bản phần mềm (Auto-Update)
  var versionInfo = readJsonFile(folder, "app_version.json") || {
    latestVersion: "0.1.0",
    downloadUrl: "https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing",
    changelog: "Phiên bản khởi tạo Lưu Nhật Các"
  };

  if (incoming && incoming.action === "publish_update" && incoming.versionInfo) {
    versionInfo = incoming.versionInfo;
    writeJsonFile(folder, "app_version.json", versionInfo);
  }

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

  if (incoming && incoming.action !== "check_update") {
    writeJsonFile(folder, "transactions_T.json", payloadT);
    writeJsonFile(folder, "transactions_L.json", payloadL);
  }

  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, data: { T: payloadT, L: payloadL }, versionInfo: versionInfo })
  ).setMimeType(ContentService.MimeType.JSON);
}`;

/** Lưu dữ liệu đã hợp nhất (giao dịch + kho vàng + danh sách xóa) vào SQLite cục bộ */
async function saveMergedDataToLocalDb(
  mergedAll: TransactionRecord[],
  mergedGold: GoldLogEntry[],
  deletedSet: Set<string>
): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.setItem(LOCAL_TX_FALLBACK_KEY, JSON.stringify(mergedAll));
    localStorage.setItem(LOCAL_GOLD_FALLBACK_KEY, JSON.stringify(mergedGold));
    return;
  }

  const database = await getDb();

  for (const gv of mergedGold) {
    await database.execute(
      `INSERT OR IGNORE INTO gold_vault (id, solar_date, action, gold_chi, brand, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        gv.id,
        gv.solarDate,
        gv.action,
        gv.goldChi,
        gv.brand || 'Vàng Nhẫn 9999',
        gv.note || '',
        gv.createdAt ?? new Date().toISOString(),
      ]
    );
  }

  for (const delId of deletedSet) {
    await database.execute('DELETE FROM transactions WHERE id = ?', [delId]);
  }

  for (const tx of mergedAll) {
    const txType = resolveTransactionType(tx);
    await database.execute(
      `INSERT INTO transactions (id, solar_date, person_id, type, category_id, amount, gold_chi, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         solar_date = excluded.solar_date,
         person_id = excluded.person_id,
         type = excluded.type,
         category_id = excluded.category_id,
         amount = excluded.amount,
         gold_chi = excluded.gold_chi,
         note = excluded.note,
         updated_at = excluded.updated_at`,
      [
        tx.id,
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
