// ============================================================================
// calendar_engine.ts — Âm lịch & Hán-Việt dictionary engine
// Wrapper around `lunar-typescript` with complete Vietnamese translation
// Từ điển Hán-Việt: ./calendar/han_viet_dict, ./calendar/can_chi; ngày lễ: ./calendar/holidays
// ============================================================================

import { Solar, Lunar } from 'lunar-typescript';
import type { LunarDateInfo } from './types';
import { formatDMY, dmyToIso } from './date_utils';
import { toIsoDate } from './shared/date_format';
import { CON_GIAP, DIA_CHI, THIEN_CAN } from './calendar/can_chi';
import {
  ALL_HAN_VIET,
  HAN_REGEX,
  HOANG_DAO_MAP,
  LUNAR_MONTH_VIET,
  NGHI_KY,
  NHI_THAP_BAT_TU,
  TIET_KHI,
  TRUC,
  WEEKDAY_VIET,
} from './calendar/han_viet_dict';
import { getVietnameseHoliday, type UpcomingHoliday } from './calendar/holidays';

export type { YiJiCategory, YiJiEntry } from './calendar/han_viet_dict';
export { getVietnameseHoliday, type UpcomingHoliday } from './calendar/holidays';

// ---------------------------------------------------------------------------
// Helper: Universal Hán → Việt translator
// ---------------------------------------------------------------------------

/**
 * Dịch chuỗi Hán tự sang tiếng Việt.
 * Thử khớp toàn bộ chuỗi trước, rồi khớp từng ký tự.
 */
export function translateHanToViet(han: string): string {
  if (!han) return '';

  // Try exact match on full string first
  const exact = ALL_HAN_VIET.get(han);
  if (exact) return exact;

  // Try translating character by character (for GanZhi compounds etc.)
  let result = '';
  let i = 0;
  while (i < han.length) {
    // Try 2-char match first (most GanZhi are 2 chars)
    if (i + 1 < han.length) {
      const twoChar = han.substring(i, i + 2);
      const twoMatch = ALL_HAN_VIET.get(twoChar);
      if (twoMatch) {
        result += (result ? ' ' : '') + twoMatch;
        i += 2;
        continue;
      }
    }
    // Single char match
    const oneChar = han[i];
    const oneMatch = ALL_HAN_VIET.get(oneChar);
    if (oneMatch) {
      result += (result ? ' ' : '') + oneMatch;
    } else {
      // Keep original if no mapping found (could be Vietnamese already)
      result += oneChar;
    }
    i++;
  }
  return result || han;
}

/**
 * Translate a GanZhi (Can Chi) string.
 * GanZhi is always 2 characters: 1 Thiên Can + 1 Địa Chi.
 */
function translateGanZhi(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return translateHanToViet(ganZhi);
  const gan = THIEN_CAN.get(ganZhi[0]) ?? ganZhi[0];
  const zhi = DIA_CHI.get(ganZhi[1]) ?? ganZhi[1];
  return `${gan} ${zhi}`;
}

// ---------------------------------------------------------------------------
// Helper: Vietnamese day of week
// ---------------------------------------------------------------------------

export { formatDMY, dmyToIso };

/** Trả về tên thứ tiếng Việt cho Date */
export function getDayOfWeekViet(date: Date): string {
  return WEEKDAY_VIET[date.getDay()] ?? '';
}

// ---------------------------------------------------------------------------
// Helper: Determine Hoàng Đạo / Hắc Đạo
// ---------------------------------------------------------------------------

/**
 * Xác định ngày Hoàng Đạo dựa trên Nhị Thập Bát Tú luck.
 * lunar-typescript's `getXiuLuck()` returns '吉' (cát) or '凶' (hung).
 * We also use getDayLu() info as backup.
 */
function determineHuangDao(lunar: Lunar): boolean {
  try {
    // Thần trực nhật của ngày (Thanh Long, Minh Đường...) thuộc Hoàng Đạo hay Hắc Đạo
    return lunar.getDayTianShenType() === '黄道';
  } catch {
    return false;
  }
}

/** Tên ngày Âm lịch tiếng Việt: Mùng 1..10, 11..30 */
function lunarDayNameViet(day: number): string {
  return day <= 10 ? `Mùng ${day}` : `${day}`;
}

/** Tên tháng Âm lịch tiếng Việt, có ghi chú tháng nhuận */
function lunarMonthNameViet(month: number): string {
  const name = LUNAR_MONTH_VIET[Math.abs(month) - 1] ?? `${Math.abs(month)}`;
  return month < 0 ? `Tháng ${name} (nhuận)` : `Tháng ${name}`;
}

