// ============================================================================
// theme/color.ts — Tiện ích màu thuần TS: sRGB ↔ tuyến tính ↔ OKLab/OKLCH,
// độ chói tương đối & tỷ lệ tương phản WCAG 2.x, trộn màu và kéo tương phản.
// Không import React, không chạm DOM.
// ============================================================================

/** Màu sRGB 8 bit/kênh: [R, G, B], mỗi kênh 0..255. */
export type Rgb = readonly [number, number, number];

/** Toạ độ OKLab (Björn Ottosson 2020): L 0..1, a/b xấp xỉ -0.4..0.4. */
export interface Oklab {
  L: number;
  a: number;
  b: number;
}

/** Toạ độ OKLCH: L 0..1, C (độ bão hoà) ≥ 0, h (sắc độ) 0..360°. */
export interface Oklch {
  L: number;
  C: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const clamp255 = (v: number): number => Math.round(clamp(v, 0, 255));

/** Chuẩn hoá về bộ 3 số nguyên 0..255. */
export function toRgb(r: number, g: number, b: number): Rgb {
  return [clamp255(r), clamp255(g), clamp255(b)] as const;
}

/** `[19, 23, 34]` → `'#131722'`. */
export function rgbToHex(rgb: Rgb): string {
  return (
    '#' +
    rgb
      .map((c) => clamp255(c).toString(16).padStart(2, '0'))
      .join('')
  );
}

/** `'#131722'` / `'#fff'` → `[19, 23, 34]`. Chuỗi sai định dạng → đen. */
export function hexToRgb(hex: string): Rgb {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0] as const;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

/** `[19, 23, 34]` → `'19 23 34'` — dạng kênh cách nhau bằng dấu cách cho
 *  Tailwind `rgb(var(--surface-card-rgb) / <alpha-value>)`. */
export function rgbChannelString(rgb: Rgb): string {
  return `${clamp255(rgb[0])} ${clamp255(rgb[1])} ${clamp255(rgb[2])}`;
}

/** Kênh sRGB 0..255 → giá trị tuyến tính 0..1 (công thức WCAG 2.x / sRGB IEC 61966-2-1):
 *  c = v/255; lin = c ≤ 0.04045 ? c/12.92 : ((c + 0.055)/1.055)^2.4 */
export function srgbChannelToLinear(v: number): number {
  const c = clamp(v, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Giá trị tuyến tính 0..1 → kênh sRGB 0..255 (nghịch đảo hàm trên, chưa làm tròn). */
export function linearToSrgbChannel(l: number): number {
  const v = l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
  return v * 255;
}

/** Độ chói tương đối WCAG: L = 0.2126·R + 0.7152·G + 0.0722·B (trên kênh tuyến tính). */
export function relativeLuminance(rgb: Rgb): number {
  return (
    0.2126 * srgbChannelToLinear(rgb[0]) +
    0.7152 * srgbChannelToLinear(rgb[1]) +
    0.0722 * srgbChannelToLinear(rgb[2])
  );
}

/** Tỷ lệ tương phản WCAG: (L_sáng + 0.05) / (L_tối + 0.05), từ 1 đến 21.
 *  AA chữ thường ≥ 4.5; chữ lớn / biểu tượng ≥ 3.0. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** Trộn `fg` phủ lên `bg` với độ đặc `alpha` (0..1) theo cách trình duyệt tổ hợp
 *  màu trong không gian sRGB: kết quả = fg·α + bg·(1 − α). */
export function blendRgb(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  const a = clamp(alpha, 0, 1);
  return toRgb(
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
  );
}

// ---------------------------------------------------------------------------
// OKLab / OKLCH (ma trận chuẩn của Björn Ottosson)
// ---------------------------------------------------------------------------

function linearRgbToOklab(r: number, g: number, b: number): Oklab {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function oklabToLinearRgb(lab: Oklab): [number, number, number] {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function rgbToOklab(rgb: Rgb): Oklab {
  return linearRgbToOklab(
    srgbChannelToLinear(rgb[0]),
    srgbChannelToLinear(rgb[1]),
    srgbChannelToLinear(rgb[2]),
  );
}

/** OKLab → sRGB (kẹp kênh vào 0..255; dùng `oklchToRgb` nếu cần giữ sắc độ khi ngoài gam). */
export function oklabToRgb(lab: Oklab): Rgb {
  const [r, g, b] = oklabToLinearRgb(lab);
  return toRgb(
    linearToSrgbChannel(clamp(r, 0, 1)),
    linearToSrgbChannel(clamp(g, 0, 1)),
    linearToSrgbChannel(clamp(b, 0, 1)),
  );
}

export function oklabToOklch(lab: Oklab): Oklch {
  const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L: lab.L, C, h };
}

export function oklchToOklab(lch: Oklch): Oklab {
  const rad = (lch.h * Math.PI) / 180;
  return { L: lch.L, a: lch.C * Math.cos(rad), b: lch.C * Math.sin(rad) };
}

export function rgbToOklch(rgb: Rgb): Oklch {
  return oklabToOklch(rgbToOklab(rgb));
}

const inGamut = (lin: [number, number, number]): boolean =>
  lin.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** OKLCH → sRGB, giữ nguyên L và sắc độ h; nếu ngoài gam sRGB thì giảm dần độ bão hoà C
 *  (tìm nhị phân 20 vòng) cho tới khi vừa gam — tránh lệch màu khi kẹp kênh thô. */
export function oklchToRgb(lch: Oklch): Rgb {
  const L = clamp(lch.L, 0, 1);
  const first = oklabToLinearRgb(oklchToOklab({ L, C: lch.C, h: lch.h }));
  if (inGamut(first)) return oklabToRgb(oklchToOklab({ L, C: lch.C, h: lch.h }));
  let lo = 0;
  let hi = Math.max(0, lch.C);
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklabToLinearRgb(oklchToOklab({ L, C: mid, h: lch.h })))) lo = mid;
    else hi = mid;
  }
  return oklabToRgb(oklchToOklab({ L, C: lo, h: lch.h }));
}

/** Khoảng cách Euclid trong OKLab (ΔE_ok); ≥ 0.08 coi là hai màu phân biệt rõ. */
export function oklabDistance(a: Rgb, b: Rgb): number {
  const p = rgbToOklab(a);
  const q = rgbToOklab(b);
  return Math.sqrt((p.L - q.L) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2);
}

/** Tương phản nhỏ nhất của `fg` so với một hoặc nhiều nền. */
export function minContrastAgainst(fg: Rgb, bg: Rgb | readonly Rgb[]): number {
  const list = isRgbList(bg) ? bg : [bg as Rgb];
  let min = Infinity;
  for (const b of list) min = Math.min(min, contrastRatio(fg, b));
  return list.length === 0 ? 21 : min;
}

function isRgbList(v: Rgb | readonly Rgb[]): v is readonly Rgb[] {
  return v.length === 0 || Array.isArray(v[0]);
}

/** Kéo độ sáng OKLCH của `color` (giữ sắc độ) theo bước 0.02 cho tới khi tương phản
 *  với MỌI nền trong `bg` ≥ `min`. Hướng kéo: nền tối (độ chói lớn nhất < 0.18) → làm sáng,
 *  ngược lại → làm tối. Không đạt thì trả cực trị trắng/đen tốt hơn. */
export function ensureContrast(color: Rgb, bg: Rgb | readonly Rgb[], min = 4.5): Rgb {
  const list: readonly Rgb[] = isRgbList(bg) ? bg : [bg as Rgb];
  if (list.length === 0 || minContrastAgainst(color, list) >= min) return color;
  const maxBgLum = Math.max(...list.map(relativeLuminance));
  const lighten = maxBgLum < 0.18;
  const lch = rgbToOklch(color);
  for (let step = 1; step <= 50; step++) {
    const L = clamp(lch.L + (lighten ? 0.02 : -0.02) * step, 0, 1);
    const candidate = oklchToRgb({ L, C: lch.C, h: lch.h });
    if (minContrastAgainst(candidate, list) >= min) return candidate;
    if (L === 0 || L === 1) break;
  }
  const white: Rgb = [255, 255, 255];
  const black: Rgb = [0, 0, 0];
  return minContrastAgainst(white, list) >= minContrastAgainst(black, list) ? white : black;
}
