// ============================================================================
// ai/tuvi_birth_meta.ts — Chuẩn hóa dữ kiện Dịch học gốc (60 Hoa Giáp Nạp Âm,
// Âm Dương Nam Nữ, giờ sinh Địa Chi & quan hệ Mệnh - Cục) cho Đại Sư AI
// ============================================================================

import type { PersonProfile } from '../types';
import { getLunarDateInfo } from '../calendar_engine';

export type WuXingElement = 'Kim' | 'Mộc' | 'Thủy' | 'Hỏa' | 'Thổ';

export interface BirthAstroMeta {
  yearCanChi: string;
  naYinName: string;
  naYinElement: WuXingElement | '';
  yinYangGender: string;
  birthHourLabel: string;
  cucElement: WuXingElement | '';
  menhCucRelation: string;
}

/** Bảng 60 Hoa Giáp Nạp Âm chuẩn Dịch học */
export const NA_YIN_60: Record<string, { name: string; element: WuXingElement }> = {
  'Giáp Tý': { name: 'Hải Trung Kim', element: 'Kim' },
  'Ất Sửu': { name: 'Hải Trung Kim', element: 'Kim' },
  'Bính Dần': { name: 'Lư Trung Hỏa', element: 'Hỏa' },
  'Đinh Mão': { name: 'Lư Trung Hỏa', element: 'Hỏa' },
  'Mậu Thìn': { name: 'Đại Lâm Mộc', element: 'Mộc' },
  'Kỷ Tỵ': { name: 'Đại Lâm Mộc', element: 'Mộc' },
  'Canh Ngọ': { name: 'Lộ Bàng Thổ', element: 'Thổ' },
  'Tân Mùi': { name: 'Lộ Bàng Thổ', element: 'Thổ' },
  'Nhâm Thân': { name: 'Kiếm Phong Kim', element: 'Kim' },
  'Quý Dậu': { name: 'Kiếm Phong Kim', element: 'Kim' },

  'Giáp Tuất': { name: 'Sơn Đầu Hỏa', element: 'Hỏa' },
  'Ất Hợi': { name: 'Sơn Đầu Hỏa', element: 'Hỏa' },
  'Bính Tý': { name: 'Giản Hạ Thủy', element: 'Thủy' },
  'Đinh Sửu': { name: 'Giản Hạ Thủy', element: 'Thủy' },
  'Mậu Dần': { name: 'Thành Đầu Thổ', element: 'Thổ' },
  'Kỷ Mão': { name: 'Thành Đầu Thổ', element: 'Thổ' },
  'Canh Thìn': { name: 'Bạch Lạp Kim', element: 'Kim' },
  'Tân Tỵ': { name: 'Bạch Lạp Kim', element: 'Kim' },
  'Nhâm Ngọ': { name: 'Dương Liễu Mộc', element: 'Mộc' },
  'Quý Mùi': { name: 'Dương Liễu Mộc', element: 'Mộc' },

  'Giáp Thân': { name: 'Tuyền Trung Thủy', element: 'Thủy' },
  'Ất Dậu': { name: 'Tuyền Trung Thủy', element: 'Thủy' },
  'Bính Tuất': { name: 'Ốc Thượng Thổ', element: 'Thổ' },
  'Đinh Hợi': { name: 'Ốc Thượng Thổ', element: 'Thổ' },
  'Mậu Tý': { name: 'Tích Lịch Hỏa', element: 'Hỏa' },
  'Kỷ Sửu': { name: 'Tích Lịch Hỏa', element: 'Hỏa' },
  'Canh Dần': { name: 'Tùng Bách Mộc', element: 'Mộc' },
  'Tân Mão': { name: 'Tùng Bách Mộc', element: 'Mộc' },
  'Nhâm Thìn': { name: 'Trường Lưu Thủy', element: 'Thủy' },
  'Quý Tỵ': { name: 'Trường Lưu Thủy', element: 'Thủy' },

  'Giáp Ngọ': { name: 'Sa Trung Kim', element: 'Kim' },
  'Ất Mùi': { name: 'Sa Trung Kim', element: 'Kim' },
  'Bính Thân': { name: 'Sơn Hạ Hỏa', element: 'Hỏa' },
  'Đinh Dậu': { name: 'Sơn Hạ Hỏa', element: 'Hỏa' },
  'Mậu Tuất': { name: 'Bình Địa Mộc', element: 'Mộc' },
  'Kỷ Hợi': { name: 'Bình Địa Mộc', element: 'Mộc' },
  'Canh Tý': { name: 'Bích Thượng Thổ', element: 'Thổ' },
  'Tân Sửu': { name: 'Bích Thượng Thổ', element: 'Thổ' },
  'Nhâm Dần': { name: 'Kim Bạch Kim', element: 'Kim' },
  'Quý Mão': { name: 'Kim Bạch Kim', element: 'Kim' },

  'Giáp Thìn': { name: 'Phúc Đăng Hỏa', element: 'Hỏa' },
  'Ất Tỵ': { name: 'Phúc Đăng Hỏa', element: 'Hỏa' },
  'Bính Ngọ': { name: 'Thiên Hà Thủy', element: 'Thủy' },
  'Đinh Mùi': { name: 'Thiên Hà Thủy', element: 'Thủy' },
  'Mậu Thân': { name: 'Đại Trạch Thổ', element: 'Thổ' },
  'Kỷ Dậu': { name: 'Đại Trạch Thổ', element: 'Thổ' },
  'Canh Tuất': { name: 'Thoa Xuyến Kim', element: 'Kim' },
  'Tân Hợi': { name: 'Thoa Xuyến Kim', element: 'Kim' },
  'Nhâm Tý': { name: 'Tang Đố Mộc', element: 'Mộc' },
  'Quý Sửu': { name: 'Tang Đố Mộc', element: 'Mộc' },

  'Giáp Dần': { name: 'Đại Khê Thủy', element: 'Thủy' },
  'Ất Mão': { name: 'Đại Khê Thủy', element: 'Thủy' },
  'Bính Thìn': { name: 'Sa Trung Thổ', element: 'Thổ' },
  'Đinh Tỵ': { name: 'Sa Trung Thổ', element: 'Thổ' },
  'Mậu Ngọ': { name: 'Thiên Thượng Hỏa', element: 'Hỏa' },
  'Kỷ Mùi': { name: 'Thiên Thượng Hỏa', element: 'Hỏa' },
  'Canh Thân': { name: 'Thạch Lựu Mộc', element: 'Mộc' },
  'Tân Dậu': { name: 'Thạch Lựu Mộc', element: 'Mộc' },
  'Nhâm Tuất': { name: 'Đại Hải Thủy', element: 'Thủy' },
  'Quý Hợi': { name: 'Đại Hải Thủy', element: 'Thủy' },
};

