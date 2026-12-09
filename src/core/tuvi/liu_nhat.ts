// ============================================================================
// tuvi/liu_nhat.ts — Tra overlay sao Lưu Nhật tại các cung gốc theo tên cung
// (dùng chung cho Trạch Cát và Trạch Nhật mục Hôn nhân).
// Thuần TypeScript, không import React.
// ============================================================================

import type { HoroscopeOverlay, NatalChart } from '../types';
import { findPalaceByName } from '../tuvi_engine';

export type PalaceOverlay = HoroscopeOverlay['palaceOverlays'][number];

/**
 * Vị trí (0..11) của các cung theo tên trên lá số gốc, giữ thứ tự tên truyền vào.
 * Bỏ tên không tìm thấy; `unique = true` thì bỏ các vị trí trùng nhau.
 */
export function palacePositionsByName(
  chart: NatalChart,
  palaceNames: readonly string[],
  unique = false,
): number[] {
  const positions = palaceNames
    .map((name) => findPalaceByName(chart, name)?.position)
    .filter((idx): idx is number => typeof idx === 'number' && idx >= 0);
  return unique ? Array.from(new Set(positions)) : positions;
}

/** Overlay sao lưu rơi vào cung có vị trí `palaceIndex` (nếu có). */
export function overlayAtPalace(
  overlays: readonly PalaceOverlay[],
  palaceIndex: number,
): PalaceOverlay | undefined {
  return overlays.find((o) => o.palaceIndex === palaceIndex);
}
