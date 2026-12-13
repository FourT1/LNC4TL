// ============================================================================
// date_utils.ts — Tiện ích định dạng ngày tháng thuần TypeScript (dùng chung)
// Không import React.
// ============================================================================

import { dateToIsoDate, formatDmy, pad2 } from './shared/date_format';

/**
 * Định dạng hiển thị 'dd/mm/yyyy' từ Date hoặc chuỗi 'YYYY-MM-DD' / 'YYYY-M-D' / 'dd/mm/yyyy'.
 */
export function formatDMY(input: Date | string): string {
  if (input instanceof Date) {
    return formatDmy(input.getFullYear(), input.getMonth() + 1, input.getDate());
  }
  const trimmed = (input || '').trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (iso) return `${pad2(+iso[3])}/${pad2(+iso[2])}/${iso[1]}`;
  return input;
}

/**
 * Định dạng Date sang chuỗi ISO chuẩn 'YYYY-MM-DD' theo giờ địa phương.
 */
export function formatIsoDate(date: Date): string {
  return dateToIsoDate(date);
}

/**
 * Chuyển 'dd/mm/yyyy' → 'YYYY-M-D' (định dạng đầu vào cho iztro). Chuỗi ISO giữ nguyên.
 */
export function dmyToIso(input: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((input || '').trim());
  return m ? `${m[3]}-${+m[2]}-${+m[1]}` : input;
}

/**
 * Nhãn đếm ngược số ngày còn lại cho thẻ nhắc nhở sự kiện / ngày lễ.
 */
export function formatDaysLeft(daysLeft: number): string {
  if (daysLeft === 0) return 'Hôm nay 🎉';
  if (daysLeft === 1) return 'Ngày mai';
  return `Còn ${daysLeft} ngày`;
}

/**
 * Ngày âm dạng số gọn cho mobile: "5/11"; tháng nhuận thêm hậu tố "n" → "5/4n".
 * (Ngày Rằm = 15, Mùng 1 = 1 — hiển thị bằng số, màu vàng do UI quyết định.)
 */
export function formatLunarShort(day: number, month: number, isLeapMonth = false): string {
  return `${day}/${month}${isLeapMonth ? 'n' : ''}`;
}

/** Tháng âm dạng số gọn: "tháng 11", tháng nhuận "tháng 4n". */
export function formatLunarMonthShort(month: number, isLeapMonth = false): string {
  return `tháng ${month}${isLeapMonth ? 'n' : ''}`;
}