/** Dịch danh sách Nghi/Kỵ, loại bỏ mục chưa có bản dịch để không lọt chữ Hán ra UI */
function translateYiJi(items: string[]): string[] {
  return items
    .map((item) => NGHI_KY.get(item) ?? translateHanToViet(item))
    .filter((item) => {
      if (HAN_REGEX.test(item)) {
        console.warn(`[calendar_engine] Thiếu bản dịch Nghi/Kỵ: ${item}`);
        return false;
      }
      return true;
    });
}

/**
 * Translate xiuLuck from Chinese to Vietnamese.
 */
function translateXiuLuck(luck: string): string {
  if (luck === '吉') return 'Cát';
  if (luck === '凶') return 'Hung';
  return translateHanToViet(luck);
}

// ---------------------------------------------------------------------------
// Helper: Extract Địa Chi from GanZhi
// ---------------------------------------------------------------------------

function extractDiaChi(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return '';
  const zhi = ganZhi[ganZhi.length - 1];
  return DIA_CHI.get(zhi) ?? translateHanToViet(zhi);
}

// ---------------------------------------------------------------------------
// Main function: getLunarDateInfo
// ---------------------------------------------------------------------------

/**
 * Lấy thông tin Âm lịch đầy đủ cho một ngày dương lịch.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 * @param day - Ngày dương lịch
 * @param hourIndex - Chỉ số giờ (0-12), mặc định = giờ hiện tại
 */
/** Giờ hiện tại → chỉ số giờ iztro (0 = Tý sớm, 12 = Tý muộn 23h) */
export const currentHourIndex = (h = new Date().getHours()) => (h === 23 ? 12 : Math.floor((h + 1) / 2));

