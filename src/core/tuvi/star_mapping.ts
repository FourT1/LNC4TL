// ============================================================================
// tuvi/star_mapping.ts — Chuyển đổi sao / cung của iztro sang kiểu dữ liệu của app
// và chuẩn hoá chính tả tên sao. Thuần TypeScript, không import React.
// ============================================================================

import type { PalaceData, StarData } from '../types';

/** Thứ tự Tứ Hóa trong mảng `mutagen` của iztro */
export const MUTAGEN_ORDER = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];

/** Bảng chuẩn hóa chính tả tên sao đã kiểm chứng (không gộp các sao khác nhau như Đào Hoa/Hàm Trì) */
export const STAR_SPELLING_MAP: Record<string, string> = {
  'Thiên Hỷ': 'Thiên Hỉ',
  'Thiên Diêu': 'Thiên Riêu',
  'Tả Phù': 'Tả Phụ',
};

/** Chuẩn hóa tên sao hiển thị về khóa tiếng Việt thống nhất */
export function normalizeStarDisplayName(name: string): string {
  const nfc = (name ?? '').normalize('NFC').trim();
  return STAR_SPELLING_MAP[nfc] ?? nfc;
}

/** Khóa tra cứu sao ổn định (hỗ trợ đối chiếu qua các lớp & chính tả) */
export function canonicalStarKey(name: string): string {
  return normalizeStarDisplayName(name).toLowerCase();
}

/**
 * Map a single iztro star object to our StarData type.
 */
export function mapStar(
  star: any,
  type: StarData['type'],
): StarData {
  return {
    name: normalizeStarDisplayName(star?.name ?? ''),
    brightness: star?.brightness ?? '',
    mutagen: star?.mutagen ?? '',
    type,
  };
}

/**
 * Map an array of iztro star objects to StarData[].
 */
export function mapStars(
  stars: any[] | undefined | null,
  type: StarData['type'],
): StarData[] {
  if (!Array.isArray(stars)) return [];
  return stars.map((s) => mapStar(s, type));
}

/**
 * Map an iztro palace object to our PalaceData type.
 */
export function mapPalace(palace: any, index: number): PalaceData {
  return {
    name: palace?.name ?? `Cung ${index}`,
    position: index,
    ganZhi: palace?.heavenlyStem && palace?.earthlyBranch
      ? `${palace.heavenlyStem} ${palace.earthlyBranch}`
      : '',
    majorStars: mapStars(palace?.majorStars, 'major'),
    minorStars: mapStars(palace?.minorStars, 'minor'),
    adjectiveStars: mapStars(palace?.adjectiveStars, 'adjective'),
    decadalAge: palace?.decadal?.range ?? palace?.decadal ?? undefined,
    isBodyPalace: Boolean(palace?.isBodyPalace),
    changsheng12: palace?.changsheng12 || undefined,
    boshi12: palace?.boshi12 || undefined,
    suiqian12: palace?.suiqian12 || undefined,
    jiangqian12: palace?.jiangqian12 || undefined,
  };
}

/**
 * Safely extract the GanZhi string from a palace.
 * iztro palace objects may use different property names.
 */
export function getPalaceGanZhi(palace: any): string {
  // Try common property names
  if (palace?.heavenlyStem && palace?.earthlyBranch) {
    return `${palace.heavenlyStem} ${palace.earthlyBranch}`;
  }
  if (palace?.gan && palace?.zhi) {
    return `${palace.gan} ${palace.zhi}`;
  }
  return '';
}
