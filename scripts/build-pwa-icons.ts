// ============================================================================
// scripts/build-pwa-icons.ts — Sinh bộ icon PNG cho PWA / iOS Home Screen từ
// biểu tượng vector gốc `app-icon.svg` bằng sharp.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_SVG = path.join(ROOT_DIR, 'app-icon.svg');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'icons');

interface IconTarget {
  fileName: string;
  size: number;
}

const TARGETS: readonly IconTarget[] = [
  { fileName: 'icon-192.png', size: 192 },
  { fileName: 'icon-512.png', size: 512 },
  { fileName: 'apple-touch-icon.png', size: 180 },
];

async function main(): Promise<void> {
  if (!fs.existsSync(SOURCE_SVG)) {
    throw new Error(`Không tìm thấy tệp nguồn: ${SOURCE_SVG}`);
  }
  const svgBuffer = fs.readFileSync(SOURCE_SVG);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const target of TARGETS) {
    const outPath = path.join(OUT_DIR, target.fileName);
    await sharp(svgBuffer, { density: 300 })
      .resize(target.size, target.size, { fit: 'contain' })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    const stat = fs.statSync(outPath);
    console.log(
      `[pwa:icons] ${target.fileName} (${target.size}x${target.size}) — ${(stat.size / 1024).toFixed(1)} KB`,
    );
  }
}

main().catch((err) => {
  console.error('[pwa:icons] Lỗi sinh icon PWA:', err);
  process.exit(1);
});
