/**
 * scripts/build-theme-assets.ts — Nén bộ ảnh theme gốc (media/) thành WebP trong public/themes/.
 *
 * Chạy: npm run themes:build   (chạy tay khi bộ ảnh gốc thay đổi, rồi commit WebP; KHÔNG gắn vào npm run build)
 * Nguồn: media/ (ngoài git, sao lưu tại d:\4Tech\design\media) theo bảng scripts/theme-assets.map.json.
 * Đích (60 tệp):
 *   - public/themes/months/m01..m12.webp                         — 12 phong cảnh tháng
 *   - public/themes/mascots/{male,female}/<chi>-16x9.webp         — 24 linh vật 16:9
 *   - public/themes/mascots/{male,female}/<chi>-1x1.webp          — 24 linh vật 1:1
 * Sau khi nén: trích palette 4 swatch của 12 ảnh tháng (đọc lại WebP đã nén = đúng ảnh người dùng thấy)
 * → ghi src/data/theme/default_palettes.json (LF). Kiểm tương phản: npm run themes:verify.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { extractPalette, type Palette } from '../src/core/theme/palette';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEDIA_DIR = path.join(ROOT, 'media');
const OUT_DIR = path.join(ROOT, 'public', 'themes');
const MAP_FILE = path.join(ROOT, 'scripts', 'theme-assets.map.json');
const PALETTE_FILE = path.join(ROOT, 'src', 'data', 'theme', 'default_palettes.json');
/** Cạnh dài tối đa khi trích palette: ≤ 64 px ≈ 4096 điểm ảnh, đủ đại diện màu mà vẫn tất định & nhanh. */
const PALETTE_SAMPLE_PX = 64;

const BRANCH_SLUGS = ['ty', 'suu', 'dan', 'mao', 'thin', 'tyj', 'ngo', 'mui', 'than', 'dau', 'tuat', 'hoi'] as const;
const GENDERS = ['male', 'female'] as const;
const MONTH_KEYS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'] as const;

type Ratio = '1x1' | '16x9';
interface AssetMap {
  months: Record<string, string>;
  mascots: Record<string, Record<string, Record<Ratio, string>>>;
}

/**
 * Mức nén chuẩn (CH6, đã đo thử trên toàn bộ 60 ảnh):
 * - Tháng: giữ nguyên 1200×800 (không phóng to), q72 → ~2,8 MB / 12 ảnh (ảnh nhiều chi tiết, khó nén).
 * - Linh vật 16:9: hạ về 1920×1080, q78 → ~1,2 MB / 24 ảnh.
 * - Linh vật 1:1: 1024×1024, bỏ kênh alpha (nguồn đục 100%), q80 → ~1,0 MB / 24 ảnh.
 * effort 6 = nén chậm hơn nhưng tệp nhỏ hơn; smartSubsample giữ viền màu sắc nét.
 */
interface Preset { width?: number; height?: number; quality: number; removeAlpha: boolean }
const PRESETS = {
  month: { quality: 72, removeAlpha: true } as Preset,
  '16x9': { width: 1920, height: 1080, quality: 78, removeAlpha: true } as Preset,
  '1x1': { width: 1024, height: 1024, quality: 80, removeAlpha: true } as Preset,
};

interface Job { group: 'month' | Ratio; src: string; dst: string; preset: Preset }

function loadJobs(): Job[] {
  const map = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) as AssetMap;
  const jobs: Job[] = [];
  for (const mm of MONTH_KEYS) {
    const rel = map.months?.[mm];
    if (!rel) throw new Error(`Bảng ánh xạ thiếu tháng ${mm}`);
    jobs.push({ group: 'month', src: path.join(MEDIA_DIR, rel), dst: path.join(OUT_DIR, 'months', `m${mm}.webp`), preset: PRESETS.month });
  }
  for (const chi of BRANCH_SLUGS) {
    for (const g of GENDERS) {
      for (const ratio of ['1x1', '16x9'] as const) {
        const rel = map.mascots?.[chi]?.[g]?.[ratio];
        if (!rel) throw new Error(`Bảng ánh xạ thiếu linh vật ${chi}/${g}/${ratio}`);
        jobs.push({ group: ratio, src: path.join(MEDIA_DIR, rel), dst: path.join(OUT_DIR, 'mascots', g, `${chi}-${ratio}.webp`), preset: PRESETS[ratio] });
      }
    }
  }
  return jobs;
}

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;

