/**
 * scripts/build-theme-assets.ts — Nén bộ ảnh theme gốc (media/) thành WebP trong public/themes/.
 *
 * Chạy: npm run themes:build   (chạy tay khi bộ ảnh gốc thay đổi, rồi commit WebP; KHÔNG gắn vào npm run build)
 * Nguồn: media/ (ngoài git, sao lưu tại d:\4Tech\design\media) theo bảng scripts/theme-assets.map.json.
 * Đích (48 tệp; từ 0.3.0 không còn ảnh tháng):
 *   - public/themes/mascots/{male,female}/<chi>-16x9.webp         — 24 linh vật 16:9
 *   - public/themes/mascots/{male,female}/<chi>-1x1.webp          — 24 linh vật 1:1
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEDIA_DIR = path.join(ROOT, 'media');
const OUT_DIR = path.join(ROOT, 'public', 'themes');
const MAP_FILE = path.join(ROOT, 'scripts', 'theme-assets.map.json');

const BRANCH_SLUGS = ['ty', 'suu', 'dan', 'mao', 'thin', 'tyj', 'ngo', 'mui', 'than', 'dau', 'tuat', 'hoi'] as const;
const GENDERS = ['male', 'female'] as const;

type Ratio = '1x1' | '16x9';
interface AssetMap {
  mascots: Record<string, Record<string, Record<Ratio, string>>>;
}

/**
 * Mức nén chuẩn (CH6, đã đo thử trên bộ ảnh linh vật):
 * - Linh vật 16:9: hạ về 1920×1080, q78 → ~1,2 MB / 24 ảnh.
 * - Linh vật 1:1: 1024×1024, bỏ kênh alpha (nguồn đục 100%), q80 → ~1,0 MB / 24 ảnh.
 * effort 6 = nén chậm hơn nhưng tệp nhỏ hơn; smartSubsample giữ viền màu sắc nét.
 */
interface Preset { width?: number; height?: number; quality: number; removeAlpha: boolean }
const PRESETS = {
  '16x9': { width: 1920, height: 1080, quality: 78, removeAlpha: true } as Preset,
  '1x1': { width: 1024, height: 1024, quality: 80, removeAlpha: true } as Preset,
};

interface Job { group: Ratio; src: string; dst: string; preset: Preset }

function loadJobs(): Job[] {
  const map = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) as AssetMap;
  const jobs: Job[] = [];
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

}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
