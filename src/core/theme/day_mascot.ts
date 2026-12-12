// ============================================================================
// theme/day_mascot.ts — Xác định linh vật của ngày: Địa Chi ngày × giới tính hồ sơ.
// Nguồn Địa Chi: Can Chi ngày của lunar-typescript `getDayInGanZhi()` (đổi ngày lúc 0h,
// KHÔNG dùng bản `Exact` đổi ngày lúc 23h). Mốc kiểm: 15/05/2026 = Kỷ Sửu → `suu`;
// 01/01/2000 = Mậu Ngọ → `ngo`.
// ============================================================================
import { Solar } from 'lunar-typescript';
import { DIA_CHI, DIA_CHI_ORDER } from '../calendar/can_chi';
import { getDayContext } from '../trach_nhat/day_context';
import type { LunarDateInfo } from '../types';
import { BRANCH_SLUGS, type BranchSlug, type MascotGender } from './theme_slots';

/** Lấy Địa Chi (chữ cuối) từ chuỗi Can Chi tiếng Việt ("Kỷ Sửu") hoặc chữ Hán ("己丑").
 *  Chuẩn hoá biến thể chính tả "Tị" → "Tỵ". Trả `null` nếu không nhận ra. */
export function branchSlugFromCanChi(canChi: string | null | undefined): BranchSlug | null {
  if (!canChi) return null;
  const text = canChi.normalize('NFC').trim();
  if (!text) return null;

  // Chuỗi chữ Hán: Địa Chi là ký tự cuối.
  const lastChar = Array.from(text).pop() ?? '';
  const fromHan = DIA_CHI.get(lastChar);
  const word = fromHan ?? text.split(/\s+/).pop() ?? '';

  const normalized = word === 'Tị' ? 'Tỵ' : word;
  const idx = DIA_CHI_ORDER.indexOf(normalized);
  return idx >= 0 ? BRANCH_SLUGS[idx] : null;
}

/** Địa Chi của một ngày Dương lịch (giờ địa phương). Dùng `getDayContext` (có cache);
 *  dự phòng tính thẳng chỉ số Chi ngày từ lunar-typescript (0 = Tý … 11 = Hợi). */
export function getDayBranchSlugForDate(date: Date): BranchSlug {
  const fromContext = branchSlugFromCanChi(getDayContext(date).info.dayCanChi);
  if (fromContext) return fromContext;
  const lunar = Solar.fromYmd(date.getFullYear(), date.getMonth() + 1, date.getDate()).getLunar();
  const idx = ((lunar.getDayZhiIndex() % 12) + 12) % 12;
  return BRANCH_SLUGS[idx];
}

/**
 * Địa Chi ngày từ `LunarDateInfo` (hoặc chuỗi Can Chi). Khi `info` null/không đọc được
 * (vd. `selectedDayDetail` chưa tính xong) thì suy từ `fallbackDate`; không có thì dùng hôm nay.
 */
export function getDayBranchSlug(
  info: LunarDateInfo | string | null | undefined,
  fallbackDate?: Date,
): BranchSlug {
  const canChi = typeof info === 'string' ? info : info?.dayCanChi;
  return branchSlugFromCanChi(canChi) ?? getDayBranchSlugForDate(fallbackDate ?? new Date());
}

/** Giới tính bộ linh vật: '女' → Nữ; '男', chưa khai báo hồ sơ hoặc giá trị lạ → Nam (Q10). */
export function resolveMascotGender(gender?: '男' | '女' | null): MascotGender {
  return gender === '女' ? 'female' : 'male';
}
