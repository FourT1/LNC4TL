// ============================================================================
// theme/theme_tokens.ts — Palette ảnh tháng → bộ token CSS (bề mặt, accent, độ đặc thẻ)
// kèm khoá tương phản WCAG AA (≥ 4.5:1) cho trường hợp xấu nhất: thẻ bán đặc phủ lên
// vùng sáng nhất / tối nhất của ảnh nền ở mọi độ rõ nền 0.15..0.80.
// Chỉ trả dữ liệu; việc gắn lên <html> do ThemeProvider (React) đảm nhận.
// ============================================================================
import {
  blendRgb,
  contrastRatio,
  ensureContrast,
  hexToRgb,
  oklchToRgb,
  rgbChannelString,
  rgbToHex,
  rgbToOklch,
  type Rgb,
} from './color';
import type { Palette } from './palette';

export type ThemeMode = 'dark' | 'light';
export type AccentChoice = { kind: 'auto' } | { kind: 'swatch'; index: 0 | 1 | 2 | 3 };

export interface ThemeTokenOptions {
  mode: ThemeMode;
  accent: AccentChoice;
  /** Độ rõ ảnh nền 0.15..0.80 (mặc định 0.45). */
  bgOpacity: number;
}

export interface ContrastCheck {
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  min: number;
  pass: boolean;
}

export interface ContrastReport {
  passesAA: boolean;
  /** Tương phản nhỏ nhất của các màu chữ chuẩn trên `.card` / `.card-glass` (trường hợp xấu nhất). */
  minTextContrast: number;
  /** Tương phản nhỏ nhất của chữ accent (`--accent-fg-rgb`) trên các bề mặt. */
  accentOnCardContrast: number;
  /** Tương phản chữ trên nút accent (`--on-accent-rgb` trên `--accent-rgb`). */
  onAccentContrast: number;
  adjustedCardAlpha: number;
  adjustedCardGlassAlpha: number;
  details: ContrastCheck[];
}

export interface ThemeTokens {
  mode: ThemeMode;
  /** Map biến CSS → giá trị, gắn thẳng lên `document.documentElement.style`. */
  cssVars: Record<string, string>;
  accentRgb: Rgb;
  accentFgRgb: Rgb;
  onAccentRgb: Rgb;
  surfaceCanvasRgb: Rgb;
  surfaceRailRgb: Rgb;
  surfaceCardRgb: Rgb;
  surfaceElevatedRgb: Rgb;
  cardAlpha: number;
  cardGlassAlpha: number;
  backdropOpacity: number;
  contrast: ContrastReport;
}

/** Phần token không gồm báo cáo tương phản (đầu vào của `auditContrast`). */
export type ThemeTokenCore = Omit<ThemeTokens, 'contrast'>;

/** Ngưỡng AA cho chữ thường. */
export const AA_TEXT_MIN = 4.5;
/** Ngưỡng AA cho thành phần giao diện không phải chữ (viền tab, thanh chỉ báo). */
export const AA_UI_MIN = 3;
export const BG_OPACITY_MIN = 0.15;
export const BG_OPACITY_MAX = 0.8;
export const DEFAULT_BG_OPACITY = 0.45;
/** Độ đặc khởi điểm của `.card` (trùng giá trị hiện tại `rgba(19,23,34,0.9)`). */
export const CARD_ALPHA_BASE = 0.9;
/** Độ đặc khởi điểm của `.card-glass` (thẻ bán đặc 84–88% trên Hero). */
export const CARD_GLASS_ALPHA_BASE = 0.86;
/** Trần độ đặc khi phải nâng để đạt AA. */
export const CARD_ALPHA_MAX = 0.97;

/** Mực tối / giấy sáng cho chữ đặt trên nút accent. */
const INK: Rgb = hexToRgb('#0b0d12');
const PAPER: Rgb = hexToRgb('#f8fafc');

/** Màu chữ đang hard-code trong UI chế độ Tối (Tailwind slate-200, slate-400, white). */
const DARK_TEXT_COLORS: readonly { label: string; rgb: Rgb }[] = [
  { label: 'text-slate-200', rgb: hexToRgb('#e2e8f0') },
  { label: 'text-slate-400', rgb: hexToRgb('#94a3b8') },
  { label: 'text-white', rgb: hexToRgb('#ffffff') },
];
/** Màu chữ dự kiến cho chế độ Sáng (để dành — CH1 "Sắp có"). */
const LIGHT_TEXT_COLORS: readonly { label: string; rgb: Rgb }[] = [
  { label: 'text-slate-800', rgb: hexToRgb('#1e293b') },
  { label: 'text-slate-600', rgb: hexToRgb('#475569') },
  { label: 'text-slate-900', rgb: hexToRgb('#0f172a') },
];

