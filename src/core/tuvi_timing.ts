// ============================================================================
// tuvi_timing.ts — Engine Vận hạn 4 tầng, Sao Lưu đầy đủ, Mốc Âm/Dương
// & Phát hiện Trùng điệp / Ứng kỳ (thuần TypeScript, không import React)
// ============================================================================

import { Lunar } from 'lunar-typescript';
import type { NatalChart, PersonProfile } from './types';
import { getLunarDateInfo } from './calendar_engine';
import { getDailyHoroscope, getHoroscopeForDate } from './tuvi_engine';

export interface YearlyExtendedStar {
  name: string;
  palaceIndex: number;
  palaceName: string;
  nature: 'cat' | 'hung' | 'trung';
}

export interface MonthlyTimingDetail {
  month: number;
  lunarSpan: string;
  lunarPalaceIndex: number;
  lunarPalaceName: string;
  supportSignals: string[];
  obstacleSignals: string[];
  isConflicted: boolean;
  layerCount: number;
  supportScore: number;
  obstacleScore: number;
}

export interface YearHotspot {
  palaceIndex: number;
  palaceName: string;
  supportSignals: string[];
  obstacleSignals: string[];
  isConflicted: boolean;
  layerCount: number;
}

export interface TimingOverlapResult {
  targetYear: number;
  targetPalaceName?: string;
  yearHotspots: YearHotspot[];
  topSupportMonths: MonthlyTimingDetail[];
  topCautionMonths: MonthlyTimingDetail[];
  monthlyDetails: MonthlyTimingDetail[];
}

const DIA_CHI_ORDER = [
  'Tý',
  'Sửu',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
] as const;

/** Bảng chuẩn hóa tên sao Lưu rút gọn từ iztro sang tên tiếng Việt đầy đủ + tính chất cát/hung */
const IZTRO_LUU_STAR_META: Record<string, { label: string; nature: 'cat' | 'hung' | 'trung' }> = {
  'Lưu Lộc': { label: 'Lưu Lộc Tồn', nature: 'cat' },
  'Lưu Dương': { label: 'Lưu Kình Dương', nature: 'hung' },
  'Lưu Đà': { label: 'Lưu Đà La', nature: 'hung' },
  'Lưu Mã': { label: 'Lưu Thiên Mã', nature: 'cat' },
  'Lưu Khôi': { label: 'Lưu Thiên Khôi', nature: 'cat' },
  'Lưu Việt': { label: 'Lưu Thiên Việt', nature: 'cat' },
  'Lưu Xương': { label: 'Lưu Văn Xương', nature: 'cat' },
  'Lưu Khúc': { label: 'Lưu Văn Khúc', nature: 'cat' },
  'Lưu Loan': { label: 'Lưu Hồng Loan', nature: 'cat' },
  'Lưu Hỷ': { label: 'Lưu Thiên Hỉ', nature: 'cat' },
  'Niên Giải': { label: 'Niên Giải', nature: 'cat' },
};

const HAN_CHI_TO_VI: Record<string, string> = {
  子: 'Tý',
  丑: 'Sửu',
  寅: 'Dần',
  卯: 'Mão',
  辰: 'Thìn',
  巳: 'Tỵ',
  午: 'Ngọ',
  未: 'Mùi',
  申: 'Thân',
  酉: 'Dậu',
  戌: 'Tuất',
  亥: 'Hợi',
};

const timingSummaryCache = new Map<string, string>();

function extractBranch(ganZhi: string): string {
  const parts = (ganZhi || '').normalize('NFC').trim().split(/\s+/);
  return parts[1] || '';
}

function normalizeBranchName(rawBranch: string): string {
  const trimmed = (rawBranch || '').normalize('NFC').trim();
  if (HAN_CHI_TO_VI[trimmed]) return HAN_CHI_TO_VI[trimmed];
  return trimmed;
}