export function getLunarDateInfo(
  year: number,
  month: number,
  day: number,
  hourIndex?: number,
): LunarDateInfo {
  try {
    // Determine hour index from current time if not provided (12 = Tý muộn 23h)
    const resolvedHourIndex = hourIndex ?? currentHourIndex();
    const solar = Solar.fromYmdHms(year, month, day, Math.min(resolvedHourIndex * 2, 23), 0, 0);
    const lunar = solar.getLunar();

    // Year Can Chi
    let yearCanChi: string;
    try {
      yearCanChi = translateGanZhi(lunar.getYearInGanZhi());
    } catch {
      yearCanChi = '';
    }

    // Month Can Chi
    let monthCanChi: string;
    try {
      monthCanChi = translateGanZhi(lunar.getMonthInGanZhi());
    } catch {
      monthCanChi = '';
    }

    // Day Can Chi
    let dayCanChi: string;
    try {
      dayCanChi = translateGanZhi(lunar.getDayInGanZhi());
    } catch {
      dayCanChi = '';
    }

    // Time Can Chi
    let timeCanChi: string;
    try {
      timeCanChi = translateGanZhi(lunar.getTimeInGanZhi());
    } catch {
      try {
        // Fallback: get just the Zhi for the time
        const timeZhi = lunar.getTimeZhi();
        timeCanChi = DIA_CHI.get(timeZhi) ?? translateHanToViet(timeZhi);
      } catch {
        timeCanChi = '';
      }
    }

    // Zodiac (con giáp)
    let zodiac: string;
    try {
      const zodiacCn = lunar.getYearShengXiao();
      zodiac = CON_GIAP.get(zodiacCn) ?? translateHanToViet(zodiacCn);
    } catch {
      zodiac = '';
    }

    // Tiết khí
    let jieQi: string | null = null;
    try {
      const jqCn = lunar.getJieQi();
      if (jqCn) {
        jieQi = TIET_KHI.get(jqCn) ?? translateHanToViet(jqCn);
      }
    } catch {
      // No jieqi on this day
    }

    // Next Tiết khí
    let nextJieQi: { name: string; date: string } | null = null;
    try {
      const nextJq = lunar.getNextJieQi();
      if (nextJq) {
        const nextName = TIET_KHI.get(nextJq.getName()) ?? translateHanToViet(nextJq.getName());
        const nextSolar = nextJq.getSolar();
        nextJieQi = {
          name: nextName,
          date: `${nextSolar.getYear()}-${nextSolar.getMonth()}-${nextSolar.getDay()}`,
        };
      }
    } catch {
      // Some versions may not have getNextJieQi
    }

    // 12 Trực
    let zhi: string;
    try {
      const zhiCn = lunar.getZhiXing();
      zhi = TRUC.get(zhiCn) ?? translateHanToViet(zhiCn);
    } catch {
      try {
        // Fallback method name
        const zhiCn = (lunar as any).getZhi?.() ?? '';
        zhi = TRUC.get(zhiCn) ?? translateHanToViet(zhiCn);
      } catch {
        zhi = '';
      }
    }

    // 28 Sao
    let xiu: string;
    let xiuLuck: string;
    try {
      const xiuCn = lunar.getXiu();
      xiu = NHI_THAP_BAT_TU.get(xiuCn) ?? translateHanToViet(xiuCn);
      xiuLuck = translateXiuLuck(lunar.getXiuLuck());
    } catch {
      xiu = '';
      xiuLuck = '';
    }

    // Hoàng Đạo
    const isHuangDao = determineHuangDao(lunar);

    // Nghi (宜) list
    let yiList: string[] = [];
    try {
      yiList = translateYiJi(lunar.getDayYi());
    } catch {
      // No yi data
    }

    // Kỵ (忌) list
    let jiList: string[] = [];
    try {
      jiList = translateYiJi(lunar.getDayJi());
    } catch {
      // No ji data
    }

    // Day of week
    const jsDate = new Date(year, month - 1, day);
    const dayOfWeek = getDayOfWeekViet(jsDate);

    // Lunar month/day names (tiếng Việt)
    const lunarMonthName = lunarMonthNameViet(lunar.getMonth());
    const lunarDayName = lunarDayNameViet(lunar.getDay());

    return {
      // Dương lịch
      solarYear: year,
      solarMonth: month,
      solarDay: day,
      dayOfWeek,

      // Âm lịch
      lunarYear: lunar.getYear(),
      lunarMonth: Math.abs(lunar.getMonth()),
      lunarDay: lunar.getDay(),
      lunarMonthName,
      lunarDayName,
      isLeapMonth: lunar.getMonth() < 0, // lunar-typescript returns negative month for leap months

      // Can Chi
      yearCanChi,
      monthCanChi,
      dayCanChi,
      timeCanChi,

      // Con giáp
      zodiac,

      // Tiết khí
      jieQi,
      nextJieQi,

      // 12 Trực
      zhi,

      // 28 Sao
      xiu,
      xiuLuck,

      // Hoàng Đạo
      isHuangDao,

      // Nghi / Kỵ
      yiList,
      jiList,
    };
  } catch (error) {
    console.error(`[calendar_engine] Lỗi khi lấy thông tin ngày ${year}-${month}-${day}:`, error);
    // Return a minimal fallback
    const jsDate = new Date(year, month - 1, day);
    return {
      solarYear: year,
      solarMonth: month,
      solarDay: day,
      dayOfWeek: getDayOfWeekViet(jsDate),
      lunarYear: 0,
      lunarMonth: 0,
      lunarDay: 0,
      lunarMonthName: '',
      lunarDayName: '',
      isLeapMonth: false,
      yearCanChi: '',
      monthCanChi: '',
      dayCanChi: '',
      timeCanChi: '',
      zodiac: '',
      jieQi: null,
      nextJieQi: null,
      zhi: '',
      xiu: '',
      xiuLuck: '',
      isHuangDao: false,
      yiList: [],
      jiList: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Helper: getMonthDays
// ---------------------------------------------------------------------------

/**
 * Lấy thông tin Âm lịch cho tất cả ngày trong tháng dương lịch.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 */
export function getMonthDays(year: number, month: number): LunarDateInfo[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const result: LunarDateInfo[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    result.push(getLunarDateInfo(year, month, day));
  }

  return result;
}

// ---------------------------------------------------------------------------
// Ngày lễ Việt Nam sắp tới (bảng tra & getVietnameseHoliday ở ./calendar/holidays)
// ---------------------------------------------------------------------------

/**
 * Quét danh sách các ngày lễ Việt Nam sắp diễn ra trong khoảng `[0, daysAhead]` ngày tới
 * tính từ `fromDate` (mặc định: hôm nay).
 */
export function getUpcomingHolidays(fromDate: Date = new Date(), daysAhead = 7): UpcomingHoliday[] {
  const result: UpcomingHoliday[] = [];
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());

  for (let offset = 0; offset <= daysAhead; offset++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const info = getLunarDateInfo(y, m, day);
    const holidayName = getVietnameseHoliday(info);
    if (holidayName) {
      result.push({
        date: toIsoDate(y, m, day),
        name: holidayName,
        daysLeft: offset,
        lunarLabel: `${info.lunarDay}/${info.lunarMonth} ÂL`,
      });
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Exported dictionaries (for use by other engines)
// ---------------------------------------------------------------------------

export {
  THIEN_CAN,
  DIA_CHI,
  CON_GIAP,
  TIET_KHI,
  TRUC,
  NHI_THAP_BAT_TU,
  NGHI_KY,
  HOANG_DAO_MAP,
};
