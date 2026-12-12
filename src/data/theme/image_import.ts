// ============================================================================
// data/theme/image_import.ts — Nhập ảnh người dùng vào một ô giao diện (cần DOM)
// Luồng: data: URI ảnh gốc → <img>.decode() → canvas hạ cỡ → WEBP → Rust ghi tệp.
// Ô tháng (biến thể main) được trích palette từ bản hạ 64 px và lưu cache `slot@mtime`.
// Không dùng URL.createObjectURL vì CSP `img-src` không cho phép `blob:`.
// ============================================================================

import { extractPalette, type Palette } from '../../core/theme/palette';
import { saveCustomPaletteCacheEntry } from '../../core/theme/theme_config';
import type { ThemeAssetVariant, ThemeSlotId } from '../../core/theme/theme_slots';
import {
  themeReadExternalDataUrl,
  themeWriteSlot,
  type CustomSlotMeta,
} from './custom_theme_fs';

/** Cạnh dài tối đa của ảnh lưu trữ (đủ nét cho nền 16:9 ở 1920 px, tránh data URI quá nặng) */
const STORAGE_MAX_EDGE = 1920;
/** Chất lượng WEBP khi lưu (0..1) — nền hiển thị ở opacity ~45% nên 0.82 là dư */
const STORAGE_WEBP_QUALITY = 0.82;
/** Cạnh dài của bản hạ cỡ dùng để trích màu: 64 px ≈ 4096 điểm ảnh, < 5 ms */
const PALETTE_MAX_EDGE = 64;

export interface ImportSlotResult {
  meta: CustomSlotMeta;
  /** Chỉ có với ô `month-*` biến thể `main` */
  palette?: Palette;
}

/** Ô tháng biến thể chính mới cần palette (màu theme chỉ theo ảnh tháng) */
const needsPalette = (slot: ThemeSlotId, variant: ThemeAssetVariant): boolean =>
  variant === 'main' && slot.startsWith('month-');

/** Giải mã ảnh từ data: URI; `decode()` đảm bảo ảnh sẵn sàng trước khi vẽ */
async function decodeImage(dataUrl: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = 'async';
  img.src = dataUrl;
  try {
    await img.decode();
  } catch {
    throw new Error('Không giải mã được ảnh (tệp hỏng hoặc định dạng không hỗ trợ).');
  }
  if (!img.naturalWidth || !img.naturalHeight) {
    throw new Error('Ảnh không có kích thước hợp lệ.');
  }
  return img;
}

/** Kích thước sau khi thu nhỏ giữ tỉ lệ: hệ số = min(1, cạnhTốiĐa / cạnhDài) — không phóng to */
function fitWithin(width: number, height: number, maxEdge: number): { w: number; h: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    w: Math.max(1, Math.round(width * scale)),
    h: Math.max(1, Math.round(height * scale)),
  };
}

/** Vẽ ảnh lên canvas mới ở kích thước đích, nội suy chất lượng cao */
function drawScaled(
  img: HTMLImageElement,
  maxEdge: number,
  readBack: boolean,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const { w, h } = fitWithin(img.naturalWidth, img.naturalHeight, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: readBack });
  if (!ctx) throw new Error('Không khởi tạo được canvas 2D.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas, ctx };
}

/** Giải phóng bộ nhớ đệm của canvas ngay (không chờ GC) */
function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

/** Xuất canvas ra WEBP dạng byte; WebView2 (Chromium) hỗ trợ `image/webp` */
function canvasToWebp(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== 'image/webp') {
          reject(new Error('Trình hiển thị không xuất được ảnh WEBP.'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      'image/webp',
      quality,
    );
  });
}

/** Trích palette từ bản hạ ≤ 64 px của ảnh đã giải mã */
function paletteFromImage(img: HTMLImageElement): Palette {
  const { canvas, ctx } = drawScaled(img, PALETTE_MAX_EDGE, true);
  try {
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return extractPalette(data, width, height);
  } finally {
    releaseCanvas(canvas);
  }
}

/**
 * Nhập một ảnh người dùng đã chọn (qua `themePickFolder`/`themePickImage`) vào ô `slot`.
 * Ảnh được hạ về cạnh dài ≤ 1920 px, nén WEBP q=0.82 rồi ghi vào custom-themes.
 */
export async function importImageToSlot(
  externalPath: string,
  slot: ThemeSlotId,
  variant: ThemeAssetVariant = 'main',
): Promise<ImportSlotResult> {
  const sourceUrl = await themeReadExternalDataUrl(externalPath);
  if (!sourceUrl) throw new Error('Chỉ nhập được ảnh giao diện trong ứng dụng desktop.');

  const img = await decodeImage(sourceUrl);
  try {
    const { canvas } = drawScaled(img, STORAGE_MAX_EDGE, false);
    let bytes: Uint8Array;
    try {
      bytes = await canvasToWebp(canvas, STORAGE_WEBP_QUALITY);
    } finally {
      releaseCanvas(canvas);
    }

    const meta = await themeWriteSlot(slot, variant, bytes);
    if (!needsPalette(slot, variant)) return { meta };

    // Trích màu từ ảnh gốc đã giải mã (khác biệt với bản WEBP lưu trữ là không đáng kể ở 64 px)
    const palette = paletteFromImage(img);
    saveCustomPaletteCacheEntry(slot, meta.mtimeMs, palette);
    return { meta, palette };
  } finally {
    img.src = '';
  }
}

/**
 * Trích lại palette cho ô tuỳ biến khi cache mất hoặc lệch `mtime`
 * (người dùng xoá localStorage, chép đè tệp…), rồi ghi cache `slot@mtimeMs`.
 */
export async function recomputePaletteFromDataUrl(
  slot: ThemeSlotId,
  dataUrl: string,
  mtimeMs: number,
): Promise<Palette> {
  const img = await decodeImage(dataUrl);
  try {
    const palette = paletteFromImage(img);
    saveCustomPaletteCacheEntry(slot, mtimeMs, palette);
    return palette;
  } finally {
    img.src = '';
  }
}
