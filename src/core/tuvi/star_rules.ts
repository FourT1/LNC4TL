// ============================================================================
// tuvi/star_rules.ts — Tra cứu mô tả / tính chất sao từ rules_dictionary.json và
// phân loại Tứ Hóa cát/kỵ (dùng chung cho Tử Vi, Trạch Cát, Trạch Nhật).
// Thuần TypeScript, không import React.
// ============================================================================

import rulesData from '../../data/rules_dictionary.json';

/** Mô tả một sao trong rules_dictionary.json */
export interface StarDescription {
  name: string;
  shortDesc: string;
  nature: 'cát' | 'hung' | 'trung tính';
}

/** Bảng mô tả sao theo tên tiếng Việt */
export const STAR_DESCRIPTIONS = rulesData.starDescriptions as Record<string, StarDescription>;

/** Mô tả ngắn của sao (đã trim); không có thì trả chuỗi rỗng */
export function starShortDesc(name: string): string {
  const d = (STAR_DESCRIPTIONS as any)?.[name]?.shortDesc;
  return typeof d === 'string' ? d.trim() : '';
}

/** Tính chất sao ('cát' | 'hung' | 'trung tính'), đã trim; không có thì trả chuỗi rỗng */
export function starNature(name: string): string {
  const n = (STAR_DESCRIPTIONS as any)?.[name]?.nature;
  return typeof n === 'string' ? n.trim() : '';
}

/** Tứ Hóa cát: chuỗi có chứa Lộc, Quyền hoặc Khoa */
export function isCatMutagen(mutagen: string): boolean {
  return mutagen.includes('Lộc') || mutagen.includes('Quyền') || mutagen.includes('Khoa');
}

/** Tứ Hóa Kỵ: chuỗi có chứa Kỵ */
export function isKyMutagen(mutagen: string): boolean {
  return mutagen.includes('Kỵ');
}
