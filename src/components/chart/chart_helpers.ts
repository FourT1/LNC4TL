// ============================================================================
// chart/chart_helpers.ts — Vị trí 12 cung trên lưới 4×4, kiểu và hàm tra cứu của màn Tinh Bàn
// ============================================================================
import type { StarData } from '../../core/types';
import rules from '../../data/rules_dictionary.json';

/**
 * Bố cục Tinh Bàn 4x4 truyền thống: 12 cung ở viền ngoài, 2x2 ở giữa là Thiên Bàn.
 *
 *   Hàng 0: [P4]  [P5]  [P6]  [P7]
 *   Hàng 1: [P3]  [---CENTER--]  [P8]
 *   Hàng 2: [P2]  [---CENTER--]  [P9]
 *   Hàng 3: [P1]  [P12] [P11] [P10]
 */
export const palaceGridPositions: { row: number; col: number }[] = [
  { row: 3, col: 0 }, // P1 = index 0 → dưới-trái
  { row: 2, col: 0 }, // P2
  { row: 1, col: 0 }, // P3
  { row: 0, col: 0 }, // P4 → trên-trái
  { row: 0, col: 1 }, // P5
  { row: 0, col: 2 }, // P6
  { row: 0, col: 3 }, // P7 → trên-phải
  { row: 1, col: 3 }, // P8
  { row: 2, col: 3 }, // P9
  { row: 3, col: 3 }, // P10 → dưới-phải
  { row: 3, col: 2 }, // P11
  { row: 3, col: 1 }, // P12
];

/** Lớp sao đang xem: lá số gốc hoặc phủ thêm sao Lưu Nhật */
export type OverlayMode = 'natal' | 'daily';

/** Tra cứu mô tả ngắn của sao từ từ điển Tử Vi */
export const getStarDesc = (name: string): string | null => {
  const starDescs = rules.starDescriptions as Record<string, { shortDesc?: string }>;
  if (starDescs && starDescs[name]) {
    return starDescs[name].shortDesc ?? null;
  }
  return null;
};

/** Sao và Tứ Hóa Lưu Nhật theo index cung */
export type PalaceOverlayMap = Map<number, { stars: StarData[]; mutagens: string[] }>;