/** Độ sáng OKLCH của 4 tầng bề mặt. Tối: canvas 0.14 / rail 0.16 / card 0.18 / elevated 0.22;
 *  Sáng: canvas 0.97 / rail 0.95 / card 0.99 / elevated 1.0. */
const SURFACE_L: Record<ThemeMode, { canvas: number; rail: number; card: number; elevated: number }> = {
  dark: { canvas: 0.14, rail: 0.16, card: 0.18, elevated: 0.22 },
  light: { canvas: 0.97, rail: 0.95, card: 0.99, elevated: 1.0 },
};

/** Token Obsidian hiện tại của app — dùng nguyên văn khi palette là FALLBACK (CH4). */
const FALLBACK_SURFACES = {
  canvas: hexToRgb('#090b10'),
  rail: hexToRgb('#0e1118'),
  card: hexToRgb('#131722'),
  elevated: hexToRgb('#191f2e'),
};

/** Palette dự phòng khi trích màu lỗi hoặc chưa có dữ liệu (CH4): accent vàng `#fbbf24`
 *  như hiện tại; lightest/darkest lấy cực trị trắng/đen để kiểm tương phản thận trọng nhất. */
export const FALLBACK_PALETTE: Palette = {
  swatches: [hexToRgb('#fbbf24'), hexToRgb('#fb7185'), hexToRgb('#38bdf8'), hexToRgb('#34d399')],
  dominantHue: Math.round(rgbToOklch(FALLBACK_SURFACES.card).h * 10) / 10,
  lightest: [255, 255, 255],
  darkest: [0, 0, 0],
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const round2 = (v: number): number => Math.round(v * 100) / 100;

export function clampBgOpacity(v: number): number {
  return Number.isFinite(v) ? clamp(v, BG_OPACITY_MIN, BG_OPACITY_MAX) : DEFAULT_BG_OPACITY;
}

function textColorsFor(mode: ThemeMode) {
  return mode === 'dark' ? DARK_TEXT_COLORS : LIGHT_TEXT_COLORS;
}

/** Các nền xấu nhất dưới thẻ: vùng sáng nhất & tối nhất của ảnh trộn lên canvas ở
 *  độ rõ 0.15, độ rõ hiện tại và 0.80 (tương phản đơn điệu theo độ rõ nên kiểm 2 đầu là đủ). */
function worstBackdrops(palette: Palette, canvas: Rgb, bgOpacity: number): Rgb[] {
  const ops = Array.from(new Set([BG_OPACITY_MIN, clampBgOpacity(bgOpacity), BG_OPACITY_MAX]));
  const out: Rgb[] = [];
  for (const op of ops) {
    out.push(blendRgb(palette.lightest, canvas, op));
    out.push(blendRgb(palette.darkest, canvas, op));
  }
  return out;
}

/** Màu thực tế của thẻ (`surface` với độ đặc `alpha`) phủ lên từng nền xấu nhất. */
function effectiveSurfaces(surface: Rgb, backdrops: readonly Rgb[], alpha: number): Rgb[] {
  return backdrops.map((b) => blendRgb(surface, b, alpha));
}

/** Độ đặc nhỏ nhất (bước 0.01, từ `start` tới 0.97) để mọi màu chữ đạt AA trên mọi nền. */
function findPassingAlpha(
  surface: Rgb,
  backdrops: readonly Rgb[],
  start: number,
  texts: readonly { rgb: Rgb }[],
): number | null {
  for (let a = start; a <= CARD_ALPHA_MAX + 1e-9; a = round2(a + 0.01)) {
    const eff = effectiveSurfaces(surface, backdrops, a);
    const ok = texts.every((t) => eff.every((bg) => contrastRatio(t.rgb, bg) >= AA_TEXT_MIN));
    if (ok) return round2(a);
  }
  return null;
}

function pickAccentBase(palette: Palette, choice: AccentChoice): Rgb {
  // `auto` = swatch điểm cao nhất (phổ biến × có sắc).
  return choice.kind === 'swatch' ? palette.swatches[choice.index] : palette.swatches[0];
}

/**
 * Sinh token theme từ palette ảnh tháng.
 * - Bề mặt: OKLCH giữ sắc độ trội, độ bão hoà = 25% độ bão hoà swatch đầu, kẹp 0.015–0.04.
 * - `.card` (0.90) / `.card-glass` (0.86): nâng độ đặc tối đa 0.97, rồi hạ dần L của card
 *   (bước 0.01, tối đa 8 bước) nếu vẫn chưa đạt AA — KHÔNG đổi màu chữ.
 * - Accent: swatch chọn; `--accent-rgb` ≥ 3:1 với card/rail (viền, chỉ báo);
 *   `--accent-fg-rgb` ≥ 4.5:1 với mọi bề mặt; `--on-accent-rgb` = mực/giấy tương phản cao hơn,
 *   kéo L accent nếu cần để đạt 4.5:1.
 */
export function buildThemeTokens(palette: Palette, opts: ThemeTokenOptions): ThemeTokens {
  const mode = opts.mode;
  const bgOpacity = clampBgOpacity(opts.bgOpacity);
  const texts = textColorsFor(mode);
  const useFallbackSurfaces = palette === FALLBACK_PALETTE && mode === 'dark';

  const hue = palette.dominantHue;
  const chroma = clamp(rgbToOklch(palette.swatches[0]).C * 0.25, 0.015, 0.04);
  const L = SURFACE_L[mode];
  const surface = (l: number): Rgb => oklchToRgb({ L: l, C: chroma, h: hue });

  const canvas = useFallbackSurfaces ? FALLBACK_SURFACES.canvas : surface(L.canvas);
  const rail = useFallbackSurfaces ? FALLBACK_SURFACES.rail : surface(L.rail);
  const elevated = useFallbackSurfaces ? FALLBACK_SURFACES.elevated : surface(L.elevated);
  const backdrops = worstBackdrops(palette, canvas, bgOpacity);

  // Tìm độ đặc thẻ đạt AA; chưa đạt thì hạ (Tối) / nâng (Sáng) L của card từng bước.
  const baseCard = useFallbackSurfaces ? FALLBACK_SURFACES.card : surface(L.card);
  const baseCardLch = rgbToOklch(baseCard);
  let card = baseCard;
  let cardAlpha: number | null = null;
  let cardGlassAlpha: number | null = null;
  for (let k = 0; k <= 8; k++) {
    const l =
      mode === 'dark'
        ? Math.max(0.08, baseCardLch.L - 0.01 * k)
        : Math.min(1, baseCardLch.L + 0.005 * k);
    card = k === 0 ? baseCard : oklchToRgb({ L: l, C: baseCardLch.C, h: baseCardLch.h });
    cardAlpha = findPassingAlpha(card, backdrops, CARD_ALPHA_BASE, texts);
    cardGlassAlpha = findPassingAlpha(card, backdrops, CARD_GLASS_ALPHA_BASE, texts);
    if (cardAlpha !== null && cardGlassAlpha !== null) break;
  }
  const finalCardAlpha = cardAlpha ?? CARD_ALPHA_MAX;
  const finalGlassAlpha = cardGlassAlpha ?? CARD_ALPHA_MAX;

  // Accent.
  const allSurfaces: Rgb[] = [
    ...effectiveSurfaces(card, backdrops, finalCardAlpha),
    ...effectiveSurfaces(card, backdrops, finalGlassAlpha),
    card,
    rail,
    elevated,
    canvas,
  ];
  const accentBase = pickAccentBase(palette, opts.accent);
  let accentRgb = ensureContrast(accentBase, [card, rail], AA_UI_MIN);
  const accentFgRgb = ensureContrast(accentBase, allSurfaces, AA_TEXT_MIN);
  let onAccentRgb = contrastRatio(INK, accentRgb) >= contrastRatio(PAPER, accentRgb) ? INK : PAPER;
  if (contrastRatio(onAccentRgb, accentRgb) < AA_TEXT_MIN) {
    accentRgb = ensureContrast(accentRgb, [onAccentRgb], AA_TEXT_MIN);
    onAccentRgb = contrastRatio(INK, accentRgb) >= contrastRatio(PAPER, accentRgb) ? INK : PAPER;
  }

  const cssVars: Record<string, string> = {
    '--surface-canvas-rgb': rgbChannelString(canvas),
    '--surface-rail-rgb': rgbChannelString(rail),
    '--surface-card-rgb': rgbChannelString(card),
    '--surface-elevated-rgb': rgbChannelString(elevated),
    '--accent-rgb': rgbChannelString(accentRgb),
    '--accent-fg-rgb': rgbChannelString(accentFgRgb),
    '--on-accent-rgb': rgbChannelString(onAccentRgb),
    '--backdrop-opacity': String(round2(bgOpacity)),
    '--card-alpha': String(finalCardAlpha),
    '--card-glass-alpha': String(finalGlassAlpha),
    '--surface-canvas': rgbToHex(canvas),
    '--surface-rail': rgbToHex(rail),
    '--surface-card': rgbToHex(card),
    '--surface-elevated': rgbToHex(elevated),
    '--color-bg-primary': rgbToHex(canvas),
    '--color-bg-secondary': rgbToHex(rail),
    '--color-bg-card': rgbToHex(card),
  };

  const core: ThemeTokenCore = {
    mode,
    cssVars,
    accentRgb,
    accentFgRgb,
    onAccentRgb,
    surfaceCanvasRgb: canvas,
    surfaceRailRgb: rail,
    surfaceCardRgb: card,
    surfaceElevatedRgb: elevated,
    cardAlpha: finalCardAlpha,
    cardGlassAlpha: finalGlassAlpha,
    backdropOpacity: round2(bgOpacity),
  };
  return { ...core, contrast: auditContrast(core, palette) };
}

/**
 * Kiểm lại tương phản của một bộ token (không chỉnh sửa gì): với mỗi màu chữ chuẩn, lấy
 * nền xấu nhất của `.card` và `.card-glass`; thêm chữ accent trên mọi bề mặt và chữ trên nút accent.
 */
export function auditContrast(tokens: ThemeTokenCore, palette: Palette): ContrastReport {
  const backdrops = worstBackdrops(palette, tokens.surfaceCanvasRgb, tokens.backdropOpacity);
  const cardEff = effectiveSurfaces(tokens.surfaceCardRgb, backdrops, tokens.cardAlpha);
  const glassEff = effectiveSurfaces(tokens.surfaceCardRgb, backdrops, tokens.cardGlassAlpha);
  const details: ContrastCheck[] = [];

  const worst = (fg: Rgb, bgs: readonly Rgb[]): { bg: Rgb; ratio: number } => {
    let best = { bg: bgs[0], ratio: Infinity };
    for (const bg of bgs) {
      const r = contrastRatio(fg, bg);
      if (r < best.ratio) best = { bg, ratio: r };
    }
    return best;
  };
  const push = (label: string, fg: Rgb, bgs: readonly Rgb[], min: number): number => {
    const w = worst(fg, bgs);
    const ratio = Math.round(w.ratio * 100) / 100;
    details.push({ label, fg: rgbToHex(fg), bg: rgbToHex(w.bg), ratio, min, pass: w.ratio >= min });
    return w.ratio;
  };

  let minText = Infinity;
  for (const t of textColorsFor(tokens.mode)) {
    minText = Math.min(minText, push(`${t.label} / card`, t.rgb, cardEff, AA_TEXT_MIN));
    minText = Math.min(minText, push(`${t.label} / card-glass`, t.rgb, glassEff, AA_TEXT_MIN));
  }
  const solid = [
    tokens.surfaceCardRgb,
    tokens.surfaceRailRgb,
    tokens.surfaceElevatedRgb,
    tokens.surfaceCanvasRgb,
  ];
  const accentOnCard = push('accent-fg / surfaces', tokens.accentFgRgb, [...cardEff, ...glassEff, ...solid], AA_TEXT_MIN);
  const onAccent = push('on-accent / accent', tokens.onAccentRgb, [tokens.accentRgb], AA_TEXT_MIN);
  push('accent / card+rail (UI)', tokens.accentRgb, [tokens.surfaceCardRgb, tokens.surfaceRailRgb], AA_UI_MIN);

  return {
    passesAA: details.every((d) => d.pass),
    minTextContrast: Math.round(minText * 100) / 100,
    accentOnCardContrast: Math.round(accentOnCard * 100) / 100,
    onAccentContrast: Math.round(onAccent * 100) / 100,
    adjustedCardAlpha: tokens.cardAlpha,
    adjustedCardGlassAlpha: tokens.cardGlassAlpha,
    details,
  };
}