/**
 * Tổng hợp đầy đủ Sao Lưu của năm `year`:
 * 1) Sao Lưu từ iztro (`yearly.palaceOverlays`)
 * 2) Lưu Thái Tuế (`Tuế Kiện`), Lưu Tang Môn, Lưu Bạch Hổ từ `yearly.yearlyDecStar.suiqian12`
 * 3) Lưu Thiên Khốc (khởi Ngọ = Tý, đi nghịch) & Lưu Thiên Hư (khởi Ngọ = Tý, đi thuận) theo Địa Chi năm
 */
export function getYearlyExtendedStars(
  profile: PersonProfile,
  chart: NatalChart,
  year: number
): YearlyExtendedStar[] {
  const result: YearlyExtendedStar[] = [];
  if (!Array.isArray(chart.palaces) || chart.palaces.length !== 12) return result;

  const midYearDate = `${year}-06-15`;
  const horo = getDailyHoroscope(profile, midYearDate, profile.birthTimeIndex);
  const rawHoro = getHoroscopeForDate(profile, midYearDate, profile.birthTimeIndex);

  // 1. Sao Lưu chuẩn của iztro (Lưu Lộc, Lưu Dương, Lưu Đà, Lưu Mã, Khôi, Việt, Xương, Khúc, Loan, Hỷ...)
  for (const ov of horo.yearly.palaceOverlays) {
    const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
    for (const st of ov.stars) {
      const rawName = (st.name || '').normalize('NFC').trim();
      const meta = IZTRO_LUU_STAR_META[rawName];
      if (!meta) continue;
      result.push({
        name: meta.label,
        palaceIndex: ov.palaceIndex,
        palaceName: pName,
        nature: meta.nature,
      });
    }
  }

  // 2. Lưu Thái Tuế, Lưu Tang Môn, Lưu Bạch Hổ từ vòng suiqian12 của iztro
  const suiqian12: unknown = rawHoro?.yearly?.yearlyDecStar?.suiqian12;
  if (Array.isArray(suiqian12) && suiqian12.length === 12) {
    for (let idx = 0; idx < 12; idx++) {
      const starName = String(suiqian12[idx] || '').normalize('NFC').trim();
      const pName = chart.palaces[idx]?.name || `Cung #${idx + 1}`;
      if (starName === 'Tuế Kiện') {
        result.push({ name: 'Lưu Thái Tuế', palaceIndex: idx, palaceName: pName, nature: 'trung' });
      } else if (starName === 'Tang Môn') {
        result.push({ name: 'Lưu Tang Môn', palaceIndex: idx, palaceName: pName, nature: 'hung' });
      } else if (starName === 'Bạch Hổ') {
        result.push({ name: 'Lưu Bạch Hổ', palaceIndex: idx, palaceName: pName, nature: 'hung' });
      }
    }
  }

  // 3. Lưu Thiên Khốc & Lưu Thiên Hư theo Địa Chi năm Lưu Niên
  // Quy tắc Nam phái: tại năm Tý cả hai đóng ở Ngọ (index 6);
  // mỗi năm kế tiếp Lưu Thiên Khốc đi nghịch 1 cung, Lưu Thiên Hư đi thuận 1 cung.
  const yearlyBranch = normalizeBranchName(String(rawHoro?.yearly?.earthlyBranch || ''));
  const branchIdx = DIA_CHI_ORDER.findIndex(
    (b) => b.toLowerCase() === yearlyBranch.toLowerCase()
  );
  if (branchIdx >= 0) {
    const ngoIdx = 6;
    const khocBranch = DIA_CHI_ORDER[(ngoIdx - branchIdx + 12) % 12];
    const huBranch = DIA_CHI_ORDER[(ngoIdx + branchIdx) % 12];

    const khocPalaceIdx = chart.palaces.findIndex(
      (p) => extractBranch(p.ganZhi).toLowerCase() === khocBranch.toLowerCase()
    );
    const huPalaceIdx = chart.palaces.findIndex(
      (p) => extractBranch(p.ganZhi).toLowerCase() === huBranch.toLowerCase()
    );

    if (khocPalaceIdx >= 0) {
      result.push({
        name: 'Lưu Thiên Khốc',
        palaceIndex: khocPalaceIdx,
        palaceName: chart.palaces[khocPalaceIdx].name,
        nature: 'hung',
      });
    }
    if (huPalaceIdx >= 0) {
      result.push({
        name: 'Lưu Thiên Hư',
        palaceIndex: huPalaceIdx,
        palaceName: chart.palaces[huPalaceIdx].name,
        nature: 'hung',
      });
    }
  }

  return result;
}

