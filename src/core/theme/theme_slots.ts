// ============================================================================
// theme/theme_slots.ts — Danh mục 36 ô ảnh theme (12 tháng + 12 Địa Chi × Nam/Nữ),
// đường dẫn ảnh mặc định đóng gói sẵn và bảng alias tên tệp khi nạp thư mục.
// Bảng alias CHỈ nằm ở đây; Rust chỉ giữ whitelist 36 slot để chặn path traversal.
// ============================================================================

/** 12 Địa Chi theo thứ tự `DIA_CHI_ORDER` (Tý → Hợi). `tyj` = Tỵ (Rắn), `ty` = Tý (Chuột). */
export const BRANCH_SLUGS = [
  'ty',
  'suu',
  'dan',
  'mao',
  'thin',
  'tyj',
  'ngo',
  'mui',
  'than',
  'dau',
  'tuat',
  'hoi',
] as const;

export type BranchSlug = (typeof BRANCH_SLUGS)[number];
export type MascotGender = 'male' | 'female';
export type MonthKey =
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10'
  | '11'
  | '12';
export type ThemeSlotId = `month-${MonthKey}` | `mascot-${BranchSlug}-${MascotGender}`;
export type ThemeAssetVariant = 'main' | 'mobile';
export type MascotAspectRatio = '1x1' | '16x9';

export const MONTH_KEYS: readonly MonthKey[] = [
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '07',
  '08',
  '09',
  '10',
  '11',
  '12',
];

export const MASCOT_GENDERS: readonly MascotGender[] = ['male', 'female'];

/** Nhãn tiếng Việt của 12 Địa Chi. */
export const BRANCH_LABELS: Record<BranchSlug, string> = {
  ty: 'Tý',
  suu: 'Sửu',
  dan: 'Dần',
  mao: 'Mão',
  thin: 'Thìn',
  tyj: 'Tỵ',
  ngo: 'Ngọ',
  mui: 'Mùi',
  than: 'Thân',
  dau: 'Dậu',
  tuat: 'Tuất',
  hoi: 'Hợi',
};

export const GENDER_LABELS: Record<MascotGender, string> = {
  male: 'Nam',
  female: 'Nữ',
};

/** 36 ô: 12 tháng trước, sau đó linh vật theo thứ tự Địa Chi × (Nam, Nữ). */
export const ALL_SLOT_IDS: readonly ThemeSlotId[] = [
  ...MONTH_KEYS.map((k) => `month-${k}` as const),
  ...BRANCH_SLUGS.flatMap((slug) =>
    MASCOT_GENDERS.map((g) => `mascot-${slug}-${g}` as const),
  ),
];

const SLOT_SET: ReadonlySet<string> = new Set<string>(ALL_SLOT_IDS);

export function isThemeSlotId(v: string): v is ThemeSlotId {
  return SLOT_SET.has(v);
}

/** Chỉ số tháng 0..11 (như `Date.getMonth()`) → `'01'..'12'`; tự quay vòng nếu ngoài khoảng. */
export function formatMonthKey(month0: number): MonthKey {
  const m = ((Math.trunc(month0) % 12) + 12) % 12;
  return MONTH_KEYS[m];
}

export function monthSlot(month0: number): ThemeSlotId {
  return `month-${formatMonthKey(month0)}`;
}

export function mascotSlot(slug: BranchSlug, gender: MascotGender): ThemeSlotId {
  return `mascot-${slug}-${gender}`;
}

export type ParsedThemeSlot =
  | { kind: 'month'; monthKey: MonthKey }
  | { kind: 'mascot'; slug: BranchSlug; gender: MascotGender };

/** Tách slot id thành thành phần có kiểu. */
export function parseThemeSlot(slot: ThemeSlotId): ParsedThemeSlot {
  if (slot.startsWith('month-')) {
    return { kind: 'month', monthKey: slot.slice(6) as MonthKey };
  }
  const [, slug, gender] = slot.split('-') as [string, BranchSlug, MascotGender];
  return { kind: 'mascot', slug, gender };
}

/** URL ảnh mặc định đóng gói trong `public/themes/` (Vite phục vụ tại `/themes/...`).
 *  Ảnh tháng không phân tỷ lệ; linh vật mặc định `1x1`. */
export function defaultAssetUrl(slot: ThemeSlotId, ratio?: MascotAspectRatio): string {
  const p = parseThemeSlot(slot);
  if (p.kind === 'month') return `/themes/months/m${p.monthKey}.webp`;
  return `/themes/mascots/${p.gender}/${p.slug}-${ratio ?? '1x1'}.webp`;
}

/** Nhãn hiển thị: `'Tháng 1'`, `'Tý · Nam'`. */
export function slotDisplayLabel(slot: ThemeSlotId): string {
  const p = parseThemeSlot(slot);
  if (p.kind === 'month') return `Tháng ${Number(p.monthKey)}`;
  return `${BRANCH_LABELS[p.slug]} · ${GENDER_LABELS[p.gender]}`;
}

