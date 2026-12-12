// ============================================================================
// data/theme/custom_theme_fs.ts — Bọc các lệnh Rust `theme_fs.rs` (ảnh giao diện tuỳ biến)
// Ảnh lưu tại $APPCONFIG/custom-themes/<slot>.webp | <slot>.mobile.webp.
// Ngoài Tauri (vite dev trên trình duyệt) mọi hàm trả rỗng/null để UI ẩn nút nạp ảnh.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from '../../core/shared/runtime';
import type { ThemeAssetVariant, ThemeSlotId } from '../../core/theme/theme_slots';

/** Một tệp ảnh trong thư mục gói người dùng vừa chọn (chưa khớp ô — việc của TS) */
export interface PickedExternalFile {
  name: string;
  path: string;
  /** Nằm trong thư mục con `mobile/` của gói */
  inMobileDir: boolean;
  bytes: number;
}

/** Ảnh lẻ người dùng vừa chọn để đổi một ô */
export interface PickedSingleImage {
  name: string;
  path: string;
}

/** Thông tin ảnh tuỳ biến đã lưu; `mtimeMs` dùng làm khoá cache palette `slot@mtime` */
export interface CustomSlotMeta {
  slot: ThemeSlotId;
  variant: ThemeAssetVariant;
  mtimeMs: number;
  bytes: number;
}

/** Mở hộp chọn thư mục gói ảnh; null nếu huỷ hoặc không chạy trong Tauri */
export async function themePickFolder(): Promise<PickedExternalFile[] | null> {
  if (!isTauriRuntime()) return null;
  return invoke<PickedExternalFile[] | null>('theme_pick_folder');
}

/** Mở hộp chọn một ảnh; null nếu huỷ hoặc không chạy trong Tauri */
export async function themePickImage(): Promise<PickedSingleImage | null> {
  if (!isTauriRuntime()) return null;
  return invoke<PickedSingleImage | null>('theme_pick_image');
}

/** Đọc ảnh vừa chọn qua hộp thoại thành `data:` URI (Rust chỉ cho đọc đường dẫn đã chọn) */
export async function themeReadExternalDataUrl(path: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string>('theme_read_external_data_url', { path });
}

/** Ghi ảnh WEBP vào một ô — gửi raw body (nhị phân) kèm header x-slot / x-variant */
export async function themeWriteSlot(
  slot: ThemeSlotId,
  variant: ThemeAssetVariant,
  webpBytes: Uint8Array,
): Promise<CustomSlotMeta> {
  if (!isTauriRuntime()) {
    throw new Error('Chỉ lưu được ảnh giao diện trong ứng dụng desktop.');
  }
  return invoke<CustomSlotMeta>('theme_write_slot', webpBytes, {
    headers: { 'x-slot': slot, 'x-variant': variant },
  });
}

/** Đọc ảnh tuỳ biến của một ô thành `data:` URI; null nếu ô chưa tuỳ biến */
export async function themeReadSlotDataUrl(
  slot: ThemeSlotId,
  variant: ThemeAssetVariant = 'main',
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string | null>('theme_read_slot_data_url', { slot, variant });
}

/** Danh sách ô đã tuỳ biến (nguồn sự thật là tệp trên đĩa) */
export async function themeListSlots(): Promise<CustomSlotMeta[]> {
  if (!isTauriRuntime()) return [];
  return invoke<CustomSlotMeta[]>('theme_list_slots');
}

/** Bỏ tuỳ biến một ô; không truyền `variant` = xoá cả `main` và `mobile` */
export async function themeRemoveSlot(
  slot: ThemeSlotId,
  variant?: ThemeAssetVariant,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('theme_remove_slot', { slot, variant: variant ?? null });
}

/** Khôi phục mặc định: xoá toàn bộ thư mục custom-themes */
export async function themeResetAll(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('theme_reset_all');
}
