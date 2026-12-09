// ============================================================================
// db/backup_cleanup.ts — Dọn tệp sao lưu SQLite cũ trong AppConfig
// Tách khỏi backup_service.ts để init.ts gọi được mà không tạo import vòng
// (backup_service → init → backup_service).
// ============================================================================

import { BaseDirectory, exists, readDir, remove } from '@tauri-apps/plugin-fs';

/** Tệp sao lưu tạm sinh ra khi nhập DB (đổi tên DB cũ thành tệp này) */
export const BAK_FILE = 'lnc4tl.db.bak';
/** Tuỳ chọn thư mục gốc AppConfig cho các lệnh plugin-fs */
export const APPCFG = { baseDir: BaseDirectory.AppConfig };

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
