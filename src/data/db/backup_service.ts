// ============================================================================
// db/backup_service.ts — Xuất / Nhập file SQLite an toàn trong AppConfig
// ============================================================================

import { appConfigDir, join } from '@tauri-apps/api/path';
import Database from '@tauri-apps/plugin-sql';
import { open, save } from '@tauri-apps/plugin-dialog';
import { BaseDirectory, copyFile, exists, remove, rename } from '@tauri-apps/plugin-fs';
import { closeMainDb, getDb } from './connection';
import { initDatabase } from './init';

const DB_FILE = 'lnc4tl.db';
const IMPORT_FILE = 'lnc4tl.import.db';
const BAK_FILE = 'lnc4tl.db.bak';
const APPCFG = { baseDir: BaseDirectory.AppConfig };

const REQUIRED_SCHEMA: Record<string, string[]> = {
  events: ['id', 'title', 'description', 'solar_date', 'type', 'is_recurring', 'person_id', 'created_at'],
  journals: ['id', 'solar_date', 'content', 'mood', 'tags', 'person_id', 'created_at', 'updated_at'],
};

/**
 * Sao lưu cục bộ file SQLite trong thư mục AppConfig (không mở hộp thoại)
 * trước khi chạy migration phá huỷ như DROP TABLE.
 * Ưu tiên `VACUUM INTO` để có bản chụp nhất quán kể cả khi bật WAL;
 * nếu thất bại thì checkpoint WAL rồi sao chép file tạm và đổi tên nguyên tử.
 */
export async function createLocalBackupBeforeMigration(
  tag: string,
  existingDb?: Database
): Promise<string> {
  const safeTag = tag.replace(/[^a-zA-Z0-9_-]/g, '_');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = `lnc4tl.backup-${safeTag}-${stamp}.db`;
  const tmpFile = `${backupFile}.tmp`;
  const database = existingDb ?? (await getDb());

  // Thử 1: VACUUM INTO ra tệp tạm trong AppConfig (nhất quán với WAL, không cần đóng kết nối)
  try {
    const dir = await appConfigDir();
    const tmpAbsPath = await join(dir, tmpFile);
    if (await exists(tmpFile, APPCFG)) await remove(tmpFile, APPCFG);
    await database.execute('VACUUM INTO ?', [tmpAbsPath]);
    if (!(await exists(tmpFile, APPCFG))) {
      throw new Error('Không tìm thấy tệp sao lưu tạm sau VACUUM INTO.');
    }
    await rename(tmpFile, backupFile, {
      oldPathBaseDir: BaseDirectory.AppConfig,
      newPathBaseDir: BaseDirectory.AppConfig,
    });
    return backupFile;
  } catch (vacuumErr) {
    await remove(tmpFile, APPCFG).catch(() => {});
    console.warn('[DB Backup] VACUUM INTO thất bại, chuyển sang copyFile dự phòng:', vacuumErr);
  }

  // Thử 2: Checkpoint WAL rồi copyFile trực tiếp trong AppConfig
  if (!(await exists(DB_FILE, APPCFG))) {
    throw new Error(`Không tìm thấy tệp cơ sở dữ liệu ${DB_FILE} trong AppConfig để sao lưu.`);
  }
  await database.execute('PRAGMA wal_checkpoint(TRUNCATE)').catch(() => {});
  try {
    if (await exists(tmpFile, APPCFG)) await remove(tmpFile, APPCFG);
    await copyFile(DB_FILE, tmpFile, {
      fromPathBaseDir: BaseDirectory.AppConfig,
      toPathBaseDir: BaseDirectory.AppConfig,
    });
    if (!(await exists(tmpFile, APPCFG))) {
      throw new Error('Không tìm thấy tệp sao lưu tạm sau copyFile.');
    }
    await rename(tmpFile, backupFile, {
      oldPathBaseDir: BaseDirectory.AppConfig,
      newPathBaseDir: BaseDirectory.AppConfig,
    });
    return backupFile;
  } catch (copyErr) {
    await remove(tmpFile, APPCFG).catch(() => {});
    throw copyErr;
  }
}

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
