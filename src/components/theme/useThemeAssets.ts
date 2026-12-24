// ============================================================================
// theme/useThemeAssets.ts — Hook chọn ảnh linh vật ngày cho UI.
// Chỉ gọi engine thuần TS (src/core/theme) + ThemeProvider; không tự tính lịch.
// ============================================================================
import { useEffect, useMemo } from 'react';
import {
  defaultAssetUrl,
  getDayBranchSlug,
  mascotSlot,
  resolveMascotGender,
  slotDisplayLabel,
  type BranchSlug,
  type MascotGender,
  type ThemeAssetVariant,
  type ThemeSlotId,
} from '../../core/theme';
import type { LunarDateInfo } from '../../core/types';
import { useOptionalTheme } from './ThemeProvider';

/** Biến thể ảnh dùng cho ô: `mobile` khi ô có ảnh mobile tuỳ biến, ngược lại `main`. */
function useSlotVariant(slot: ThemeSlotId): ThemeAssetVariant {
  const theme = useOptionalTheme();
  return theme?.hasCustomSlot(slot, 'mobile') ? 'mobile' : 'main';
}

export interface DayMascot {
  slug: BranchSlug;
  gender: MascotGender;
  slot: ThemeSlotId;
  /** Ảnh vuông 1:1 — thẻ Hôm Nay và Chi tiết ngày. */
  src1x1: string | null;
  label: string;
}

/**
 * Linh vật của ngày: Địa Chi ngày (từ `info.dayCanChi`, null → suy từ `date`) × giới tính
 * hồ sơ ('女' → Nữ; '男' hoặc chưa có hồ sơ → Nam — Q10).
 */
export function useDayMascot(
  info: LunarDateInfo | null | undefined,
  date: Date,
  gender?: '男' | '女' | null
): DayMascot {
  const theme = useOptionalTheme();
  const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const slug = useMemo(
    () => getDayBranchSlug(info ?? null, date),
    // `date` so sánh theo ngày để không tính lại mỗi lần render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [info?.dayCanChi, dateKey]
  );
  const g = resolveMascotGender(gender);
  const slot = mascotSlot(slug, g);
  const variant = useSlotVariant(slot);
  const ensure = theme?.ensureSlotImage;

  useEffect(() => {
    ensure?.(slot, variant);
  }, [ensure, slot, variant]);

  const src1x1 = theme ? theme.getMascotImageSrc(slug, g, '1x1', variant) : defaultAssetUrl(slot, '1x1');
  return { slug, gender: g, slot, src1x1, label: slotDisplayLabel(slot) };
}
