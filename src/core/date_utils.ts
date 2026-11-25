// ============================================================================
// date_utils.ts — Tiện ích định dạng ngày tháng thuần TypeScript (dùng chung)
// Không import React.
// ============================================================================

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Định dạng hiển thị 'dd/mm/yyyy' từ Date hoặc chuỗi 'YYYY-MM-DD' / 'YYYY-M-D' / 'dd/mm/yyyy'.
 */
export function formatDMY(input: Date | string): string {
  if (input instanceof Date) {
    return `${pad2(input.getDate())}/${pad2(input.getMonth() + 1)}/${input.getFullYear()}`;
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
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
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
