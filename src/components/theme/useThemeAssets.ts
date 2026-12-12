// ============================================================================
// theme/useThemeAssets.ts — Hook chọn ảnh nền tháng & linh vật ngày cho UI.
// Chỉ gọi engine thuần TS (src/core/theme) + ThemeProvider; không tự tính lịch.
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import {
  defaultAssetUrl,
  getDayBranchSlug,
  mascotSlot,
  monthSlot,
  resolveMascotGender,
  slotDisplayLabel,
  type BranchSlug,
  type MascotGender,
  type ThemeAssetVariant,
  type ThemeSlotId,
} from '../../core/theme';
import type { LunarDateInfo } from '../../core/types';
import { useOptionalTheme } from './ThemeProvider';

/** Khung nhìn hẹp (Mobile ≤ 767px) — ưu tiên ảnh biến thể `mobile/` nếu gói tuỳ biến có. */
const MOBILE_QUERY = '(max-width: 767px)';

export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_QUERY).matches
      : false
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

/** Biến thể ảnh dùng cho ô: `mobile` khi khung hẹp và ô có ảnh mobile tuỳ biến, ngược lại `main`. */
function useSlotVariant(slot: ThemeSlotId): ThemeAssetVariant {
  const theme = useOptionalTheme();
  const isMobile = useIsMobileViewport();
  return isMobile && theme?.hasCustomSlot(slot, 'mobile') ? 'mobile' : 'main';
}

export interface MonthScene {
  month0: number;
  slot: ThemeSlotId;
  /** `null` khi ảnh tuỳ biến đang nạp. */
  src: string | null;
  label: string;
}

/** Ảnh phong cảnh của tháng đang xem (`viewMonth` trong ThemeProvider). */
export function useMonthScene(): MonthScene {
  const theme = useOptionalTheme();
  const month0 = theme?.viewMonth.month0 ?? new Date().getMonth();
  const slot = monthSlot(month0);
  const variant = useSlotVariant(slot);
  const ensure = theme?.ensureSlotImage;

  useEffect(() => {
    ensure?.(slot, variant);
  }, [ensure, slot, variant]);

  const src = theme ? theme.getMonthImageSrc(month0, variant) : defaultAssetUrl(slot);
  return { month0, slot, src, label: slotDisplayLabel(slot) };
}

export interface DayMascot {
  slug: BranchSlug;
  gender: MascotGender;
  slot: ThemeSlotId;
  /** Ảnh vuông 1:1 — thẻ Chi tiết ngày, tượng Hero (lớp 2), hero Mobile. */
  src1x1: string | null;
  /** Ảnh 16:9 — lớp hào quang Hero (lớp 1) Desktop. */
  src16x9: string | null;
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
  const src16x9 = theme ? theme.getMascotImageSrc(slug, g, '16x9', variant) : defaultAssetUrl(slot, '16x9');
  return { slug, gender: g, slot, src1x1, src16x9, label: slotDisplayLabel(slot) };
}
