// ============================================================================
// shared/text.ts — Tiện ích chuẩn hoá chuỗi tiếng Việt dùng chung
// Thuần TypeScript, không import React.
// ============================================================================

/** Cắt khoảng trắng hai đầu, coi null/undefined là chuỗi rỗng. */
export function safeTrim(value: string | null | undefined): string {
  return (value || '').trim();
}

/**
 * Bỏ dấu tiếng Việt và chuyển về chữ thường (KHÔNG cắt khoảng trắng):
 * 'Đinh Mão' → 'dinh mao'. Dùng để so khớp nhãn không phân biệt dấu.
 */
export function normAscii(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Như `normAscii` nhưng cắt thêm khoảng trắng hai đầu: ' Mệnh ' → 'menh'. */
export function normAsciiTrimmed(input: string): string {
  return normAscii(input).trim();
}
