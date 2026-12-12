// ============================================================================
// theme/theme_config.ts — Cấu hình giao diện theo thiết bị (localStorage), theo tiền lệ
// `lnc4tl:<tên>_vN` của src/core/ai/gateway_config.ts. Không đồng bộ Supabase vì ảnh
// tuỳ biến nằm trên đĩa máy này. Danh sách ô đã tuỳ biến KHÔNG lưu ở đây — lấy từ
// `theme_list_slots()` (tệp thật) để không lệch trạng thái.
// ============================================================================
import type { Palette } from './palette';
import { isPalette, paletteCacheKey, type CustomPaletteCache } from './palette_store';
import { isThemeSlotId, type ThemeSlotId } from './theme_slots';
import {
  clampBgOpacity,
  DEFAULT_BG_OPACITY,
  type AccentChoice,
  type ThemeMode,
} from './theme_tokens';

export interface ThemeConfigV1 {
  version: 1;
  /** Mặc định 'dark'; 'light' để dành (CH1 — "Sắp có"). */
  mode: ThemeMode;
  /** Độ rõ ảnh nền 0.15..0.80, mặc định 0.45 (áp chung tháng + linh vật — CH3). */
  bgOpacity: number;
  accent: AccentChoice;
}

export const THEME_CONFIG_STORAGE_KEY = 'lnc4tl:theme_config_v1';
export const THEME_PALETTE_CACHE_KEY = 'lnc4tl:theme_palette_cache_v1';

export const DEFAULT_THEME_CONFIG: ThemeConfigV1 = {
  version: 1,
  mode: 'dark',
  bgOpacity: DEFAULT_BG_OPACITY,
  accent: { kind: 'auto' },
};

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function sanitizeAccent(v: unknown): AccentChoice {
  if (v && typeof v === 'object') {
    const a = v as { kind?: unknown; index?: unknown };
    if (a.kind === 'swatch' && (a.index === 0 || a.index === 1 || a.index === 2 || a.index === 3)) {
      return { kind: 'swatch', index: a.index };
    }
  }
  return { kind: 'auto' };
}

/** Chuẩn hoá dữ liệu thô (có thể hỏng / phiên bản cũ) về `ThemeConfigV1` hợp lệ. */
export function sanitizeThemeConfig(raw: unknown): ThemeConfigV1 {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_THEME_CONFIG };
  const r = raw as Record<string, unknown>;
  return {
    version: 1,
    mode: r.mode === 'light' ? 'light' : 'dark',
    bgOpacity:
      typeof r.bgOpacity === 'number' ? clampBgOpacity(r.bgOpacity) : DEFAULT_BG_OPACITY,
    accent: sanitizeAccent(r.accent),
  };
}

export function loadThemeConfig(): ThemeConfigV1 {
  const s = storage();
  if (!s) return { ...DEFAULT_THEME_CONFIG };
  try {
    const raw = s.getItem(THEME_CONFIG_STORAGE_KEY);
    return raw ? sanitizeThemeConfig(JSON.parse(raw)) : { ...DEFAULT_THEME_CONFIG };
  } catch {
    return { ...DEFAULT_THEME_CONFIG };
  }
}

export function saveThemeConfig(config: ThemeConfigV1): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(THEME_CONFIG_STORAGE_KEY, JSON.stringify(sanitizeThemeConfig(config)));
  } catch {
    // Hết dung lượng / bị chặn → bỏ qua êm, cấu hình vẫn giữ trong bộ nhớ phiên.
  }
}

/** Đọc cache palette ô tuỳ biến; bỏ mục hỏng. */
export function loadCustomPaletteCache(): CustomPaletteCache {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(THEME_PALETTE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: CustomPaletteCache = {};
    for (const [k, v] of Object.entries(parsed ?? {})) {
      const slot = k.split('@')[0];
      if (isThemeSlotId(slot) && isPalette(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function writeCache(cache: CustomPaletteCache): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(THEME_PALETTE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Bỏ qua êm: palette sẽ được trích lại ở lần sau.
  }
}

/** Ghi palette cho `slot@mtimeMs`, đồng thời xoá các mục cũ của cùng slot (mtime khác). */
export function saveCustomPaletteCacheEntry(
  slot: ThemeSlotId,
  mtimeMs: number,
  palette: Palette,
): void {
  const cache = loadCustomPaletteCache();
  for (const k of Object.keys(cache)) {
    if (k.startsWith(`${slot}@`)) delete cache[k];
  }
  cache[paletteCacheKey(slot, mtimeMs)] = palette;
  writeCache(cache);
}

/** Xoá cache palette của một slot (khi "Bỏ tuỳ biến" ô đó). */
export function removeCustomPaletteCacheForSlot(slot: ThemeSlotId): void {
  const cache = loadCustomPaletteCache();
  let changed = false;
  for (const k of Object.keys(cache)) {
    if (k.startsWith(`${slot}@`)) {
      delete cache[k];
      changed = true;
    }
  }
  if (changed) writeCache(cache);
}

/** Xoá toàn bộ cache palette (khi "Khôi phục mặc định"). */
export function clearCustomPaletteCache(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(THEME_PALETTE_CACHE_KEY);
  } catch {
    // Bỏ qua êm.
  }
}
