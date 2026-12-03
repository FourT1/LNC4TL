// ============================================================================
// tuvi_palace_analysis.ts — Engine Quan hệ cung, Lập Thái Cực, Phi cung Tứ Hóa,
// Tự Hóa & Nhận diện Cách cục (thuần TypeScript, không import React)
// ============================================================================

import type { NatalChart, PalaceData } from './types';
import { canonicalStarKey } from './tuvi_engine';

export type SelfTransformType = 'ly_tam' | 'huong_tam' | 'phi_hoa';

export interface PalaceRelations {
  base: PalaceData;
  tamHop: [PalaceData, PalaceData];
  opposite: PalaceData;
  flanking: [PalaceData, PalaceData];
  nhiHop?: PalaceData;
}

export interface TaiChiPalaceMapping {
  tempName: string;
  originalPalace: PalaceData;
}

export interface PhiHoaPath {
  mutagen: 'Lộc' | 'Quyền' | 'Khoa' | 'Kỵ';
  starName: string;
  targetPalaceIndex: number;
  targetPalaceName: string;
  targetPalaceGanZhi: string;
  selfTransform: SelfTransformType;
}

export interface PhiHoaResult {
  sourcePalace: PalaceData;
  stem: string;
  paths: PhiHoaPath[];
}

export interface StarFormation {
  name: string;
  category: 'tinh_he' | 'vo_chinh_dieu' | 'sat_tinh_dac_dia' | 'tam_khong';
  summary: string;
}

const MUTAGEN_LABELS: ReadonlyArray<'Lộc' | 'Quyền' | 'Khoa' | 'Kỵ'> = [
  'Lộc',
  'Quyền',
  'Khoa',
  'Kỵ',
];

/**
 * Bảng 10 Thiên Can → Tứ Hóa [Lộc, Quyền, Khoa, Kỵ] khớp chuẩn mặc định của iztro.
 */
const STEM_FOUR_TRANSFORMS: Record<string, [string, string, string, string]> = {
  giáp: ['Liêm Trinh', 'Phá Quân', 'Vũ Khúc', 'Thái Dương'],
  ất: ['Thiên Cơ', 'Thiên Lương', 'Tử Vi', 'Thái Âm'],
  bính: ['Thiên Đồng', 'Thiên Cơ', 'Văn Xương', 'Liêm Trinh'],
  đinh: ['Thái Âm', 'Thiên Đồng', 'Thiên Cơ', 'Cự Môn'],
  mậu: ['Tham Lang', 'Thái Âm', 'Hữu Bật', 'Thiên Cơ'],
  kỷ: ['Vũ Khúc', 'Tham Lang', 'Thiên Lương', 'Văn Khúc'],
  canh: ['Thái Dương', 'Vũ Khúc', 'Thái Âm', 'Thiên Đồng'],
  tân: ['Cự Môn', 'Thái Dương', 'Văn Khúc', 'Văn Xương'],
  nhâm: ['Thiên Lương', 'Tử Vi', 'Tả Phụ', 'Vũ Khúc'],
  quý: ['Phá Quân', 'Cự Môn', 'Thái Âm', 'Tham Lang'],
};

/**
 * 6 cặp Địa Chi Nhị hợp: Tý↔Sửu, Dần↔Hợi, Mão↔Tuất, Thìn↔Dậu, Tỵ↔Thân, Ngọ↔Mùi.
 */
const NHI_HOP_BRANCH_MAP: Record<string, string> = {
  tý: 'Sửu',
  sửu: 'Tý',
  dần: 'Hợi',
  hợi: 'Dần',
  mão: 'Tuất',
  tuất: 'Mão',
  thìn: 'Dậu',
  dậu: 'Thìn',
  tỵ: 'Thân',
  thân: 'Tỵ',
  ngọ: 'Mùi',
  mùi: 'Ngọ',
};

/** Thứ tự 12 cung chức năng chuẩn theo vòng Mệnh → Huynh Đệ → ... → Phụ Mẫu */
const TAI_CHI_PALACE_NAMES = [
  'Mệnh',
  'Huynh Đệ',
  'Phu Thê',
  'Tử Tức',
  'Tài Bạch',
  'Tật Ách',
  'Thiên Di',
  'Nô Bộc',
  'Quan Lộc',
  'Điền Trạch',
  'Phúc Đức',
  'Phụ Mẫu',
] as const;

