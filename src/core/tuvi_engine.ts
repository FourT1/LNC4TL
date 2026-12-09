// ============================================================================
// tuvi_engine.ts — Tử Vi (Purple Star Astrology) engine
// Wrapper around `iztro` library for natal chart & horoscope computation
// Map sao/cung: ./tuvi/star_mapping; lời luận: ./tuvi/interpretation(_tables)
// ============================================================================

import { astro } from 'iztro';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  PalaceData,
  StarData,
  HoroscopeOverlay,
} from './types';
import { dmyToIso, formatDMY, currentHourIndex } from './calendar_engine';
import { validateSolarBirthDate, isValidBirthTimeIndex } from './auth';
import {
  MUTAGEN_ORDER,
  canonicalStarKey,
  getPalaceGanZhi,
  mapPalace,
  mapStar,
  normalizeStarDisplayName,
} from './tuvi/star_mapping';
import { getChartInterpretation, majorsOf, nfcVi, starLabel } from './tuvi/interpretation';
import { LUU_STAR_TEXT, PALACE_AREA, YEARLY_MUTAGEN_HINT } from './tuvi/interpretation_tables';
import { starShortDesc } from './tuvi/star_rules';

export { canonicalStarKey, normalizeStarDisplayName } from './tuvi/star_mapping';
export { getChartInterpretation } from './tuvi/interpretation';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Cache lá số iztro theo thông tin sinh */
const astroCache = new Map<string, ReturnType<typeof astro.astrolabeBySolarDate>>();
function getAstrolabe(p: PersonProfile) {
  const key = `${p.id}|${p.solarBirthDate}|${p.birthTimeIndex}|${p.gender}`;
  let a = astroCache.get(key);
  if (!a) { a = astro.astrolabeBySolarDate(dmyToIso(p.solarBirthDate), p.birthTimeIndex, p.gender === '男' ? '男' : '女', true, 'vi-VN'); astroCache.set(key, a); }
  return a;
}

/** Hồ sơ có đủ ngày sinh hợp lệ và giờ sinh 0..12 để lập lá số iztro */
function hasValidBirthInput(profile: PersonProfile): boolean {
  return (
    Boolean(profile?.solarBirthDate) &&
    validateSolarBirthDate(profile.solarBirthDate) &&
    isValidBirthTimeIndex(profile.birthTimeIndex) &&
    profile.birthTimeIndex >= 0 &&
    profile.birthTimeIndex <= 12
  );
}

// ---------------------------------------------------------------------------
// Main: getNatalChart
// ---------------------------------------------------------------------------

/**
 * Tạo lá số Tử Vi tiên thiên từ thông tin sinh.
 * @param profile - Thông tin cá nhân (PersonProfile)
 * @returns NatalChart - Lá số đầy đủ
 */