async function main() {
  const jobs = loadJobs();
  // Kiểm đủ 12 + 48 tệp nguồn trước khi nén; thiếu là dừng.
  const missing = jobs.filter((j) => !fs.existsSync(j.src));
  if (jobs.length !== 60 || missing.length) {
    for (const j of missing) console.error(`THIẾU nguồn: ${path.relative(ROOT, j.src)}`);
    throw new Error(`Cần 60 tệp nguồn, thiếu ${missing.length}. Khôi phục media/ từ d:\\4Tech\\design\\media.`);
  }

  const totals: Record<string, { src: number; out: number; n: number }> = {};
  const rows: string[] = [];
  for (const j of jobs) {
    fs.mkdirSync(path.dirname(j.dst), { recursive: true });
    let img = sharp(j.src);
    const { width, height, quality, removeAlpha } = j.preset;
    // fit 'cover' chỉ cắt khi lệch tỉ lệ; withoutEnlargement không phóng to ảnh nhỏ hơn đích.
    if (width && height) img = img.resize({ width, height, fit: 'cover', position: 'centre', withoutEnlargement: true });
    if (removeAlpha) img = img.removeAlpha();
    const info = await img.webp({ quality, effort: 6, smartSubsample: true }).toFile(j.dst);
    const srcBytes = fs.statSync(j.src).size;
    const t = (totals[j.group] ??= { src: 0, out: 0, n: 0 });
    t.src += srcBytes; t.out += info.size; t.n += 1;
    rows.push(`${path.relative(OUT_DIR, j.dst).replace(/\\/g, '/').padEnd(30)} ${`${info.width}×${info.height}`.padEnd(10)} ${kb(srcBytes).padStart(8)} → ${kb(info.size).padStart(7)}`);
  }

  console.log(rows.join('\n'));
  console.log('\nNhóm        Số   Nguồn       WebP');
  let sumSrc = 0; let sumOut = 0;
  for (const [g, t] of Object.entries(totals)) {
    sumSrc += t.src; sumOut += t.out;
    console.log(`${g.padEnd(10)} ${String(t.n).padStart(3)}  ${mb(t.src).padStart(9)}  ${mb(t.out).padStart(9)}`);
  }
  console.log(`${'Tổng'.padEnd(10)} ${String(jobs.length).padStart(3)}  ${mb(sumSrc).padStart(9)}  ${mb(sumOut).padStart(9)}`);

  await buildDefaultPalettes();
}

const hex = (c: readonly number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Trích palette mặc định cho 12 tháng từ WebP đã nén, ghi JSON theo lược đồ DefaultPalettesFile. */
async function buildDefaultPalettes() {
  const months: Record<string, Palette> = {};
  console.log('\nPalette mặc định (swatch 1..4 | sáng nhất | tối nhất | hue):');
  for (const mm of MONTH_KEYS) {
    const file = path.join(OUT_DIR, 'months', `m${mm}.webp`);
    // fit 'inside' giữ tỉ lệ 3:2 → 64×43; ensureAlpha để buffer đúng 4 kênh RGBA như ImageData.
    const { data, info } = await sharp(file)
      .resize({ width: PALETTE_SAMPLE_PX, height: PALETTE_SAMPLE_PX, fit: 'inside' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const palette = extractPalette(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), info.width, info.height);
    months[mm] = palette;
    console.log(`  ${mm}: ${palette.swatches.map(hex).join(' ')} | ${hex(palette.lightest)} | ${hex(palette.darkest)} | ${palette.dominantHue.toFixed(1)}°`);
  }
  fs.mkdirSync(path.dirname(PALETTE_FILE), { recursive: true });
  // LF + xuống dòng cuối tệp; JSON 2 dấu cách để diff dễ đọc.
  fs.writeFileSync(PALETTE_FILE, JSON.stringify({ version: 1, months }, null, 2) + '\n', 'utf8');
  console.log(`Đã ghi ${path.relative(ROOT, PALETTE_FILE)} (${Object.keys(months).length} tháng).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
