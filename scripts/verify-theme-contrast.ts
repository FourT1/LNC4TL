/**
 * scripts/verify-theme-contrast.ts — Kiểm tương phản WCAG AA cho palette mặc định 12 tháng.
 *
 * Chạy: npm run themes:verify   (sau npm run themes:build)
 * Ma trận: 12 tháng + FALLBACK_PALETTE × 5 lựa chọn accent (auto, swatch 0..3) × bgOpacity {0.15, 0.45, 0.80},
 * chế độ Tối (Sáng đang vô hiệu "Sắp có" — CH1). Mỗi tổ hợp: buildThemeTokens → auditContrast độc lập,
 * xét cả `.card` lẫn `.card-glass` (chữ chuẩn ≥ 4.5:1, chữ accent ≥ 4.5:1, chữ trên nút accent ≥ 4.5:1,
 * viền/chỉ báo accent ≥ 3:1). Thoát mã 1 nếu bất kỳ tổ hợp nào trượt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FALLBACK_PALETTE,
  MONTH_KEYS,
  auditContrast,
  buildThemeTokens,
  normalizeDefaultPalettes,
  type AccentChoice,
  type ContrastCheck,
  type Palette,
} from '../src/core/theme';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PALETTE_FILE = path.join(ROOT, 'src', 'data', 'theme', 'default_palettes.json');

const ACCENTS: { name: string; choice: AccentChoice }[] = [
  { name: 'auto', choice: { kind: 'auto' } },
  { name: 'sw0', choice: { kind: 'swatch', index: 0 } },
  { name: 'sw1', choice: { kind: 'swatch', index: 1 } },
  { name: 'sw2', choice: { kind: 'swatch', index: 2 } },
  { name: 'sw3', choice: { kind: 'swatch', index: 3 } },
];
/** 3 mức độ rõ ảnh nền: biên dưới, mặc định, biên trên của thanh trượt. */
const BG_OPACITIES = [0.15, 0.45, 0.8];

interface Worst { ratio: number; where: string }

function main() {
  const defaults = normalizeDefaultPalettes(JSON.parse(fs.readFileSync(PALETTE_FILE, 'utf8')));
  const missing = MONTH_KEYS.filter((k) => !defaults.months[k]);
  if (missing.length) {
    console.error(`default_palettes.json thiếu/hỏng tháng: ${missing.join(', ')} → chạy lại npm run themes:build.`);
    process.exit(1);
  }

  const targets: { name: string; palette: Palette }[] = [
    ...MONTH_KEYS.map((k) => ({ name: `Tháng ${k}`, palette: defaults.months[k] as Palette })),
    { name: 'FALLBACK', palette: FALLBACK_PALETTE },
  ];

  const failures: string[] = [];
  let combos = 0;
  let globalWorst: Worst = { ratio: Infinity, where: '' };
  console.log('Mục        Chữ nhỏ nhất (≥4.5)                         UI accent (≥3)  card/glass α');
  for (const { name, palette } of targets) {
    let worstText: Worst = { ratio: Infinity, where: '' };
    let worstUi: Worst = { ratio: Infinity, where: '' };
    let maxCard = 0;
    let maxGlass = 0;
    for (const { name: accName, choice } of ACCENTS) {
      for (const bgOpacity of BG_OPACITIES) {
        combos++;
        const tokens = buildThemeTokens(palette, { mode: 'dark', accent: choice, bgOpacity });
        // Kiểm lại độc lập bằng auditContrast (không tin báo cáo dựng sẵn trong tokens).
        const report = auditContrast(tokens, palette);
        maxCard = Math.max(maxCard, report.adjustedCardAlpha);
        maxGlass = Math.max(maxGlass, report.adjustedCardGlassAlpha);
        const tag = `${accName}@${bgOpacity.toFixed(2)}`;
        for (const d of report.details as ContrastCheck[]) {
          const where = `${d.label} ${d.fg}/${d.bg} [${tag}]`;
          if (d.min >= 4.5 && d.ratio < worstText.ratio) worstText = { ratio: d.ratio, where };
          if (d.min < 4.5 && d.ratio < worstUi.ratio) worstUi = { ratio: d.ratio, where };
          if (!d.pass) failures.push(`${name} ${where}: ${d.ratio}:1 < ${d.min}:1`);
        }
        if (!report.passesAA && !report.details.some((d) => !d.pass)) failures.push(`${name} [${tag}]: passesAA=false`);
      }
    }
    if (worstText.ratio < globalWorst.ratio) globalWorst = { ratio: worstText.ratio, where: `${name} ${worstText.where}` };
    console.log(
      `${name.padEnd(10)} ${`${worstText.ratio.toFixed(2)}:1 ${worstText.where}`.padEnd(44).slice(0, 60)} ${worstUi.ratio.toFixed(2).padStart(6)}:1     ${maxCard.toFixed(2)}/${maxGlass.toFixed(2)}`,
    );
  }

  console.log(`\nĐã kiểm ${combos} tổ hợp (${targets.length} palette × ${ACCENTS.length} accent × ${BG_OPACITIES.length} mức nền).`);
  console.log(`Cặp chữ tệ nhất toàn bộ: ${globalWorst.ratio.toFixed(2)}:1 — ${globalWorst.where}`);
  if (failures.length) {
    console.error(`\nTRƯỢT ${failures.length} kiểm tra:`);
    for (const f of failures) console.error('  ' + f);
    process.exit(1);
  }
  console.log('ĐẠT WCAG AA cho mọi tổ hợp.');
}

main();