export const BIRTH_HOUR_LABELS: string[] = [
  'Giờ Tý sớm (00h–01h)',
  'Giờ Sửu (01h–03h)',
  'Giờ Dần (03h–05h)',
  'Giờ Mão (05h–07h)',
  'Giờ Thìn (07h–09h)',
  'Giờ Tỵ (09h–11h)',
  'Giờ Ngọ (11h–13h)',
  'Giờ Mùi (13h–15h)',
  'Giờ Thân (15h–17h)',
  'Giờ Dậu (17h–19h)',
  'Giờ Tuất (19h–21h)',
  'Giờ Hợi (21h–23h)',
  'Giờ Tý muộn (23h–24h)',
];

const YANG_STEMS = new Set(['Giáp', 'Bính', 'Mậu', 'Canh', 'Nhâm']);

/** Vòng tương sinh: key sinh value */
const WUXING_SHENG: Record<WuXingElement, WuXingElement> = {
  Mộc: 'Hỏa',
  Hỏa: 'Thổ',
  Thổ: 'Kim',
  Kim: 'Thủy',
  Thủy: 'Mộc',
};

/** Vòng tương khắc: key khắc value */
const WUXING_KE: Record<WuXingElement, WuXingElement> = {
  Mộc: 'Thổ',
  Thổ: 'Thủy',
  Thủy: 'Hỏa',
  Hỏa: 'Kim',
  Kim: 'Mộc',
};

function extractWuXing(text: string): WuXingElement | '' {
  const found = (['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'] as WuXingElement[]).find((el) =>
    text.includes(el)
  );
  return found || '';
}

function describeMenhCucRelation(
  menh: WuXingElement | '',
  cuc: WuXingElement | ''
): string {
  if (!menh || !cuc) return 'Chưa xác định';
  if (menh === cuc) return 'Mệnh – Cục bình hòa (tương đồng)';
  if (WUXING_SHENG[cuc] === menh) return 'Cục sinh Mệnh (được hoàn cảnh nâng đỡ)';
  if (WUXING_SHENG[menh] === cuc) return 'Mệnh sinh Cục (tốn sức cho hoàn cảnh)';
  if (WUXING_KE[menh] === cuc) return 'Mệnh khắc Cục (chủ động vượt hoàn cảnh)';
  if (WUXING_KE[cuc] === menh) return 'Cục khắc Mệnh (hoàn cảnh gây áp lực)';
  return 'Bình hòa';
}

/**
 * Tính đầy đủ dữ kiện Dịch học gốc cho hồ sơ sinh (Can Chi năm, Nạp âm Bản mệnh,
 * Âm Dương Nam Nữ, Tên giờ sinh Địa Chi, Quan hệ Mệnh–Cục).
 */
export function getBirthAstroMeta(profile: PersonProfile, fiveElement: string): BirthAstroMeta {
  const birthHourLabel =
    BIRTH_HOUR_LABELS[profile.birthTimeIndex] || `Giờ chỉ số ${profile.birthTimeIndex}`;
  const cucElement = extractWuXing(fiveElement || '');

  const parts = String(profile.solarBirthDate || '').split('/');
  const d = parseInt(parts[0] || '', 10);
  const m = parseInt(parts[1] || '', 10);
  const y = parseInt(parts[2] || '', 10);

  let yearCanChi = '';
  if (Number.isFinite(d) && Number.isFinite(m) && Number.isFinite(y) && y >= 1900) {
    try {
      yearCanChi = getLunarDateInfo(y, m, d).yearCanChi;
    } catch {
      yearCanChi = '';
    }
  }

  const naYin = yearCanChi ? NA_YIN_60[yearCanChi] : undefined;
  const stem = yearCanChi.split(' ')[0] || '';
  const isYang = stem ? YANG_STEMS.has(stem) : true;
  const yinYangPrefix = stem ? (isYang ? 'Dương' : 'Âm') : '';
  const genderLabel = profile.gender === '男' ? 'Nam' : 'Nữ';
  const yinYangGender = yinYangPrefix ? `${yinYangPrefix} ${genderLabel}` : `${genderLabel} mệnh`;

  return {
    yearCanChi,
    naYinName: naYin?.name || '',
    naYinElement: naYin?.element || '',
    yinYangGender,
    birthHourLabel,
    cucElement,
    menhCucRelation: describeMenhCucRelation(naYin?.element || '', cucElement),
  };
}
