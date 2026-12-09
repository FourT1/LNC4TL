// ============================================================================
// trach-nhat/dateHelpers.ts — Chuyển đổi Date <-> chuỗi cho ô nhập ngày
// (chỉ thao tác định dạng / cộng ngày, không tính âm lịch).
// ============================================================================
import type { NgayTotResult } from '../../core/trach_nhat_engine';
import { dateToIsoDate, monthKey } from '../../core/shared/date_format';

/** Date → 'yyyy-mm-dd' theo giờ địa phương (giá trị cho input type="date"). */
export const toIso = (d: Date): string => dateToIsoDate(d);

/**
 * 'yyyy-mm-dd' (đủ 2 chữ số) → Date; trả null nếu sai cú pháp
 * hoặc ngày không tồn tại (vd 31/02).
 */
export const parseIso = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
    return null;
  }
  return date;
};

/** Cộng n ngày (giữ nửa đêm giờ địa phương). */
export const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Kết quả engine → Date Dương lịch. */
export const toDate = (r: NgayTotResult): Date =>
  new Date(r.solarYear, r.solarMonth - 1, r.solarDay);

/** Khoá nhóm theo tháng 'yyyy-mm' cho chế độ "Theo tháng". */
export const resultMonthKey = (r: NgayTotResult): string => monthKey(r.solarYear, r.solarMonth);