/**
 * Quy đổi tháng Âm lịch (có hỗ trợ tháng nhuận) sang ngày Dương lịch giữa tháng (~mùng 15 ÂL).
 * Nếu năm đó không có tháng nhuận tương ứng, tự động fallback về tháng thường.
 */
export function resolveLunarMonthToSolarMidDate(
  lunarYear: number,
  lunarMonth: number,
  isLeap = false
): { year: number; month: number; day: number; iso: string; label: string; usedLeap: boolean } | null {
  const safeMonth = Math.min(12, Math.max(1, lunarMonth));
  const tryCreate = (mVal: number, dVal: number) => {
    const l = Lunar.fromYmd(lunarYear, mVal, dVal);
    return l.getSolar();
  };

  let solar: ReturnType<ReturnType<typeof Lunar.fromYmd>['getSolar']> | null = null;
  let usedLeap = isLeap;

  if (isLeap) {
    try {
      solar = tryCreate(-safeMonth, 15);
    } catch {
      try {
        solar = tryCreate(-safeMonth, 14);
      } catch {
        usedLeap = false;
      }
    }
  }

  if (!solar) {
    try {
      solar = tryCreate(safeMonth, 15);
    } catch {
      try {
        solar = tryCreate(safeMonth, 14);
      } catch {
        return null;
      }
    }
  }

  const y = solar.getYear();
  const m = solar.getMonth();
  const d = solar.getDay();
  return {
    year: y,
    month: m,
    day: d,
    iso: `${y}-${m}-${d}`,
    label: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`,
    usedLeap,
  };
}

/**
 * Xác định khoảng giao tháng Âm lịch của 1 tháng Dương lịch (tính từ ngày 1 đến ngày cuối tháng).
 */
export function getSolarMonthLunarSpan(year: number, month: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  const start = getLunarDateInfo(year, month, 1);
  const end = getLunarDateInfo(year, month, lastDay);
  if (start.lunarMonthName === end.lunarMonthName) {
    return `${start.lunarMonthName} ÂL`;
  }
  return `giao ${start.lunarMonthName}–${end.lunarMonthName} ÂL`;
}

function classifyMutagen(mutagenText: string): 'cat' | 'hung' | null {
  if (/Hóa\s+(Lộc|Quyền|Khoa)/i.test(mutagenText)) return 'cat';
  if (/Hóa\s+Kỵ/i.test(mutagenText)) return 'hung';
  return null;
}

/**
 * Phân tích Trùng điệp 4 tầng (Tiên Thiên → Đại Vận → Lưu Niên → Lưu Nguyệt) cho năm `targetYear`.
 * Tách bạch tín hiệu Hỗ trợ (Cát) và Cản trở (Hung) kèm căn cứ từng tầng.
 */
export function analyzeTimingOverlap(
  profile: PersonProfile,
  chart: NatalChart,
  targetYear: number,
  targetPalaceIndex?: number
): TimingOverlapResult {
  const palaces = chart.palaces || [];
  const baseSupports: string[][] = Array.from({ length: 12 }, () => []);
  const baseObstacles: string[][] = Array.from({ length: 12 }, () => []);
  const baseLayers: Set<string>[] = Array.from({ length: 12 }, () => new Set<string>());

  // 1. Tầng Tiên Thiên (gốc)
  palaces.forEach((p, idx) => {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (!s.mutagen) continue;
      if (['Lộc', 'Quyền', 'Khoa'].includes(s.mutagen)) {
        baseSupports[idx].push(`[Gốc] ${s.name} Hóa ${s.mutagen}`);
        baseLayers[idx].add('Gốc');
      } else if (s.mutagen === 'Kỵ') {
        baseObstacles[idx].push(`[Gốc] ${s.name} Hóa Kỵ`);
        baseLayers[idx].add('Gốc');
      }
    }
  });

  // 2. Tầng Đại Vận & 3. Tầng Lưu Niên
  const midYearHoro = getDailyHoroscope(profile, `${targetYear}-06-15`, profile.birthTimeIndex);

  for (const ov of midYearHoro.decadal?.palaceOverlays || []) {
    for (const mu of ov.mutagens) {
      const kind = classifyMutagen(mu);
      if (kind === 'cat') {
        baseSupports[ov.palaceIndex].push(`[Đại Vận] ${mu}`);
        baseLayers[ov.palaceIndex].add('Đại Vận');
      } else if (kind === 'hung') {
        baseObstacles[ov.palaceIndex].push(`[Đại Vận] ${mu}`);
        baseLayers[ov.palaceIndex].add('Đại Vận');
      }
    }
  }

  for (const ov of midYearHoro.yearly.palaceOverlays) {
    for (const mu of ov.mutagens) {
      const kind = classifyMutagen(mu);
      if (kind === 'cat') {
        baseSupports[ov.palaceIndex].push(`[Lưu Niên] ${mu}`);
        baseLayers[ov.palaceIndex].add('Lưu Niên');
      } else if (kind === 'hung') {
        baseObstacles[ov.palaceIndex].push(`[Lưu Niên] ${mu}`);
        baseLayers[ov.palaceIndex].add('Lưu Niên');
      }
    }
  }

  const extendedYearlyStars = getYearlyExtendedStars(profile, chart, targetYear);
  for (const st of extendedYearlyStars) {
    if (st.nature === 'cat') {
      baseSupports[st.palaceIndex].push(`[Lưu Niên] ${st.name}`);
      baseLayers[st.palaceIndex].add('Lưu Niên');
    } else if (st.nature === 'hung') {
      baseObstacles[st.palaceIndex].push(`[Lưu Niên] ${st.name}`);
      baseLayers[st.palaceIndex].add('Lưu Niên');
    }
  }

  // Điểm nóng 3 tầng nền của cả năm
  const yearHotspots: YearHotspot[] = palaces
    .map((p, idx) => ({
      palaceIndex: idx,
      palaceName: p.name,
      supportSignals: baseSupports[idx],
      obstacleSignals: baseObstacles[idx],
      isConflicted: baseSupports[idx].length > 0 && baseObstacles[idx].length > 0,
      layerCount: baseLayers[idx].size,
    }))
    .filter((h) => h.layerCount >= 2 || h.supportSignals.length + h.obstacleSignals.length >= 2)
    .sort((a, b) => {
      if (b.layerCount !== a.layerCount) return b.layerCount - a.layerCount;
      return (
        b.supportSignals.length +
        b.obstacleSignals.length -
        (a.supportSignals.length + a.obstacleSignals.length)
      );
    })
    .slice(0, 3);

  // Tập cung Tam Phương Tứ Chính nếu user hỏi đích danh 1 cung chức năng
  const focusPalaceSet =
    typeof targetPalaceIndex === 'number' && targetPalaceIndex >= 0
      ? new Set([
          targetPalaceIndex,
          (targetPalaceIndex + 4) % 12,
          (targetPalaceIndex + 8) % 12,
          (targetPalaceIndex + 6) % 12,
        ])
      : null;

  // 4. Quét 12 tháng Lưu Nguyệt để phát hiện Trùng điệp 4 tầng
  const monthlyDetails: MonthlyTimingDetail[] = [];
  for (let month = 1; month <= 12; month++) {
    const mHoro = getDailyHoroscope(
      profile,
      `${targetYear}-${month}-15`,
      profile.birthTimeIndex
    );
    const lunarSpan = getSolarMonthLunarSpan(targetYear, month);
    const lIdx = mHoro.monthly.soulPalaceIndex;
    const lName = palaces[lIdx]?.name || `Cung #${lIdx + 1}`;

    const supportSignals: string[] = [];
    const obstacleSignals: string[] = [];
    const activeLayers = new Set<string>();

    // Gom tín hiệu từ 3 tầng nền tại cung Lưu Nguyệt (hoặc cung mục tiêu nếu được chỉ định)
    const inspectIndices = focusPalaceSet ? Array.from(focusPalaceSet) : [lIdx];
    for (const idx of inspectIndices) {
      const pTag = focusPalaceSet && idx !== targetPalaceIndex ? `@${palaces[idx]?.name}` : '';
      for (const s of baseSupports[idx]) {
        supportSignals.push(`${s}${pTag}`);
        if (s.startsWith('[Gốc]')) activeLayers.add('Gốc');
        if (s.startsWith('[Đại Vận]')) activeLayers.add('Đại Vận');
        if (s.startsWith('[Lưu Niên]')) activeLayers.add('Lưu Niên');
      }
      for (const o of baseObstacles[idx]) {
        obstacleSignals.push(`${o}${pTag}`);
        if (o.startsWith('[Gốc]')) activeLayers.add('Gốc');
        if (o.startsWith('[Đại Vận]')) activeLayers.add('Đại Vận');
        if (o.startsWith('[Lưu Niên]')) activeLayers.add('Lưu Niên');
      }
    }

    // Tầng Lưu Nguyệt: Tứ Hóa Lưu Nguyệt rơi vào vùng đang xét
    for (const ov of mHoro.monthly.palaceOverlays) {
      if (focusPalaceSet && !focusPalaceSet.has(ov.palaceIndex)) continue;
      if (!focusPalaceSet && ov.palaceIndex !== lIdx) continue;
      const pTag =
        focusPalaceSet && ov.palaceIndex !== targetPalaceIndex
          ? `@${palaces[ov.palaceIndex]?.name}`
          : '';
      for (const mu of ov.mutagens) {
        const kind = classifyMutagen(mu);
        if (kind === 'cat') {
          supportSignals.push(`[Lưu Nguyệt] ${mu}${pTag}`);
          activeLayers.add('Lưu Nguyệt');
        } else if (kind === 'hung') {
          obstacleSignals.push(`[Lưu Nguyệt] ${mu}${pTag}`);
          activeLayers.add('Lưu Nguyệt');
        }
      }
    }

    if (focusPalaceSet && focusPalaceSet.has(lIdx)) {
      supportSignals.push(`[Lưu Nguyệt] Mệnh tháng đóng tại ${lName}`);
      activeLayers.add('Lưu Nguyệt');
    }

    const supportScore = supportSignals.length + (activeLayers.has('Lưu Nguyệt') ? 1 : 0);
    const obstacleScore = obstacleSignals.length;
    monthlyDetails.push({
      month,
      lunarSpan,
      lunarPalaceIndex: lIdx,
      lunarPalaceName: lName,
      supportSignals: supportSignals.slice(0, 5),
      obstacleSignals: obstacleSignals.slice(0, 5),
      isConflicted: supportSignals.length > 0 && obstacleSignals.length > 0,
      layerCount: activeLayers.size,
      supportScore,
      obstacleScore,
    });
  }

  const topSupportMonths = [...monthlyDetails]
    .filter((m) => m.supportSignals.length > 0)
    .sort((a, b) => {
      const netA = a.supportScore - a.obstacleScore;
      const netB = b.supportScore - b.obstacleScore;
      if (netB !== netA) return netB - netA;
      return b.layerCount - a.layerCount;
    })
    .slice(0, 3);

  const topCautionMonths = [...monthlyDetails]
    .filter((m) => m.obstacleSignals.length > 0)
    .sort((a, b) => {
      if (b.obstacleScore !== a.obstacleScore) return b.obstacleScore - a.obstacleScore;
      return b.layerCount - a.layerCount;
    })
    .slice(0, 3);

  return {
    targetYear,
    targetPalaceName:
      typeof targetPalaceIndex === 'number' ? palaces[targetPalaceIndex]?.name : undefined,
    yearHotspots,
    topSupportMonths,
    topCautionMonths,
    monthlyDetails,
  };
}