function normAscii(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function splitGanZhi(ganZhi: string): { stem: string; branch: string } {
  const parts = (ganZhi || '').normalize('NFC').trim().split(/\s+/).filter(Boolean);
  return {
    stem: parts[0] || '',
    branch: parts[1] || '',
  };
}

/**
 * Phân tích quan hệ cung quanh `palaceIndex`:
 * - Tam hợp: +4, +8
 * - Xung chiếu (Đối cung): +6
 * - 2 Giáp cung: +11, +1
 * - Nhị hợp: theo Địa Chi (Tý↔Sửu, Dần↔Hợi, Mão↔Tuất, Thìn↔Dậu, Tỵ↔Thân, Ngọ↔Mùi)
 */
export function analyzePalaceRelations(
  chart: NatalChart,
  palaceIndex: number
): PalaceRelations | null {
  const palaces = chart.palaces;
  if (!Array.isArray(palaces) || palaces.length !== 12) return null;
  const idx = ((palaceIndex % 12) + 12) % 12;
  const base = palaces[idx];
  if (!base) return null;

  const { branch } = splitGanZhi(base.ganZhi);
  const partnerBranch = NHI_HOP_BRANCH_MAP[branch.normalize('NFC').toLowerCase()];
  const nhiHop = partnerBranch
    ? palaces.find((p) => {
        const b = splitGanZhi(p.ganZhi).branch.normalize('NFC').toLowerCase();
        return b === partnerBranch.toLowerCase();
      })
    : undefined;

  return {
    base,
    tamHop: [palaces[(idx + 4) % 12], palaces[(idx + 8) % 12]],
    opposite: palaces[(idx + 6) % 12],
    flanking: [palaces[(idx + 11) % 12], palaces[(idx + 1) % 12]],
    nhiHop,
  };
}

/**
 * Lập Thái Cực (Chuyển cung): xoay 12 cung chức năng quanh `basePalaceIndex`
 * theo đúng chiều sắp xếp thực tế của `chart.palaces` (suy ra từ Mệnh → Huynh Đệ).
 */
export function rotatePalacesTaiChi(
  chart: NatalChart,
  basePalaceIndex: number
): TaiChiPalaceMapping[] {
  const palaces = chart.palaces;
  if (!Array.isArray(palaces) || palaces.length !== 12) return [];

  const menhIdx = palaces.findIndex((p) => normAscii(p.name).includes('menh'));
  const huynhDeIdx = palaces.findIndex((p) => normAscii(p.name).includes('huynh de'));

  // Xác định bước xoay (+1 hoặc +11 tức -1) khớp đúng thứ tự cung trên lá số
  let step = 11;
  if (menhIdx >= 0 && huynhDeIdx >= 0) {
    const rawStep = (huynhDeIdx - menhIdx + 12) % 12;
    if (rawStep === 1 || rawStep === 11) step = rawStep;
  }

  const baseIdx = ((basePalaceIndex % 12) + 12) % 12;
  return TAI_CHI_PALACE_NAMES.map((tempName, k) => {
    const targetIdx = (baseIdx + k * step) % 12;
    return {
      tempName,
      originalPalace: palaces[targetIdx],
    };
  });
}

/**
 * Phi cung Tứ Hóa từ Thiên Can của `sourcePalaceIndex` sang các cung đích:
 * - Trùng cung xuất phát → Tự Hóa Ly tâm (`ly_tam`)
 * - Rơi vào Đối cung (+6) → Tự Hóa Hướng tâm (`huong_tam`)
 * - Cung khác → Phi Hóa thường (`phi_hoa`)
 */
export function computePhiHoaFromPalace(
  chart: NatalChart,
  sourcePalaceIndex: number
): PhiHoaResult | null {
  const palaces = chart.palaces;
  if (!Array.isArray(palaces) || palaces.length !== 12) return null;

  const srcIdx = ((sourcePalaceIndex % 12) + 12) % 12;
  const sourcePalace = palaces[srcIdx];
  if (!sourcePalace) return null;

  const { stem } = splitGanZhi(sourcePalace.ganZhi);
  const stemKey = stem.normalize('NFC').toLowerCase();
  const transformStars = STEM_FOUR_TRANSFORMS[stemKey];
  if (!transformStars) return null;

  const paths: PhiHoaPath[] = [];
  for (let i = 0; i < 4; i++) {
    const mutagen = MUTAGEN_LABELS[i];
    const starName = transformStars[i];
    const targetKey = canonicalStarKey(starName);

    const targetPalaceIndex = palaces.findIndex((p) =>
      [...p.majorStars, ...p.minorStars].some((s) => canonicalStarKey(s.name) === targetKey)
    );
    if (targetPalaceIndex < 0) continue;

    const targetPalace = palaces[targetPalaceIndex];
    let selfTransform: SelfTransformType = 'phi_hoa';
    if (targetPalaceIndex === srcIdx) {
      selfTransform = 'ly_tam';
    } else if (targetPalaceIndex === (srcIdx + 6) % 12) {
      selfTransform = 'huong_tam';
    }

    paths.push({
      mutagen,
      starName,
      targetPalaceIndex,
      targetPalaceName: targetPalace.name,
      targetPalaceGanZhi: targetPalace.ganZhi,
      selfTransform,
    });
  }

  return {
    sourcePalace,
    stem,
    paths,
  };
}

/**
 * Nhận diện các Cách cục / Tinh hệ trên lá số kèm căn cứ cung & sao cụ thể.
 */
export function detectStarFormations(chart: NatalChart): StarFormation[] {
  const palaces = chart.palaces;
  if (!Array.isArray(palaces) || palaces.length !== 12) return [];

  const formations: StarFormation[] = [];
  const menhIdx = palaces.findIndex((p) => normAscii(p.name).includes('menh'));
  const quanIdx = palaces.findIndex((p) => normAscii(p.name).includes('quan loc'));
  const taiIdx = palaces.findIndex((p) => normAscii(p.name).includes('tai bach'));
  const phuTheIdx = palaces.findIndex((p) => normAscii(p.name).includes('phu the'));

  // 1. Nhóm tinh hệ trên Tam Hợp Mệnh – Tài – Quan
  if (menhIdx >= 0) {
    const tamHopPalaces = [palaces[menhIdx], palaces[(menhIdx + 4) % 12], palaces[(menhIdx + 8) % 12]];
    const majorInTamHop: Array<{ star: string; palace: string; brightness: string }> = [];
    for (const p of tamHopPalaces) {
      for (const s of p.majorStars) {
        majorInTamHop.push({
          star: s.name,
          palace: p.name,
          brightness: s.brightness || '',
        });
      }
    }

    const groups: Array<{ name: string; members: string[] }> = [
      {
        name: 'Tử Phủ Vũ Tướng Liêm',
        members: ['Tử Vi', 'Thiên Phủ', 'Vũ Khúc', 'Thiên Tướng', 'Liêm Trinh'],
      },
      {
        name: 'Sát Phá Tham',
        members: ['Thất Sát', 'Phá Quân', 'Tham Lang'],
      },
      {
        name: 'Cơ Nguyệt Đồng Lương',
        members: ['Thiên Cơ', 'Thái Âm', 'Thiên Đồng', 'Thiên Lương'],
      },
      {
        name: 'Cự Nhật',
        members: ['Cự Môn', 'Thái Dương'],
      },
    ];

    for (const g of groups) {
      const memberKeys = new Set(g.members.map(canonicalStarKey));
      const matched = majorInTamHop.filter((m) => memberKeys.has(canonicalStarKey(m.star)));
      if (matched.length >= 2) {
        const evidence = matched
          .map((m) => `${m.star}${m.brightness ? `(${m.brightness})` : ''} tại ${m.palace}`)
          .join(', ');
        formations.push({
          name: g.name,
          category: 'tinh_he',
          summary: `Tinh hệ ${g.name} trên Tam hợp Mệnh–Tài–Quan: ${evidence}`,
        });
      }
    }
  }

  // 2. Cung Vô Chính Diệu tại các cung trọng yếu (Mệnh, Quan Lộc, Tài Bạch, Phu Thê)
  for (const idx of [menhIdx, quanIdx, taiIdx, phuTheIdx]) {
    if (idx < 0) continue;
    const p = palaces[idx];
    if (p.majorStars.length === 0) {
      const opp = palaces[(idx + 6) % 12];
      const borrowed =
        opp?.majorStars
          .map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`)
          .join(', ') || 'Không có chính tinh';
      formations.push({
        name: `Vô Chính Diệu (${p.name})`,
        category: 'vo_chinh_dieu',
        summary: `Cung ${p.name} Vô Chính Diệu → mượn chính tinh Đối cung ${opp?.name || ''}: [${borrowed}]`,
      });
    }
  }

  // 3. Sát tinh đắc địa (Miếu / Vượng / Đắc) tại Mệnh – Quan – Tài
  const satTinhKeys = new Set(
    ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp'].map(canonicalStarKey)
  );
  const satDacDiaList: string[] = [];
  for (const idx of [menhIdx, quanIdx, taiIdx]) {
    if (idx < 0) continue;
    const p = palaces[idx];
    for (const s of [...p.minorStars, ...p.adjectiveStars]) {
      if (
        satTinhKeys.has(canonicalStarKey(s.name)) &&
        ['miếu', 'vượng', 'đắc'].includes((s.brightness || '').toLowerCase())
      ) {
        satDacDiaList.push(`${s.name}(${s.brightness}) tại ${p.name}`);
      }
    }
  }
  if (satDacDiaList.length > 0) {
    formations.push({
      name: 'Sát tinh đắc địa',
      category: 'sat_tinh_dac_dia',
      summary: `Sát tinh đắc/miếu/vượng địa tại Mệnh–Tài–Quan: ${satDacDiaList.join(', ')}`,
    });
  }

  // 4. Đắc Tam Không (cung Vô Chính Diệu ở Mệnh/Tài/Quan có từ 2 sao Tuần/Triệt/Thiên Không/Địa Không trong Tam Phương Tứ Chính)
  const tamKhongKeys = new Set(
    ['Tuần', 'Triệt', 'Thiên Không', 'Địa Không'].map(canonicalStarKey)
  );
  for (const idx of [menhIdx, quanIdx, taiIdx]) {
    if (idx < 0) continue;
    const p = palaces[idx];
    if (p.majorStars.length > 0) continue;
    const tptc = [p, palaces[(idx + 4) % 12], palaces[(idx + 8) % 12], palaces[(idx + 6) % 12]];
    const foundTamKhong: string[] = [];
    for (const tp of tptc) {
      for (const s of [...tp.minorStars, ...tp.adjectiveStars]) {
        if (tamKhongKeys.has(canonicalStarKey(s.name))) {
          foundTamKhong.push(`${s.name}@${tp.name}`);
        }
      }
    }
    if (foundTamKhong.length >= 2) {
      formations.push({
        name: `Đắc Tam Không (${p.name})`,
        category: 'tam_khong',
        summary: `Cung ${p.name} Vô Chính Diệu hội Tam Không: ${foundTamKhong.join(', ')}`,
      });
    }
  }

  return formations;
}

const PALACE_QUERY_PATTERNS: Array<{ pattern: RegExp; matchNames: string[] }> = [
  { pattern: /\b(cung menh|menh cung|ban menh|\bmenh\b)/, matchNames: ['menh'] },
  { pattern: /\b(quan loc|cung quan|su nghiep|cong danh)\b/, matchNames: ['quan loc'] },
  { pattern: /\b(tai bach|cung tai|tien bac|tai chinh)\b/, matchNames: ['tai bach'] },
  { pattern: /\b(phu the|hon nhan|vo chong|cung phu)\b/, matchNames: ['phu the'] },
  { pattern: /\b(dien trach|nha cua|bat dong san)\b/, matchNames: ['dien trach'] },
  { pattern: /\b(phuc duc|cung phuc)\b/, matchNames: ['phuc duc'] },
  { pattern: /\b(thien di|xuat hanh|ben ngoai)\b/, matchNames: ['thien di'] },
  { pattern: /\b(tat ach|suc khoe|benh tat)\b/, matchNames: ['tat ach'] },
  { pattern: /\b(no boc|giao huu|ban be|dong nghiep)\b/, matchNames: ['no boc', 'giao huu'] },
  { pattern: /\b(tu tuc|con cai)\b/, matchNames: ['tu tuc'] },
  { pattern: /\b(phu mau|cha me|bo me)\b/, matchNames: ['phu mau'] },
  { pattern: /\b(huynh de|anh chi em)\b/, matchNames: ['huynh de'] },
];

/**
 * Tìm tối đa 2 chỉ số cung chức năng được nhắc tới trong câu hỏi theo thứ tự xuất hiện.
 */
export function findPalaceIndexByQuery(chart: NatalChart, text: string): number[] {
  const norm = normAscii(text);
  if (!norm || !Array.isArray(chart.palaces)) return [];

  const hits: Array<{ pos: number; idx: number }> = [];
  for (const item of PALACE_QUERY_PATTERNS) {
    const m = item.pattern.exec(norm);
    if (!m) continue;
    const idx = chart.palaces.findIndex((p) => {
      const pNorm = normAscii(p.name);
      return item.matchNames.some((kw) => pNorm.includes(kw));
    });
    if (idx >= 0 && !hits.some((h) => h.idx === idx)) {
      hits.push({ pos: m.index, idx });
    }
  }

  hits.sort((a, b) => a.pos - b.pos);
  return hits.slice(0, 2).map((h) => h.idx);
}
