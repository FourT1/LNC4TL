// ============================================================================
// theme/palette.ts — Trích bảng màu chủ đạo từ điểm ảnh RGBA (thuần TS, không DOM).
// Đầu vào: ảnh đã hạ cỡ ≤ 64 px cạnh dài (≈ 4096 điểm ảnh, < 5 ms).
// Thuật toán: lượng tử 5 bit/kênh → median-cut tất định 8 hộp → chấm điểm OKLab
// → chọn tham lam 4 swatch phân biệt rõ.
// ============================================================================
import {
  oklabDistance,
  oklchToRgb,
  relativeLuminance,
  rgbToOklch,
  toRgb,
  type Rgb,
} from './color';

export interface Palette {
  /** 4 hạt màu nhấn cho người dùng chọn, xếp theo điểm giảm dần. */
  swatches: [Rgb, Rgb, Rgb, Rgb];
  /** Sắc độ trội OKLCH (0..360°) để nhuộm các tầng bề mặt. */
  dominantHue: number;
  /** Màu sáng nhất đại diện (bách phân vị 95 theo độ chói) — dùng kiểm tương phản xấu nhất. */
  lightest: Rgb;
  /** Màu tối nhất đại diện (bách phân vị 5 theo độ chói). */
  darkest: Rgb;
}

/** Số hộp median-cut. */
const BOX_COUNT = 8;
/** Khoảng cách OKLab tối thiểu giữa 2 swatch để coi là phân biệt rõ. */
const MIN_SWATCH_DISTANCE = 0.08;
/** Ngưỡng alpha: bỏ điểm ảnh gần trong suốt. */
const ALPHA_CUTOFF = 128;
/** Độ bão hoà OKLCH tối thiểu để một hộp được tính vào sắc độ trội. */
const CHROMATIC_MIN = 0.02;

interface Bin {
  r: number;
  g: number;
  b: number;
  count: number;
}

interface Box {
  bins: Bin[];
  count: number;
}

/** Bảng màu trung tính khi ảnh rỗng / trong suốt hoàn toàn. */
function neutralPalette(): Palette {
  return {
    swatches: [
      [148, 163, 184],
      [100, 116, 139],
      [203, 213, 225],
      [71, 85, 105],
    ],
    dominantHue: 255,
    lightest: [255, 255, 255],
    darkest: [0, 0, 0],
  };
}

/** Trung bình có trọng số (theo số điểm ảnh) của các ô màu trong hộp. */
function boxAverage(box: Box): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const bin of box.bins) {
    r += bin.r * bin.count;
    g += bin.g * bin.count;
    b += bin.b * bin.count;
  }
  const n = box.count || 1;
  return toRgb(r / n, g / n, b / n);
}

type Channel = 'r' | 'g' | 'b';

function channelRange(box: Box, ch: Channel): number {
  let lo = 255;
  let hi = 0;
  for (const bin of box.bins) {
    if (bin[ch] < lo) lo = bin[ch];
    if (bin[ch] > hi) hi = bin[ch];
  }
  return hi - lo;
}

/** Tách hộp theo kênh có biên độ lớn nhất tại trung vị có trọng số. Tất định:
 *  sắp xếp ổn định theo (kênh, r, g, b) nên cùng ảnh luôn ra cùng kết quả. */
function splitBox(box: Box): [Box, Box] | null {
  if (box.bins.length < 2) return null;
  const ranges: Record<Channel, number> = {
    r: channelRange(box, 'r'),
    g: channelRange(box, 'g'),
    b: channelRange(box, 'b'),
  };
  const ch: Channel =
    ranges.g >= ranges.r && ranges.g >= ranges.b ? 'g' : ranges.r >= ranges.b ? 'r' : 'b';
  const sorted = [...box.bins].sort(
    (x, y) => x[ch] - y[ch] || x.r - y.r || x.g - y.g || x.b - y.b,
  );
  const half = box.count / 2;
  let acc = 0;
  let cut = 1;
  for (let i = 0; i < sorted.length - 1; i++) {
    acc += sorted[i].count;
    cut = i + 1;
    if (acc >= half) break;
  }
  const left = sorted.slice(0, cut);
  const right = sorted.slice(cut);
  if (left.length === 0 || right.length === 0) return null;
  const sum = (bins: Bin[]) => bins.reduce((s, x) => s + x.count, 0);
  return [
    { bins: left, count: sum(left) },
    { bins: right, count: sum(right) },
  ];
}

/** Màu tại bách phân vị `p` (0..1) theo độ chói, có trọng số số điểm ảnh. */
function luminancePercentile(bins: Bin[], total: number, p: number): Rgb {
  const items = bins
    .map((bin) => ({ rgb: toRgb(bin.r, bin.g, bin.b), count: bin.count }))
    .map((it) => ({ ...it, lum: relativeLuminance(it.rgb) }))
    .sort((x, y) => x.lum - y.lum);
  const target = total * p;
  let acc = 0;
  for (const it of items) {
    acc += it.count;
    if (acc >= target) return it.rgb;
  }
  return items[items.length - 1].rgb;
}

