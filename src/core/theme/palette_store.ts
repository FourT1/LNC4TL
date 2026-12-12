// ============================================================================
// theme/palette_store.ts — Chọn palette cho tháng đang xem: ô tuỳ biến (cache theo
// `slot@mtime`) → palette mặc định tính trước (default_palettes.json) → FALLBACK_PALETTE.
// ============================================================================
import type { Rgb } from './color';
import type { Palette } from './palette';
import { FALLBACK_PALETTE } from './theme_tokens';
import { formatMonthKey, monthSlot, type MonthKey, type ThemeSlotId } from './theme_slots';

/** Lược đồ `src/data/theme/default_palettes.json` (sinh bởi `npm run themes:build`). */
export interface DefaultPalettesFile {
  version: 1;
  months: Partial<Record<MonthKey, Palette>>;
}

/** Cache palette ô tuỳ biến: khoá `${slot}@${mtimeMs}`. */
export type CustomPaletteCache = Record<string, Palette>;

export const EMPTY_DEFAULT_PALETTES: DefaultPalettesFile = { version: 1, months: {} };

export function paletteCacheKey(slot: ThemeSlotId, mtimeMs: number): string {
  return `${slot}@${Math.round(mtimeMs)}`;
}

function isRgb(v: unknown): v is Rgb {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((c) => typeof c === 'number' && Number.isFinite(c) && c >= 0 && c <= 255)
  );
}

/** Kiểm tra cấu trúc một palette đọc từ JSON / localStorage. */
export function isPalette(v: unknown): v is Palette {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return (
    Array.isArray(p.swatches) &&
    p.swatches.length === 4 &&
    p.swatches.every(isRgb) &&
    typeof p.dominantHue === 'number' &&
    Number.isFinite(p.dominantHue) &&
    isRgb(p.lightest) &&
    isRgb(p.darkest)
  );
}

/** Chuẩn hoá dữ liệu JSON thô (import tĩnh có kiểu lỏng) → `DefaultPalettesFile`; bỏ mục hỏng. */
export function normalizeDefaultPalettes(raw: unknown): DefaultPalettesFile {
  if (!raw || typeof raw !== 'object') return EMPTY_DEFAULT_PALETTES;
  const months = (raw as { months?: unknown }).months;
  if (!months || typeof months !== 'object') return EMPTY_DEFAULT_PALETTES;
  const out: Partial<Record<MonthKey, Palette>> = {};
  for (const [k, v] of Object.entries(months as Record<string, unknown>)) {
    if (/^(0[1-9]|1[0-2])$/.test(k) && isPalette(v)) out[k as MonthKey] = v;
  }
  return { version: 1, months: out };
}

/**
 * Palette cho tháng `month0` (0..11):
 * 1. Nếu tháng có ảnh tuỳ biến (`customMtimeMs`) và cache đúng `slot@mtime` → dùng cache.
 * 2. Không thì palette mặc định của tháng (kể cả khi ảnh tuỳ biến đang chờ trích lại màu).
 * 3. Cuối cùng `FALLBACK_PALETTE` (token Obsidian hiện tại).
 */
export function pickMonthPalette(
  month0: number,
  defaults: DefaultPalettesFile,
  customCache: CustomPaletteCache,
  customMtimeMs?: number,
): Palette {
  if (customMtimeMs !== undefined) {
    const cached = customCache[paletteCacheKey(monthSlot(month0), customMtimeMs)];
    if (cached && isPalette(cached)) return cached;
  }
  return defaults.months[formatMonthKey(month0)] ?? FALLBACK_PALETTE;
}