// ---------------------------------------------------------------------------
// Khớp tên tệp → slot (dùng khi "Nạp nhanh thư mục")
// ---------------------------------------------------------------------------

/** Alias Địa Chi sau khi bỏ dấu, viết thường. `ti` = Tỵ (Rắn) theo quy ước gói ảnh;
 *  Tý (Chuột) dùng `ty`/`chuot`. "Tý"/"Tí" và "Tỵ"/"Tị" được tách TRƯỚC khi bỏ dấu. */
const BRANCH_ALIASES: Record<BranchSlug, readonly string[]> = {
  ty: ['ty', 'chuot', 'rat', 'mouse'],
  suu: ['suu', 'trau', 'ox', 'buffalo'],
  dan: ['dan', 'ho', 'tiger'],
  mao: ['mao', 'meo', 'cat'],
  thin: ['thin', 'rong', 'dragon'],
  tyj: ['tyj', 'ti', 'ran', 'snake'],
  ngo: ['ngo', 'ngua', 'horse'],
  mui: ['mui', 'de', 'goat', 'sheep'],
  than: ['than', 'khi', 'monkey'],
  dau: ['dau', 'ga', 'rooster', 'chicken'],
  tuat: ['tuat', 'cho', 'dog'],
  hoi: ['hoi', 'heo', 'lon', 'pig', 'boar'],
};

const GENDER_ALIASES: Record<MascotGender, readonly string[]> = {
  male: ['male', 'nam', 'm', 'boy', 'trai'],
  female: ['female', 'nu', 'f', 'girl', 'gai'],
};

/** Từ bỏ qua khi khớp (tiền tố, tỷ lệ, hậu tố biến thể). */
const IGNORED_TOKENS: ReadonlySet<string> = new Set([
  'mascot',
  'linh',
  'vat',
  'linhvat',
  'art',
  'toy',
  'arttoy',
  '1x1',
  '16x9',
  'mobile',
  'main',
]);

const MONTH_PREFIXES: ReadonlySet<string> = new Set(['b', 'm', 't', 'month', 'thang']);

const BRANCH_LOOKUP: ReadonlyMap<string, BranchSlug> = new Map(
  BRANCH_SLUGS.flatMap((slug) => BRANCH_ALIASES[slug].map((a) => [a, slug] as const)),
);
const GENDER_LOOKUP: ReadonlyMap<string, MascotGender> = new Map(
  MASCOT_GENDERS.flatMap((g) => GENDER_ALIASES[g].map((a) => [a, g] as const)),
);

/** Chuẩn hoá tên tệp: bỏ thư mục & đuôi, viết thường, tách Tỵ/Tý trước khi bỏ dấu. */
function normalizeFileStem(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const stem = base.replace(/\.(png|jpe?g|webp)$/i, '');
  return stem
    .normalize('NFC')
    .toLowerCase()
    .replace(/tỵ|tị/g, 'tyj') // Tỵ/Tị (dấu nặng) = Rắn
    .replace(/tý|tí/g, 'ty') // Tý/Tí (dấu sắc) = Chuột
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function parseMonthNumber(s: string): MonthKey | null {
  if (!/^\d{1,2}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 12 ? MONTH_KEYS[n - 1] : null;
}

/**
 * Khớp tên tệp người dùng → slot. Nhận:
 * - Tháng: `b01..b12`, `m01..m12`, `month-01`, `thang-01`, `thang 1`, `t01`…
 * - Linh vật: `<chi>-<giới tính>` theo thứ tự bất kỳ, vd. `ty-nam`, `tyj-male`, `mao-nu`,
 *   `mascot-thin-female-16x9`, `Tỵ Nữ`, `ran_nu`.
 * Trả `null` nếu không khớp hoặc mơ hồ.
 */
export function matchSlotFromFileName(fileName: string): ThemeSlotId | null {
  const stem = normalizeFileStem(fileName);
  const tokens = stem.split(/[-_.\s]+/).filter((t) => t.length > 0 && !IGNORED_TOKENS.has(t));
  if (tokens.length === 0) return null;

  // Tháng: 1 token dạng tiền tố+số (`b01`, `thang12`) hoặc 2 token (`thang`, `1`).
  if (tokens.length === 1) {
    const m = /^(b|m|t|month|thang)(\d{1,2})$/.exec(tokens[0]);
    const key = m ? parseMonthNumber(m[2]) : null;
    if (key) return `month-${key}`;
  }
  if (tokens.length === 2 && MONTH_PREFIXES.has(tokens[0])) {
    const key = parseMonthNumber(tokens[1]);
    if (key) return `month-${key}`;
  }

  // Linh vật: đúng 1 token Địa Chi + đúng 1 token giới tính.
  if (tokens.length !== 2) return null;
  let slug: BranchSlug | null = null;
  let gender: MascotGender | null = null;
  for (const t of tokens) {
    const s = BRANCH_LOOKUP.get(t);
    const g = GENDER_LOOKUP.get(t);
    if (s && !slug) slug = s;
    else if (g && !gender) gender = g;
    else return null;
  }
  return slug && gender ? mascotSlot(slug, gender) : null;
}
