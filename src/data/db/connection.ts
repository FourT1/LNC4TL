// ============================================================================
// db/connection.ts — Kết nối SQLite đơn thể, IPC Tauri và trạng thái phiên cá nhân
// ============================================================================

import Database from '@tauri-apps/plugin-sql';
import type { AuthSession } from '../../core/types';
import { isTauriRuntime } from '../../core/shared/runtime';

// Giữ re-export cho các module cũ đang import từ './connection' / barrel db.ts
export { pad2 } from '../../core/shared/date_format';
export { isTauriRuntime, openExternalUrl } from '../../core/shared/runtime';

let dbPromise: Promise<Database> | null = null;
let cachedAuthSession: AuthSession | null = null;

/** Lấy kết nối SQLite chính (tạo một lần duy nhất) */
export async function getDb(): Promise<Database> {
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

/** Đóng kết nối SQLite chính (phục vụ quá trình thay thế file khi Import DB) */
export async function closeMainDb(): Promise<void> {
  const p = dbPromise;
  dbPromise = null;
  if (p) await (await p).close().catch(() => {});
}

/** Lấy nhanh phiên đăng nhập đang được cache trong bộ nhớ */
export function getActiveAuthSessionSync(): AuthSession | null {
  return cachedAuthSession;
}

/** Cập nhật cache phiên đăng nhập trong bộ nhớ (nội bộ giữa các repo) */
export function setCachedAuthSession(session: AuthSession | null): void {
  cachedAuthSession = session;
}

/** Lấy accountId của phiên đăng nhập hiện tại (`null` nếu chưa đăng nhập) */
export function getCurrentAccountId(): string | null {
  return cachedAuthSession?.accountId || null;
}

/** Sinh khóa localStorage cách ly theo tài khoản cá nhân */
export function accountScopedKey(
  baseKey: string,
  accountId: string | null = getCurrentAccountId()
): string {
  return accountId ? `${baseKey}:${accountId}` : baseKey;
}
