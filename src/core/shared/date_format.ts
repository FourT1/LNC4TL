// ============================================================================
// shared/date_format.ts — Tiện ích ghép / tách chuỗi ngày tháng dùng chung
// Thuần TypeScript, không import React, không phụ thuộc Tauri.
// ============================================================================

/** Bộ ba ngày Dương lịch dạng số (tháng 1..12). */
export interface YmdParts {
  year: number;
  month: number;
  day: number;
}

/** Định dạng số thành 2 chữ số cho ngày/tháng/giờ: 7 → '07'. */
export const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Ghép chuỗi ISO 'yyyy-mm-dd' từ năm, tháng (1..12), ngày. */
export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Ghép chuỗi ISO 'yyyy-mm-dd' từ đối tượng Date theo giờ địa phương. */
export function dateToIsoDate(date: Date): string {
  return toIsoDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Ghép chuỗi hiển thị 'dd/mm/yyyy' từ năm, tháng (1..12), ngày. */
export function formatDmy(year: number, month: number, day: number): string {
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** Ghép khoá tháng 'yyyy-mm' (dùng để lọc / cache theo tháng). */
export function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

/**
 * Tách chuỗi 'd/m/yyyy' hoặc 'dd/mm/yyyy' thành { year, month, day }.
 * Chỉ kiểm tra cú pháp (không kiểm tra ngày có tồn tại); sai cú pháp trả về null.
 */
export function parseDmy(input: string | null | undefined): YmdParts | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((input || '').trim());
  if (!match) return null;
  return { year: Number(match[3]), month: Number(match[2]), day: Number(match[1]) };
}

/**
 * Tách chuỗi 'yyyy-m-d' hoặc 'yyyy-mm-dd' thành { year, month, day }.
 * Chỉ kiểm tra cú pháp (không kiểm tra ngày có tồn tại); sai cú pháp trả về null.
 */
export function parseIsoDate(input: string | null | undefined): YmdParts | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((input || '').trim());
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Kiểm tra bộ ba ngày có tồn tại thật trên lịch Dương (tính cả năm nhuận). */
export function isValidYmd(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  // new Date(y, m, 0) = ngày cuối của tháng m (tháng 1..12)
  return day <= new Date(year, month, 0).getDate();
}
