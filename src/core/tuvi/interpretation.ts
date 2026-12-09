// ============================================================================
// tuvi/interpretation.ts — Tổng hợp lời luận lá số theo khía cạnh
// (tính cách, tình cảm, sự nghiệp, tài chính, lối sống, khác).
// Thuần TypeScript, không import React.
// ============================================================================

import type { ChartInterpretation, NatalChart, PalaceData, StarData } from '../types';
import { starNature, starShortDesc } from './star_rules';
import {
  BRIGHTNESS_TEXT,
  FIVE_ELEMENT_TEXT,
  INTERPRET_PALACES,
  LOVE_STAR_TEXT,
  MAJOR_DETAIL,
  MINOR_TEXT,
  NATAL_MUTAGEN_TEXT,
  PALACE_AREA,
} from './interpretation_tables';

/** Chuẩn hóa tiếng Việt (NFC + kiểu bỏ dấu) để so khớp tên */
export const nfcVi = (s: string) => (s ?? '').normalize('NFC').replace(/oả/g, 'ỏa').replace(/uỷ/g, 'ủy');

/** Vị trí cung theo tên (bỏ tiền tố "Cung") */
export function findPalaceIdx(chart: NatalChart, pName: string): number {
  return (chart.palaces ?? []).findIndex((p) => nfcVi(p.name).replace(/^Cung\s+/, '') === nfcVi(pName));
}

/** Chính tinh của cung; vô chính diệu thì mượn cung xung chiếu */
export function majorsOf(chart: NatalChart, idx: number): { stars: StarData[]; borrowed: boolean } {
  const own = (chart.palaces?.[idx]?.majorStars ?? []).filter((s) => s?.name);
  if (own.length) return { stars: own, borrowed: false };
  const opp = (chart.palaces?.[(idx + 6) % 12]?.majorStars ?? []).filter((s) => s?.name);
  return { stars: opp, borrowed: true };
}

export function starLabel(s: StarData): string {
  const extra = [s.brightness, s.mutagen ? `Hóa ${s.mutagen}` : ''].filter(Boolean).join(', ');
  return `${s.name}${extra ? ` (${extra})` : ''}`;
}

/** Câu luận một chính tinh theo khía cạnh (0..3) */
export function majorSentence(s: StarData, aspect: number): string {
  const detail = MAJOR_DETAIL[nfcVi(s.name)]?.[aspect] ?? starShortDesc(s.name);
  const extra: string[] = [];
  const b = BRIGHTNESS_TEXT[nfcVi(s.brightness ?? '')];
  if (b) extra.push(`${s.name} ở thế ${b}`);
  const m = s.mutagen ? NATAL_MUTAGEN_TEXT[nfcVi(s.mutagen)] : '';
  if (m) extra.push(m);
  return [detail, extra.length ? `${extra.join('; ')}.` : ''].filter(Boolean).join(' ');
}

/** Câu luận phụ tinh theo bảng tra */
export function tableSentence(p: PalaceData | undefined, pick: (n: string) => { good: boolean; text: string } | undefined): string {
  const good: string[] = [];
  const bad: string[] = [];
  for (const s of [...(p?.minorStars ?? []), ...(p?.adjectiveStars ?? [])]) {
    const t = s?.name ? pick(nfcVi(s.name)) : undefined;
    if (t) (t.good ? good : bad).push(`${s.name} (${t.text})`);
  }
  const out: string[] = [];
  if (good.length) out.push(`Sao tốt hỗ trợ: ${good.join(', ')}.`);
  if (bad.length) out.push(`Sao xấu cần lưu ý: ${bad.join(', ')}.`);
  return out.join(' ');
}

/**
 * Tổng hợp lời luận lá số theo khía cạnh từ Ngũ hành cục + chính tinh 12 cung.
 * Sao thiếu shortDesc dùng câu chung theo nature.
 */
