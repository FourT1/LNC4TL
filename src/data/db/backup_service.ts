// ============================================================================
// db/backup_service.ts — Xuất / Nhập file SQLite an toàn (Chỉ dành cho Admin)
// ============================================================================

import Database from '@tauri-apps/plugin-sql';
import { open, save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, exists, readDir, remove, rename } from '@tauri-apps/plugin-fs';
import { closeMainDb, getActiveAuthSessionSync, getDb } from './connection';
import { initDatabase } from './init';

const DB_FILE = 'lnc4tl.db';
const IMPORT_FILE = 'lnc4tl.import.db';
const BAK_FILE = 'lnc4tl.db.bak';
const APPCFG = { baseDir: BaseDirectory.AppConfig };

const REQUIRED_SCHEMA: Record<string, string[]> = {
  profiles_cache: [
    'user_id',
    'email',
    'display_name',
    'gender',
    'solar_birth_date',
    'birth_time_index',
    'avatar',
    'role',
    'created_at',
    'updated_at',
  ],
  events: [
    'id',
    'account_id',
    'client_id',
    'title',
    'description',
    'solar_date',
    'type',
    'is_recurring',
    'created_at',
  ],
  journals: [
    'id',
    'account_id',
    'client_id',
    'solar_date',
    'content',
    'mood',
    'tags',
    'created_at',
    'updated_at',
  ],
};

function requireAdminBackupPrivilege(): void {
  if (getActiveAuthSessionSync()?.role !== 'admin') {
    throw new Error(
      'Chỉ tài khoản Quản trị viên (Admin) mới có quyền sao lưu hoặc khôi phục cơ sở dữ liệu cục bộ.'
    );
  }
}

/**
 * Dọn sạch các tệp sao lưu SQLite cũ (`lnc4tl.backup-*.db`, `lnc4tl.db.bak`) trong AppConfig.
 * Bọc try/catch an toàn để không làm gián đoạn khởi tạo DB nếu thiếu quyền đọc thư mục.
 */
export async function cleanupLegacyBackupFiles(): Promise<void> {
  try {
    if (await exists(BAK_FILE, APPCFG)) {
      await remove(BAK_FILE, APPCFG).catch(() => {});
    }
  } catch {
    // ignore
  }

  try {
    const entries = await readDir('', APPCFG);
    for (const entry of entries) {
      const name = entry.name || '';
      if (/^lnc4tl\.backup-.*\.db(?:\.tmp)?$/i.test(name)) {
        await remove(name, APPCFG).catch(() => {});
      }
    }
  } catch {
    // Bỏ qua êm nếu capability fs:allow-read-dir không được cấp
  }
}

/** Xuất DB an toàn ra file người dùng chọn (chỉ cho phép tài khoản `role === 'admin'`). */
export async function exportDatabase(): Promise<boolean> {
  requireAdminBackupPrivilege();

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

/** Nhập DB từ file (chỉ cho phép tài khoản `role === 'admin'`). Trả về false nếu huỷ. */
export async function importDatabase(): Promise<boolean> {
  requireAdminBackupPrivilege();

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

  await closeMainDb();
  for (const ext of ['-wal', '-shm']) {
    if (await exists(DB_FILE + ext, APPCFG)) await remove(DB_FILE + ext, APPCFG);
  }
  if (await exists(BAK_FILE, APPCFG)) await remove(BAK_FILE, APPCFG);
  await rename(DB_FILE, BAK_FILE, {
    oldPathBaseDir: BaseDirectory.AppConfig,
    newPathBaseDir: BaseDirectory.AppConfig,
  });

  try {
    await rename(IMPORT_FILE, DB_FILE, {
      oldPathBaseDir: BaseDirectory.AppConfig,
      newPathBaseDir: BaseDirectory.AppConfig,
    });
    await initDatabase();
  } catch (err) {
    await closeMainDb();
    await remove(DB_FILE, APPCFG).catch(() => {});
    if (await exists(BAK_FILE, APPCFG)) {
      await rename(BAK_FILE, DB_FILE, {
        oldPathBaseDir: BaseDirectory.AppConfig,
        newPathBaseDir: BaseDirectory.AppConfig,
      });
    }
    await initDatabase();
    throw err;
  }
  return true;
}