export function getNatalChart(profile: PersonProfile): NatalChart {
  if (!hasValidBirthInput(profile)) {
    return {
      profileId: profile?.id ?? '',
      solarDate: '',
      lunarDate: '',
      soul: '',
      body: '',
      fiveElement: '',
      palaces: [],
    };
  }
  try {
    const astrolabe = getAstrolabe(profile);

    // Map 12 palaces
    const palaces: PalaceData[] = [];
    if (Array.isArray(astrolabe.palaces)) {
      astrolabe.palaces.forEach((palace: any, index: number) => {
        const mapped = mapPalace(palace, index);
        // Override ganZhi with safer extraction
        mapped.ganZhi = getPalaceGanZhi(palace) || mapped.ganZhi;
        palaces.push(mapped);
      });
    }

    const bodyIdx = palaces.findIndex((p) => p.isBodyPalace);
    const chart: NatalChart = {
      profileId: profile.id,
      solarDate: formatDMY(astrolabe.solarDate ?? dmyToIso(profile.solarBirthDate)),
      lunarDate: astrolabe.lunarDate ?? '',
      soul: astrolabe.soul ?? '',
      body: astrolabe.body ?? '',
      fiveElement: astrolabe.fiveElementsClass ?? '',
      bodyPalaceIndex: bodyIdx >= 0 ? bodyIdx : undefined,
      bodyPalaceName: bodyIdx >= 0 ? palaces[bodyIdx].name : undefined,
      palaces,
    };
    chart.interpretation = getChartInterpretation(chart);
    return chart;
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi tạo lá số cho ${profile.id}:`, error);
    // Return minimal fallback chart
    return {
      profileId: profile.id,
      solarDate: formatDMY(dmyToIso(profile.solarBirthDate)),
      lunarDate: '',
      soul: '',
      body: '',
      fiveElement: '',
      palaces: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Main: getDailyHoroscope
// ---------------------------------------------------------------------------

/**
 * Lấy Lưu Niên/Nguyệt/Nhật/Thời overlay cho một ngày cụ thể.
 * @param profile - Thông tin cá nhân
 * @param date - Ngày dương lịch dạng 'YYYY-M-D'
 * @returns DailyHoroscope - Dữ liệu horoscope đầy đủ
 */
export function getDailyHoroscope(
  profile: PersonProfile,
  date: string,
  timeIndex?: number,
): DailyHoroscope {
  if (!hasValidBirthInput(profile)) {
    const emptyOverlay: HoroscopeOverlay = { palaceOverlays: [], soulPalaceIndex: 0 };
    return {
      profileId: profile?.id ?? '',
      date,
      yearly: emptyOverlay,
      monthly: emptyOverlay,
      daily: emptyOverlay,
      hourly: emptyOverlay,
    };
  }
  try {
    const astrolabe = getAstrolabe(profile);

    const resolvedTimeIndex = timeIndex ?? currentHourIndex();
    const horoscope = astrolabe.horoscope(date, resolvedTimeIndex);

    /**
     * Map a horoscope scope (yearly/monthly/daily/hourly) to HoroscopeOverlay.
     * iztro scope shape: { index, stars: Star[12][], mutagen: [Lộc, Quyền, Khoa, Kỵ] }
     * - index: vị trí cung Mệnh lưu trên lưới 12 cung
     * - stars[i]: các sao lưu rơi vào cung i (tên có hậu tố "(n)/(y)/(m)/(d)/(h)")
     * - mutagen: tên 4 sao chính tinh/phụ tinh được Tứ Hóa lưu
     */
    function mapHoroscopeScope(scope: any, scopeType: StarData['type']): HoroscopeOverlay {
      const palaceOverlays: HoroscopeOverlay['palaceOverlays'] = [];
      if (!scope) return { palaceOverlays, soulPalaceIndex: 0 };

      const soulPalaceIndex: number = typeof scope.index === 'number' ? scope.index : 0;
      const mutagenStars: string[] = Array.isArray(scope.mutagen) ? scope.mutagen : [];

      for (let idx = 0; idx < 12; idx++) {
        // Sao lưu của scope rơi vào cung idx
        const scopeStars: any[] = Array.isArray(scope.stars?.[idx]) ? scope.stars[idx] : [];
        const stars: StarData[] = scopeStars.map((s) => ({
          ...mapStar(s, scopeType),
          name: String(s?.name ?? '').replace(/\([a-z]\)$/, ''),
        }));

        // Tứ Hóa lưu: sao gốc (trong cung idx) bị Hóa theo can của scope (dùng canonicalStarKey)
        const natal = astrolabe.palaces?.[idx];
        const natalKeys = new Set<string>(
          [...(natal?.majorStars ?? []), ...(natal?.minorStars ?? [])].map((s: any) =>
            canonicalStarKey(s?.name ?? '')
          ),
        );
        const mutagens: string[] = [];
        mutagenStars.forEach((starName, mIdx) => {
          const normName = normalizeStarDisplayName(starName);
          if (natalKeys.has(canonicalStarKey(normName))) {
            mutagens.push(`${normName} Hóa ${MUTAGEN_ORDER[mIdx]}`);
          }
        });

        palaceOverlays.push({ palaceIndex: idx, stars, mutagens });
      }

      return { palaceOverlays, soulPalaceIndex };
    }

    return {
      profileId: profile.id,
      date,
      decadal: mapHoroscopeScope(horoscope?.decadal, 'yearly'),
      age: mapHoroscopeScope(horoscope?.age, 'yearly'),
      yearly: mapHoroscopeScope(horoscope?.yearly, 'yearly'),
      monthly: mapHoroscopeScope(horoscope?.monthly, 'monthly'),
      daily: mapHoroscopeScope(horoscope?.daily, 'daily'),
      hourly: mapHoroscopeScope(horoscope?.hourly, 'hourly'),
    };
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi lấy horoscope ${profile.id} cho ngày ${date}:`, error);
    const emptyOverlay: HoroscopeOverlay = { palaceOverlays: [], soulPalaceIndex: 0 };
    return {
      profileId: profile.id,
      date,
      yearly: emptyOverlay,
      monthly: emptyOverlay,
      daily: emptyOverlay,
      hourly: emptyOverlay,
    };
  }
}

/**
 * Luận vận hạn trong năm (Lưu niên) của ngày `date` ('YYYY-M-D').
 */