/**
 * Định dạng gọn kết quả Trùng điệp 4 tầng & Ứng kỳ để bơm vào context AI.
 */
export function formatTimingOverlapSummary(
  profile: PersonProfile,
  chart: NatalChart,
  targetYear: number,
  targetPalaceIndex?: number
): string {
  const cacheKey = `${profile.id}|${profile.solarBirthDate}|${profile.birthTimeIndex}|${targetYear}|${
    typeof targetPalaceIndex === 'number' ? targetPalaceIndex : 'ALL'
  }`;
  const hit = timingSummaryCache.get(cacheKey);
  if (hit !== undefined) return hit;

  const res = analyzeTimingOverlap(profile, chart, targetYear, targetPalaceIndex);
  const lines: string[] = [
    `• Phân tích Trùng điệp 4 tầng năm ${targetYear}${
      res.targetPalaceName ? ` (trọng tâm Tam Phương Tứ Chính cung ${res.targetPalaceName})` : ''
    }:`,
  ];

  if (res.yearHotspots.length > 0) {
    for (const h of res.yearHotspots) {
      const cat = h.supportSignals.slice(0, 3).join(', ') || 'Không rõ';
      const hung = h.obstacleSignals.slice(0, 3).join(', ') || 'Không có';
      lines.push(
        `  - Điểm hội ${h.layerCount} tầng tại cung ${h.palaceName}${
          h.isConflicted ? ' [Tín hiệu trái chiều]' : ''
        }: Hỗ trợ (${cat}) | Cản trở (${hung})`
      );
    }
  }

  if (res.topSupportMonths.length > 0) {
    lines.push(
      `  - Tháng có tín hiệu Hỗ trợ nổi bật: ${res.topSupportMonths
        .map(
          (m) =>
            `Tháng ${m.month}/${targetYear} (${m.lunarSpan}, Lưu Nguyệt@${m.lunarPalaceName}${
              m.isConflicted ? ', lưu ý trái chiều' : ''
            }): [${m.supportSignals.slice(0, 3).join('; ')}]${
              m.obstacleSignals.length > 0
                ? ` / Cản trở: [${m.obstacleSignals.slice(0, 2).join('; ')}]`
                : ''
            }`
        )
        .join(' | ')}`
    );
  }

  if (res.topCautionMonths.length > 0) {
    lines.push(
      `  - Tháng cần thận trọng / tín hiệu Cản trở: ${res.topCautionMonths
        .map(
          (m) =>
            `Tháng ${m.month}/${targetYear} (${m.lunarSpan}, Lưu Nguyệt@${m.lunarPalaceName}): [${m.obstacleSignals
              .slice(0, 3)
              .join('; ')}]${
              m.supportSignals.length > 0
                ? ` / Hỗ trợ đi kèm: [${m.supportSignals.slice(0, 2).join('; ')}]`
                : ''
            }`
        )
        .join(' | ')}`
    );
  }

  const out = lines.join('\n');
  timingSummaryCache.set(cacheKey, out);
  return out;
}
