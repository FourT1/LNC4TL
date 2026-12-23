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
import { getChartInterpretation } from './tuvi/interpretation';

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