export function getYearlyFortune(profile: PersonProfile, chart: NatalChart, date: string): string[] {
  const lines: string[] = [];
  const yearly = getDailyHoroscope(profile, date).yearly;
  if (!yearly.palaceOverlays.length) return lines;

  const bare = (i: number) => nfcVi(chart.palaces?.[i]?.name ?? '').replace(/^Cung\s+/, '');
  const areaOf = (i: number) => (PALACE_AREA[bare(i)] ? ` (${PALACE_AREA[bare(i)]})` : '');

  try {
    const y: any = getAstrolabe(profile).horoscope(date).yearly;
    if (y?.heavenlyStem && y?.earthlyBranch) lines.push(`Năm ${y.heavenlyStem} ${y.earthlyBranch}.`);
  } catch {
    /* bỏ qua can chi năm */
  }

  const si = yearly.soulPalaceIndex;
  if (chart.palaces?.[si]) {
    const { stars, borrowed } = majorsOf(chart, si);
    lines.push(
      `Mệnh lưu niên đóng tại cung ${bare(si)}${areaOf(si)}: trọng tâm của năm xoay quanh lĩnh vực này.` +
        (stars.length ? ` Chính tinh${borrowed ? ' (mượn cung xung chiếu)' : ''}: ${stars.map(starLabel).join(', ')}.` : ''),
    );
    for (const s of stars) {
      const d = starShortDesc(s.name);
      if (d) lines.push(`${s.name}: ${d}`);
    }
  }

  for (const o of yearly.palaceOverlays) {
    for (const m of o.mutagens) {
      const key = Object.keys(YEARLY_MUTAGEN_HINT).find((k) => m.endsWith(`Hóa ${k}`));
      lines.push(
        `${m} tại cung ${bare(o.palaceIndex)}${areaOf(o.palaceIndex)}` +
          (key ? `: năm nay lĩnh vực này ${YEARLY_MUTAGEN_HINT[key]}.` : '.'),
      );
    }
  }

  for (const o of yearly.palaceOverlays) {
    const items = o.stars
      .map((s) => s.name)
      .filter(Boolean)
      .map((n) => (LUU_STAR_TEXT[nfcVi(n)] ? `${n} (${LUU_STAR_TEXT[nfcVi(n)]})` : n));
    if (items.length) lines.push(`Sao lưu tại cung ${bare(o.palaceIndex)}${areaOf(o.palaceIndex)}: ${items.join(', ')}.`);
  }

  lines.push('Lời khuyên: tận dụng các cung có Hóa Lộc, Hóa Quyền, Hóa Khoa và sao cát để chủ động hành động; với cung có Hóa Kỵ hoặc sát tinh lưu, nên thận trọng, tránh quyết định vội vàng.');
  return lines;
}

// ---------------------------------------------------------------------------
// Main: getHoroscopeForDate (raw data)
// ---------------------------------------------------------------------------

/**
 * Lấy dữ liệu thô từ iztro cho một ngày (dùng cho debug/advanced).
 * @param profile - Thông tin cá nhân
 * @param solarDateStr - Ngày dương lịch dạng 'YYYY-M-D'
 * @param timeIndex - Chỉ số giờ (0-12)
 */
export function getHoroscopeForDate(
  profile: PersonProfile,
  solarDateStr: string,
  timeIndex?: number,
): any {
  if (!hasValidBirthInput(profile)) {
    return null;
  }
  try {
    const astrolabe = getAstrolabe(profile);

    const resolvedTimeIndex = timeIndex ?? 0;
    return astrolabe.horoscope(solarDateStr, resolvedTimeIndex);
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi lấy raw horoscope:`, error);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Utility: Find palace by name
// ---------------------------------------------------------------------------

/**
 * Tìm cung theo tên trong lá số.
 * @param chart - Lá số NatalChart
 * @param name - Tên cung (tiếng Việt, e.g. "Mệnh", "Phu Thê")
 */
export function findPalaceByName(chart: NatalChart, name: string): PalaceData | undefined {
  return chart.palaces.find((p) => {
    const pName = p.name.toLowerCase();
    const searchName = name.toLowerCase();
    return pName === searchName || pName.includes(searchName);
  });
}

/**
 * Lấy tất cả sao trong một cung (gộp chính tinh, phụ tinh, tạp diệu).
 */
export function getAllStarsInPalace(palace: PalaceData): StarData[] {
  return [
    ...palace.majorStars,
    ...palace.minorStars,
    ...palace.adjectiveStars,
  ];
}