/** Trung bình vòng tròn của sắc độ (độ), có trọng số. */
function circularMeanHue(items: { h: number; w: number }[]): number | null {
  let x = 0;
  let y = 0;
  for (const it of items) {
    const rad = (it.h * Math.PI) / 180;
    x += Math.cos(rad) * it.w;
    y += Math.sin(rad) * it.w;
  }
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null;
  let h = (Math.atan2(y, x) * 180) / Math.PI;
  if (h < 0) h += 360;
  return h;
}

/**
 * Trích bảng màu 4 swatch từ dữ liệu RGBA (vd. `ImageData.data` hoặc buffer `sharp.raw()`).
 * @param rgba   mảng RGBA liên tiếp, độ dài ≥ width·height·4
 * @param width  chiều rộng (px)
 * @param height chiều cao (px)
 */
export function extractPalette(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): Palette {
  // 1) Lượng tử 5 bit/kênh: khoá ô = (r>>3)<<10 | (g>>3)<<5 | (b>>3) → 32768 ô;
  //    cộng dồn tổng kênh để lấy màu trung bình thật của mỗi ô.
  const pixelCount = Math.min(width * height, Math.floor(rgba.length / 4));
  const count = new Uint32Array(32768);
  const sumR = new Float64Array(32768);
  const sumG = new Float64Array(32768);
  const sumB = new Float64Array(32768);
  let total = 0;
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    if (rgba[o + 3] < ALPHA_CUTOFF) continue; // bỏ điểm ảnh gần trong suốt
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    count[key]++;
    sumR[key] += r;
    sumG[key] += g;
    sumB[key] += b;
    total++;
  }
  if (total === 0) return neutralPalette();

  const bins: Bin[] = [];
  for (let k = 0; k < 32768; k++) {
    const n = count[k];
    if (n === 0) continue;
    bins.push({ r: sumR[k] / n, g: sumG[k] / n, b: sumB[k] / n, count: n });
  }

  // 2) Median-cut: luôn tách hộp đông điểm ảnh nhất (hoà thì lấy hộp đứng trước) tới 8 hộp.
  const boxes: Box[] = [{ bins, count: total }];
  while (boxes.length < BOX_COUNT) {
    let idx = -1;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].bins.length < 2) continue;
      if (idx === -1 || boxes[i].count > boxes[idx].count) idx = i;
    }
    if (idx === -1) break;
    const parts = splitBox(boxes[idx]);
    if (!parts) break;
    boxes.splice(idx, 1, parts[0], parts[1]);
  }

  // 3) Chấm điểm mỗi hộp: điểm = (tỷ lệ dân số)^0.6 × (0.3 + độ bão hoà OKLCH)
  //    → ưu tiên màu vừa phổ biến vừa có sắc, không chỉ màu xám chiếm diện tích lớn.
  const scored = boxes
    .map((box, order) => {
      const rgb = boxAverage(box);
      const lch = rgbToOklch(rgb);
      const share = box.count / total;
      return { rgb, lch, share, order, score: Math.pow(share, 0.6) * (0.3 + lch.C) };
    })
    .sort((x, y) => y.score - x.score || x.order - y.order);

  // 4) Chọn tham lam 4 swatch cách nhau ΔOKLab ≥ 0.08; thiếu thì nới điều kiện,
  //    vẫn thiếu thì sinh biến thể sáng/tối của swatch đầu (ΔL ±0.12, ±0.24).
  const picked: Rgb[] = [];
  for (const s of scored) {
    if (picked.length === 4) break;
    if (picked.every((p) => oklabDistance(p, s.rgb) >= MIN_SWATCH_DISTANCE)) picked.push(s.rgb);
  }
  for (const s of scored) {
    if (picked.length === 4) break;
    if (!picked.includes(s.rgb)) picked.push(s.rgb);
  }
  const base = rgbToOklch(picked[0] ?? scored[0].rgb);
  const offsets = [0.12, -0.12, 0.24, -0.24];
  for (let i = 0; picked.length < 4 && i < offsets.length; i++) {
    picked.push(oklchToRgb({ L: Math.min(0.95, Math.max(0.1, base.L + offsets[i])), C: base.C, h: base.h }));
  }

  // 5) Sắc độ trội: trung bình vòng tròn sắc độ các hộp có sắc (C ≥ 0.02), trọng số = dân số × C.
  const hue =
    circularMeanHue(
      scored.filter((s) => s.lch.C >= CHROMATIC_MIN).map((s) => ({ h: s.lch.h, w: s.share * s.lch.C })),
    ) ?? base.h;

  return {
    swatches: [picked[0], picked[1], picked[2], picked[3]],
    dominantHue: Math.round(hue * 10) / 10,
    lightest: luminancePercentile(bins, total, 0.95),
    darkest: luminancePercentile(bins, total, 0.05),
  };
}
