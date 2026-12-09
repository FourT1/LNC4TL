// ============================================================================
// calendar/can_chi.ts — Bảng Thiên Can, Địa Chi, Con giáp và quan hệ
// Xung / Hại / Hợp giữa các Chi (dùng chung cho lịch, Trạch Nhật, Tử Vi).
// Thuần TypeScript, không import React.
// ============================================================================

/** 10 Thiên Can (天干) */
export const THIEN_CAN: Map<string, string> = new Map([
  ['甲', 'Giáp'], ['乙', 'Ất'], ['丙', 'Bính'], ['丁', 'Đinh'],
  ['戊', 'Mậu'], ['己', 'Kỷ'], ['庚', 'Canh'], ['辛', 'Tân'],
  ['壬', 'Nhâm'], ['癸', 'Quý'],
]);

/** 12 Địa Chi (地支) */
export const DIA_CHI: Map<string, string> = new Map([
  ['子', 'Tý'], ['丑', 'Sửu'], ['寅', 'Dần'], ['卯', 'Mão'],
  ['辰', 'Thìn'], ['巳', 'Tỵ'], ['午', 'Ngọ'], ['未', 'Mùi'],
  ['申', 'Thân'], ['酉', 'Dậu'], ['戌', 'Tuất'], ['亥', 'Hợi'],
]);

/** 12 Con giáp (生肖) */
export const CON_GIAP: Map<string, string> = new Map([
  ['鼠', 'Chuột'], ['牛', 'Trâu'], ['虎', 'Hổ'], ['兔', 'Mèo'],
  ['龙', 'Rồng'], ['蛇', 'Rắn'], ['马', 'Ngựa'], ['羊', 'Dê'],
  ['猴', 'Khỉ'], ['鸡', 'Gà'], ['狗', 'Chó'], ['猪', 'Lợn'],
]);

/** Thứ tự 12 Địa Chi khởi từ Tý (index 0 = Tý … 11 = Hợi). */
export const DIA_CHI_ORDER: readonly string[] = [
  'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi',
];

/** Lục Xung (六冲): 6 cặp Chi đối nhau. */
export const LUC_XUNG: Record<string, string> = {
  'Tý': 'Ngọ', 'Ngọ': 'Tý',
  'Sửu': 'Mùi', 'Mùi': 'Sửu',
  'Dần': 'Thân', 'Thân': 'Dần',
  'Mão': 'Dậu', 'Dậu': 'Mão',
  'Thìn': 'Tuất', 'Tuất': 'Thìn',
  'Tỵ': 'Hợi', 'Hợi': 'Tỵ',
};

/** Lục Hại (六害): 6 cặp Chi khắc hại. */
export const LUC_HAI: Record<string, string> = {
  'Tý': 'Mùi', 'Mùi': 'Tý',
  'Sửu': 'Ngọ', 'Ngọ': 'Sửu',
  'Dần': 'Tỵ', 'Tỵ': 'Dần',
  'Mão': 'Thìn', 'Thìn': 'Mão',
  'Thân': 'Hợi', 'Hợi': 'Thân',
  'Dậu': 'Tuất', 'Tuất': 'Dậu',
};

/** Lục Hợp / Nhị hợp (六合): 6 cặp Chi hòa hợp. */
export const LUC_HOP: Record<string, string> = {
  'Tý': 'Sửu', 'Sửu': 'Tý',
  'Dần': 'Hợi', 'Hợi': 'Dần',
  'Mão': 'Tuất', 'Tuất': 'Mão',
  'Thìn': 'Dậu', 'Dậu': 'Thìn',
  'Tỵ': 'Thân', 'Thân': 'Tỵ',
  'Ngọ': 'Mùi', 'Mùi': 'Ngọ',
};

/** Tam Hợp (三合): 4 bộ ba Chi. */
export const TAM_HOP: Record<string, string[]> = {
  'Thân': ['Tý', 'Thìn'], 'Tý': ['Thân', 'Thìn'], 'Thìn': ['Thân', 'Tý'],
  'Hợi': ['Mão', 'Mùi'], 'Mão': ['Hợi', 'Mùi'], 'Mùi': ['Hợi', 'Mão'],
  'Dần': ['Ngọ', 'Tuất'], 'Ngọ': ['Dần', 'Tuất'], 'Tuất': ['Dần', 'Ngọ'],
  'Tỵ': ['Dậu', 'Sửu'], 'Dậu': ['Tỵ', 'Sửu'], 'Sửu': ['Tỵ', 'Dậu'],
};
