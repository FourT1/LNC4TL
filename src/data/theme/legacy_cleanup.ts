// ============================================================================
// data/theme/legacy_cleanup.ts — Dọn dữ liệu giao diện cũ MỘT LẦN khi lên bản 0.3.0.
// Từ 0.3.0 app chỉ còn giao diện Sáng + nền Trống đồng, nên các thứ sau không còn dùng:
//  - thiết lập cũ trong localStorage (chế độ Tối, độ rõ ảnh nền, màu nhấn, kiểu nền, cache palette);
//  - ảnh THÁNG tuỳ biến trong thư mục custom-themes (ảnh linh vật tuỳ biến được GIỮ).
// Chỉ ghi dấu "đã dọn" khi mọi bước thành công, để lần mở sau thử lại nếu lỗi.
// ============================================================================
import type { ThemeSlotId } from '../../core/theme/theme_slots';
import { themeListSlots, themeRemoveSlot } from './custom_theme_fs';

const DONE_KEY = 'lnc4tl:theme_cleanup_030';
/** Khoá localStorage của các bản ≤ 0.2.1. */
const LEGACY_KEYS = ['lnc4tl:theme_config_v1', 'lnc4tl:theme_palette_cache_v1', 'lnc4tl.chartBackdrop'];

let started = false;

export async function runLegacyThemeCleanup(): Promise<void> {
  if (started) return;
  started = true;
  try {
    if (localStorage.getItem(DONE_KEY) === '1') return;
    for (const key of LEGACY_KEYS) localStorage.removeItem(key);
    const slots = await themeListSlots();
    const monthSlots = new Set<ThemeSlotId>(slots.filter((m) => m.slot.startsWith('month-')).map((m) => m.slot));
    // Không truyền variant → xoá cả bản main và mobile của ô tháng đó
    for (const slot of monthSlots) await themeRemoveSlot(slot);
    localStorage.setItem(DONE_KEY, '1');
  } catch (err) {
    started = false;
    console.error('[Theme] Dọn dữ liệu giao diện cũ thất bại, sẽ thử lại lần mở sau:', err);
  }
}