export function getChartInterpretation(chart: NatalChart): ChartInterpretation {
  const result: ChartInterpretation = { personality: [], love: [], career: [], finance: [], lifestyle: [], other: [] };

  const LOVE_BAD = ['Cô Thần', 'Quả Tú', 'Thiên Hình', 'Thiên Khốc', 'Thiên Hư'];
  const minorPick = (n: string) => MINOR_TEXT[n];
  const lovePick = (n: string) =>
    LOVE_STAR_TEXT[n] ? { good: !LOVE_BAD.includes(n), text: LOVE_STAR_TEXT[n] } : MINOR_TEXT[n];

  /** Luận chi tiết một cung: giới thiệu + từng chính tinh + phụ tinh */
  const detail = (pName: string, aspectIdx: number, pick: typeof minorPick): string[] => {
    const idx = findPalaceIdx(chart, pName);
    if (idx < 0) return [];
    const { stars, borrowed } = majorsOf(chart, idx);
    const area = PALACE_AREA[pName] ? ` (${PALACE_AREA[pName]})` : '';
    const lines: string[] = [];
    if (!stars.length) lines.push(`Cung ${pName}${area} vô chính diệu, cung xung chiếu cũng không có chính tinh.`);
    else if (borrowed)
      lines.push(`Cung ${pName}${area} vô chính diệu, mượn chính tinh cung xung chiếu: ${stars.map(starLabel).join(', ')}; ảnh hưởng gián tiếp, dễ thay đổi theo hoàn cảnh.`);
    else lines.push(`Cung ${pName}${area} có ${stars.map(starLabel).join(', ')}.`);
    for (const s of stars) lines.push(majorSentence(s, aspectIdx));
    const t = tableSentence(chart.palaces[idx], pick);
    if (t) lines.push(t);
    return lines;
  };

  /** Luận ngắn một cung: chính tinh + mô tả ngắn + phụ tinh */
  const brief = (pName: string): string[] => {
    const idx = findPalaceIdx(chart, pName);
    if (idx < 0) return [];
    const { stars, borrowed } = majorsOf(chart, idx);
    const area = PALACE_AREA[pName] ? ` (${PALACE_AREA[pName]})` : '';
    const clauses = stars.map((s) => {
      const d = starShortDesc(s.name) || (starNature(s.name) ? `mang tính ${starNature(s.name)}` : '');
      return d ? `${starLabel(s)}: ${d}` : starLabel(s);
    });
    const lines = [
      clauses.length
        ? `Cung ${pName}${area}${borrowed ? ' vô chính diệu, mượn cung xung chiếu' : ''} — ${clauses.join('; ')}.`
        : `Cung ${pName}${area} vô chính diệu.`,
    ];
    const t = tableSentence(chart.palaces[idx], minorPick);
    if (t) lines.push(t);
    return lines;
  };

  const ASPECT_IDX: Partial<Record<keyof ChartInterpretation, number>> = { personality: 0, love: 1, career: 2, finance: 3 };
  for (const { name: pName, aspect } of INTERPRET_PALACES) {
    const ai = ASPECT_IDX[aspect];
    const lines =
      ai !== undefined ? detail(pName, ai, aspect === 'love' ? lovePick : minorPick) : brief(pName);
    result[aspect].push(...lines);
  }
  if (chart.soul || chart.body)
    result.personality.push(`Mệnh chủ ${chart.soul || '?'}, Thân chủ ${chart.body || '?'}: Mệnh chủ thể hiện bản chất bẩm sinh, Thân chủ thể hiện xu hướng hành động về sau.`);

  const fe = nfcVi(chart.fiveElement);
  const element = Object.keys(FIVE_ELEMENT_TEXT).find((k) => fe.includes(nfcVi(k)));
  if (element) result.lifestyle.unshift(`Ngũ hành cục — ${FIVE_ELEMENT_TEXT[element]}`);

  return result;
}
