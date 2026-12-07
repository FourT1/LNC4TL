// ============================================================================
// tuvi_engine.ts — Tử Vi (Purple Star Astrology) engine
// Wrapper around `iztro` library for natal chart & horoscope computation
// ============================================================================

import { astro } from 'iztro';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  PalaceData,
  StarData,
  HoroscopeOverlay,
  ChartInterpretation,
} from './types';
import { dmyToIso, formatDMY, currentHourIndex } from './calendar_engine';
import { validateSolarBirthDate, isValidBirthTimeIndex } from './auth';
import rules from '../data/rules_dictionary.json';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Thứ tự Tứ Hóa trong mảng `mutagen` của iztro */
const MUTAGEN_ORDER = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];

/** Cache lá số iztro theo thông tin sinh */
const astroCache = new Map<string, ReturnType<typeof astro.astrolabeBySolarDate>>();
function getAstrolabe(p: PersonProfile) {
  const key = `${p.id}|${p.solarBirthDate}|${p.birthTimeIndex}|${p.gender}`;
  let a = astroCache.get(key);
  if (!a) { a = astro.astrolabeBySolarDate(dmyToIso(p.solarBirthDate), p.birthTimeIndex, p.gender === '男' ? '男' : '女', true, 'vi-VN'); astroCache.set(key, a); }
  return a;
}

/** Bảng chuẩn hóa chính tả tên sao đã kiểm chứng (không gộp các sao khác nhau như Đào Hoa/Hàm Trì) */
const STAR_SPELLING_MAP: Record<string, string> = {
  'Thiên Hỷ': 'Thiên Hỉ',
  'Thiên Diêu': 'Thiên Riêu',
  'Tả Phù': 'Tả Phụ',
};

/** Chuẩn hóa tên sao hiển thị về khóa tiếng Việt thống nhất */
export function normalizeStarDisplayName(name: string): string {
  const nfc = (name ?? '').normalize('NFC').trim();
  return STAR_SPELLING_MAP[nfc] ?? nfc;
}

/** Khóa tra cứu sao ổn định (hỗ trợ đối chiếu qua các lớp & chính tả) */
export function canonicalStarKey(name: string): string {
  return normalizeStarDisplayName(name).toLowerCase();
}

/**
 * Map a single iztro star object to our StarData type.
 */
function mapStar(
  star: any,
  type: StarData['type'],
): StarData {
  return {
    name: normalizeStarDisplayName(star?.name ?? ''),
    brightness: star?.brightness ?? '',
    mutagen: star?.mutagen ?? '',
    type,
  };
}

/**
 * Map an array of iztro star objects to StarData[].
 */
function mapStars(
  stars: any[] | undefined | null,
  type: StarData['type'],
): StarData[] {
  if (!Array.isArray(stars)) return [];
  return stars.map((s) => mapStar(s, type));
}

/**
 * Map an iztro palace object to our PalaceData type.
 */
function mapPalace(palace: any, index: number): PalaceData {
  return {
    name: palace?.name ?? `Cung ${index}`,
    position: index,
    ganZhi: palace?.heavenlyStem && palace?.earthlyBranch
      ? `${palace.heavenlyStem} ${palace.earthlyBranch}`
      : '',
    majorStars: mapStars(palace?.majorStars, 'major'),
    minorStars: mapStars(palace?.minorStars, 'minor'),
    adjectiveStars: mapStars(palace?.adjectiveStars, 'adjective'),
    decadalAge: palace?.decadal?.range ?? palace?.decadal ?? undefined,
    isBodyPalace: Boolean(palace?.isBodyPalace),
    changsheng12: palace?.changsheng12 || undefined,
    boshi12: palace?.boshi12 || undefined,
    suiqian12: palace?.suiqian12 || undefined,
    jiangqian12: palace?.jiangqian12 || undefined,
  };
}

/**
 * Safely extract the GanZhi string from a palace.
 * iztro palace objects may use different property names.
 */
function getPalaceGanZhi(palace: any): string {
  // Try common property names
  if (palace?.heavenlyStem && palace?.earthlyBranch) {
    return `${palace.heavenlyStem} ${palace.earthlyBranch}`;
  }
  if (palace?.gan && palace?.zhi) {
    return `${palace.gan} ${palace.zhi}`;
  }
  return '';
}

// ---------------------------------------------------------------------------
// Luận lá số
// ---------------------------------------------------------------------------

/** Lời luận theo hành của Ngũ hành cục */
const FIVE_ELEMENT_TEXT: Record<string, string> = {
  'Thủy': 'Thủy cục: tính linh hoạt, thông minh, giỏi thích nghi; cần giữ sự kiên định.',
  'Mộc': 'Mộc cục: nhân hậu, có chí tiến thủ, phát triển bền bỉ theo thời gian.',
  'Kim': 'Kim cục: cương trực, quyết đoán, trọng nguyên tắc; nên mềm mỏng hơn trong giao tiếp.',
  'Thổ': 'Thổ cục: điềm đạm, đáng tin cậy, chắc chắn; thành công đến từ sự tích lũy.',
  'Hỏa': 'Hỏa cục: nhiệt huyết, nhanh nhạy, giàu năng lượng; cần tiết chế nóng vội.',
};

/** Chuẩn hóa tiếng Việt (NFC + kiểu bỏ dấu) để so khớp tên */
const nfcVi = (s: string) => (s ?? '').normalize('NFC').replace(/oả/g, 'ỏa').replace(/uỷ/g, 'ủy');

/** Ý nghĩa độ sáng chính tinh */
const BRIGHTNESS_TEXT: Record<string, string> = {
  'Miếu': 'miếu địa, phát huy mạnh mặt tốt',
  'Vượng': 'vượng địa, phát huy mạnh mặt tốt',
  'Đắc': 'đắc địa, khá tốt',
  'Lợi': 'lợi địa, khá tốt',
  'Bình': 'bình hòa, tốt xấu ở mức trung bình',
  'Bất': 'bất đắc, kém, dễ lộ mặt xấu',
  'Hãm': 'hãm địa, kém, dễ lộ mặt xấu',
};

/** Ý nghĩa Tứ Hóa gốc */
const NATAL_MUTAGEN_TEXT: Record<string, string> = {
  'Lộc': 'Hóa Lộc thêm may mắn, tài lộc và sự hanh thông',
  'Quyền': 'Hóa Quyền tăng ý chí, quyền lực và khả năng nắm việc',
  'Khoa': 'Hóa Khoa mang danh tiếng, học vấn và quý nhân nâng đỡ',
  'Kỵ': 'Hóa Kỵ gây vướng mắc, lo nghĩ, thị phi; cần thận trọng',
};

/** Ý nghĩa phụ tinh cát / sát */
const MINOR_TEXT: Record<string, { good: boolean; text: string }> = {
  'Tả Phù': { good: true, text: 'được người khác giúp sức' },
  'Hữu Bật': { good: true, text: 'được người khác giúp sức' },
  'Văn Xương': { good: true, text: 'thông minh, có học vấn' },
  'Văn Khúc': { good: true, text: 'khéo léo, có tài văn nghệ' },
  'Lộc Tồn': { good: true, text: 'có lộc, giữ của, tính cẩn trọng' },
  'Thiên Mã': { good: true, text: 'năng động, hay đi lại, thay đổi' },
  'Thiên Khôi': { good: true, text: 'có quý nhân phù trợ' },
  'Thiên Việt': { good: true, text: 'có quý nhân phù trợ' },
  'Kình Dương': { good: false, text: 'cương mãnh, dễ va chạm' },
  'Đà La': { good: false, text: 'chậm trễ, dây dưa, ngấm ngầm' },
  'Hỏa Tinh': { good: false, text: 'nóng vội, biến cố bất ngờ' },
  'Linh Tinh': { good: false, text: 'nóng nảy, lo âu ngầm' },
  'Địa Không': { good: false, text: 'lý tưởng, phá cách nhưng dễ hao tán' },
  'Địa Kiếp': { good: false, text: 'phá cách, dễ hao tán bất ngờ' },
};

/** Sao tình duyên */
const LOVE_STAR_TEXT: Record<string, string> = {
  'Hồng Loan': 'duyên dáng, dễ có tin vui tình cảm',
  'Thiên Hỷ': 'vui vẻ, có hỷ sự',
  'Hàm Trì': 'đào hoa, sức hút mạnh nhưng dễ vướng chuyện tình',
  'Thiên Diêu': 'đa tình, lãng mạn, dễ sa đà',
  'Cô Thần': 'tính cô độc, dễ muộn duyên',
  'Quả Tú': 'dễ cảm thấy lẻ loi, muộn duyên',
  'Thiên Hình': 'nghiêm khắc, dễ xung khắc',
  'Thiên Khốc': 'dễ buồn phiền trong tình cảm',
  'Thiên Hư': 'dễ hư hao, trống trải trong tình cảm',
  'Long Trì': 'thanh lịch, hôn nhân trang trọng',
  'Phụng Các': 'thanh lịch, hôn nhân trang trọng',
};
/** Luận chi tiết 14 chính tinh: [tính cách, tình cảm, sự nghiệp, tài chính] */
const MAJOR_DETAIL: Record<string, [string, string, string, string]> = {
  'Tử Vi': ['Tử Vi là đế tinh: phong thái đường hoàng, tự trọng cao, có khả năng lãnh đạo, thích được tôn trọng nhưng đôi khi bảo thủ, khó nghe lời người khác.',
    'Trong tình cảm coi trọng thể diện, muốn người phối ngẫu có địa vị; dễ gặp người đứng đắn nhưng cần bớt áp đặt.',
    'Hợp vai trò quản lý, điều hành, cơ quan nhà nước hoặc doanh nghiệp lớn; càng có cát tinh hỗ trợ càng dễ thăng tiến.',
    'Tài chính ổn định, tiền đến từ địa vị và uy tín; nên tránh chi tiêu phô trương.'],
  'Thiên Cơ': ['Thiên Cơ là trí tinh: thông minh, nhanh nhạy, giỏi tính toán và lập kế hoạch, hay suy nghĩ nhiều nên dễ lo âu, thay đổi ý định.',
    'Tình cảm tinh tế, chu đáo nhưng hay lo xa; hợp người hiểu biết, biết lắng nghe.',
    'Hợp nghề tham mưu, kỹ thuật, nghiên cứu, kế hoạch, công nghệ; công việc dễ thay đổi, cần chọn hướng dài hạn.',
    'Kiếm tiền bằng trí óc, thu nhập lên xuống theo kế hoạch; tránh đầu cơ khi chưa tính kỹ.'],
  'Thái Dương': ['Thái Dương chủ quang minh: cởi mở, nhiệt tình, rộng lượng, thích giúp người, trọng danh dự; đôi khi nóng tính và hao sức vì việc chung.',
    'Tình cảm thẳng thắn, ấm áp, hay quan tâm người khác; cần dành thời gian cho gia đình hơn công việc.',
    'Hợp công việc giao tiếp, giáo dục, truyền thông, chính trị, công vụ; danh tiếng giúp sự nghiệp đi lên.',
    'Tiền bạc đến nhờ danh tiếng và quan hệ; dễ hào phóng quá mức nên cần giữ lại phần tích lũy.'],
  'Vũ Khúc': ['Vũ Khúc là tài tinh: cương nghị, quyết đoán, thực tế, làm việc có kỷ luật; tính hơi cứng rắn, ít bộc lộ cảm xúc.',
    'Tình cảm khô khan, ít lời ngọt; dễ muộn duyên hoặc cần thời gian để hòa hợp.',
    'Hợp tài chính, ngân hàng, kinh doanh, kỹ thuật, quân sự; giỏi quản lý tiền và nguồn lực.',
    'Có năng khiếu kiếm tiền và quản lý tài sản; tài lộc tăng dần nhờ sự chăm chỉ.'],
  'Thiên Đồng': ['Thiên Đồng là phúc tinh: hiền hòa, dễ gần, lạc quan, thích hưởng thụ và yên ổn; đôi khi thiếu quyết tâm, dễ lười biếng.',
    'Tình cảm dịu dàng, nặng tình nghĩa; hôn nhân thường êm ấm nếu cả hai cùng vun đắp.',
    'Hợp nghề dịch vụ, phúc lợi, giáo dục, nghệ thuật; thành công đến muộn, cần chủ động hơn.',
    'Tiền bạc đủ dùng, thường có phúc được hưởng; nên lập kế hoạch tiết kiệm rõ ràng.'],
  'Liêm Trinh': ['Liêm Trinh chủ tính cách phức tạp: mạnh mẽ, có nguyên tắc, nhiều tham vọng, giàu cảm xúc; khi hãm dễ nóng nảy, cố chấp.',
    'Tình cảm mãnh liệt, sâu sắc nhưng dễ ghen; cần sự tin tưởng và thẳng thắn.',
    'Hợp chính trị, pháp luật, quản lý, kỹ thuật, kinh doanh; có khả năng chịu áp lực cao.',
    'Tiền đến từ năng lực và quan hệ; cẩn trọng giấy tờ, hợp đồng để tránh rắc rối.'],
  'Thiên Phủ': ['Thiên Phủ là kho tàng: điềm đạm, chín chắn, thận trọng, biết giữ gìn; đôi khi quá an toàn, ngại thay đổi.',
    'Tình cảm ổn định, chung thủy, chăm lo gia đình; hợp người biết vun vén.',
    'Hợp quản lý hành chính, tài chính, kho vận, công việc ổn định lâu dài.',
    'Giỏi tích lũy, giữ của; tài sản tăng đều theo thời gian.'],
  'Thái Âm': ['Thái Âm chủ sự dịu dàng: tinh tế, kín đáo, giàu cảm xúc, có óc thẩm mỹ; dễ đa sầu, nhạy cảm với lời nói người khác.',
    'Tình cảm lãng mạn, chu đáo, coi trọng gia đình; hợp người ôn hòa, biết chia sẻ.',
    'Hợp nghề tài chính, bất động sản, nghệ thuật, thiết kế, chăm sóc; làm việc bền bỉ, tiến chậm mà chắc.',
    'Giỏi tích lũy, có duyên với nhà đất; tài lộc tăng dần, nhất là khi sao sáng.'],
  'Tham Lang': ['Tham Lang chủ dục vọng: đa tài, khéo giao tiếp, ham học hỏi, thích cái mới và hưởng thụ; cần tiết chế ham muốn.',
    'Tình cảm sôi nổi, đào hoa, dễ có nhiều mối quan hệ; cần chung thủy để giữ hạnh phúc.',
    'Hợp kinh doanh, ngoại giao, giải trí, ẩm thực, nghệ thuật; thành công thường đến sau tuổi trung niên.',
    'Kiếm tiền nhanh nhờ quan hệ và nhạy bén; cũng dễ tiêu nhanh, nên giữ kỷ luật chi tiêu.'],
  'Cự Môn': ['Cự Môn chủ ngôn ngữ: sắc sảo, giỏi phân tích, lý lẽ chặt chẽ, hay hoài nghi; lời nói thẳng dễ gây thị phi.',
    'Tình cảm dễ có hiểu lầm do lời nói; cần mềm mỏng, tránh tranh cãi.',
    'Hợp nghề dùng lời nói: luật sư, giáo viên, tư vấn, truyền thông, bán hàng.',
    'Tiền đến từ tài ăn nói và chuyên môn; cẩn trọng tranh chấp tiền bạc.'],
  'Thiên Tướng': ['Thiên Tướng chủ ấn tín: chính trực, trọng nghĩa, hay giúp đỡ, có trách nhiệm; đôi khi dễ bị người khác lợi dụng.',
    'Tình cảm chân thành, biết chăm sóc; hôn nhân thường hòa thuận, được bạn đời nâng đỡ.',
    'Hợp hành chính, quản lý, dịch vụ, công việc cần uy tín và sự tin cậy.',
    'Tài chính ổn định, thường có quý nhân giúp; nên tránh bảo lãnh tiền bạc cho người khác.'],
  'Thiên Lương': ['Thiên Lương là ấm tinh: nhân hậu, chín chắn, thích che chở người khác, có tư chất người thầy; đôi khi hơi gia trưởng.',
    'Tình cảm bền vững, hay chăm lo cho người thân; dễ hợp người chín chắn hoặc lớn tuổi hơn.',
    'Hợp y tế, giáo dục, pháp luật, bảo hiểm, công tác xã hội; được cấp trên tin tưởng.',
    'Tiền bạc không quá dư dả nhưng hay gặp may khi khó khăn; nên đầu tư an toàn.'],
  'Thất Sát': ['Thất Sát là tướng tinh: can đảm, quyết liệt, độc lập, dám nghĩ dám làm; tính nóng vội, đời nhiều biến động.',
    'Tình cảm mạnh mẽ nhưng dễ xung khắc; nên kết hôn muộn và học cách nhường nhịn.',
    'Hợp quân đội, công an, kỹ thuật, kinh doanh mạo hiểm; thành bại đều nhanh.',
    'Tài chính thăng trầm, có lúc phát mạnh; cần dự phòng cho giai đoạn khó.'],
  'Phá Quân': ['Phá Quân chủ phá cũ lập mới: dũng cảm, thích đổi mới, không chịu gò bó; dễ bốc đồng, thiếu kiên nhẫn.',
    'Tình cảm nhiều sóng gió, dễ thay đổi; cần sự bao dung từ cả hai phía.',
    'Hợp công việc khai phá, cải tổ, kỹ thuật, kinh doanh tự do; cần kiên trì để giữ thành quả.',
    'Tiền vào ra lớn, dễ hao tán; nên tích lũy tài sản cố định.'],
};

/** Phạm vi chủ quản của từng cung */
const PALACE_AREA: Record<string, string> = {
  'Mệnh': 'bản thân và hướng đi chung',
  'Huynh Đệ': 'anh chị em, bạn bè thân',
  'Phu Thê': 'tình cảm, hôn nhân',
  'Tử Nữ': 'con cái, cấp dưới',
  'Tài Bạch': 'tiền bạc, thu nhập',
  'Tật Ách': 'sức khỏe, bệnh tật',
  'Thiên Di': 'đi xa, giao tiếp bên ngoài',
  'Nô Bộc': 'bạn bè, đối tác',
  'Quan Lộc': 'công việc, sự nghiệp',
  'Điền Trạch': 'nhà cửa, tài sản',
  'Phúc Đức': 'phúc phần, tinh thần',
  'Phụ Mẫu': 'cha mẹ, cấp trên, giấy tờ',
};

/** Ý nghĩa các sao lưu niên */
const LUU_STAR_TEXT: Record<string, string> = {
  'Lưu Lộc': 'thêm nguồn thu, cơ hội kiếm tiền',
  'Lưu Dương': 'dễ va chạm, tranh chấp',
  'Lưu Đà': 'công việc chậm trễ, vướng mắc',
  'Lưu Mã': 'di chuyển, thay đổi',
  'Lưu Khôi': 'có quý nhân giúp đỡ',
  'Lưu Việt': 'có quý nhân giúp đỡ',
  'Lưu Xương': 'thuận lợi học hành, giấy tờ',
  'Lưu Khúc': 'thuận lợi giao tiếp, văn nghệ',
  'Lưu Loan': 'có duyên, tin vui tình cảm',
  'Lưu Hỷ': 'có chuyện vui, hỷ sự',
  'Niên Giải': 'hóa giải bớt rắc rối',
};

/** Các cung được luận (12 cung) và khía cạnh tương ứng, theo thứ tự hiển thị */
const INTERPRET_PALACES: { name: string; aspect: keyof ChartInterpretation }[] = [
  { name: 'Mệnh', aspect: 'personality' },
  { name: 'Phu Thê', aspect: 'love' },
  { name: 'Quan Lộc', aspect: 'career' },
  { name: 'Tài Bạch', aspect: 'finance' },
  { name: 'Điền Trạch', aspect: 'finance' },
  { name: 'Phúc Đức', aspect: 'lifestyle' },
  { name: 'Tử Nữ', aspect: 'other' },
  { name: 'Thiên Di', aspect: 'other' },
  { name: 'Huynh Đệ', aspect: 'other' },
  { name: 'Tật Ách', aspect: 'other' },
  { name: 'Nô Bộc', aspect: 'other' },
  { name: 'Phụ Mẫu', aspect: 'other' },
];

function starShortDesc(name: string): string {
  const d = (rules as any).starDescriptions?.[name]?.shortDesc;
  return typeof d === 'string' ? d.trim() : '';
}

function starNature(name: string): string {
  const n = (rules as any).starDescriptions?.[name]?.nature;
  return typeof n === 'string' ? n.trim() : '';
}

/** Vị trí cung theo tên (bỏ tiền tố "Cung") */
function findPalaceIdx(chart: NatalChart, pName: string): number {
  return (chart.palaces ?? []).findIndex((p) => nfcVi(p.name).replace(/^Cung\s+/, '') === nfcVi(pName));
}

/** Chính tinh của cung; vô chính diệu thì mượn cung xung chiếu */
function majorsOf(chart: NatalChart, idx: number): { stars: StarData[]; borrowed: boolean } {
  const own = (chart.palaces?.[idx]?.majorStars ?? []).filter((s) => s?.name);
  if (own.length) return { stars: own, borrowed: false };
  const opp = (chart.palaces?.[(idx + 6) % 12]?.majorStars ?? []).filter((s) => s?.name);
  return { stars: opp, borrowed: true };
}

function starLabel(s: StarData): string {
  const extra = [s.brightness, s.mutagen ? `Hóa ${s.mutagen}` : ''].filter(Boolean).join(', ');
  return `${s.name}${extra ? ` (${extra})` : ''}`;
}

/** Câu luận một chính tinh theo khía cạnh (0..3) */
function majorSentence(s: StarData, aspect: number): string {
  const detail = MAJOR_DETAIL[nfcVi(s.name)]?.[aspect] ?? starShortDesc(s.name);
  const extra: string[] = [];
  const b = BRIGHTNESS_TEXT[nfcVi(s.brightness ?? '')];
  if (b) extra.push(`${s.name} ở thế ${b}`);
  const m = s.mutagen ? NATAL_MUTAGEN_TEXT[nfcVi(s.mutagen)] : '';
  if (m) extra.push(m);
  return [detail, extra.length ? `${extra.join('; ')}.` : ''].filter(Boolean).join(' ');
}

/** Câu luận phụ tinh theo bảng tra */
function tableSentence(p: PalaceData | undefined, pick: (n: string) => { good: boolean; text: string } | undefined): string {
  const good: string[] = [];
  const bad: string[] = [];
  for (const s of [...(p?.minorStars ?? []), ...(p?.adjectiveStars ?? [])]) {
    const t = s?.name ? pick(nfcVi(s.name)) : undefined;
    if (t) (t.good ? good : bad).push(`${s.name} (${t.text})`);
  }
  const out: string[] = [];
  if (good.length) out.push(`Sao tốt hỗ trợ: ${good.join(', ')}.`);
  if (bad.length) out.push(`Sao xấu cần lưu ý: ${bad.join(', ')}.`);
  return out.join(' ');
}

/**
 * Tổng hợp lời luận lá số theo khía cạnh từ Ngũ hành cục + chính tinh 12 cung.
 * Sao thiếu shortDesc dùng câu chung theo nature.
 */
export function getChartInterpretation(chart: NatalChart): ChartInterpretation {
  const result: ChartInterpretation = { personality: [], love: [], career: [], finance: [], lifestyle: [], other: [] };

  const LOVE_BAD = ['Cô Thần', 'Quả Tú', 'Thiên Hình', 'Thiên Khốc', 'Thiên Hư'];
  const minorPick = (n: string) => MINOR_TEXT[n];
  const lovePick = (n: string) =>
    LOVE_STAR_TEXT[n] ? { good: !LOVE_BAD.includes(n), text: LOVE_STAR_TEXT[n] } : MINOR_TEXT[n];

  /** Luận chi tiết một cung: giới thiệu + từng chính tinh + phụ tinh */
  const detail = (pName: string, aspectIdx: number, pick: typeof minorPick): string[] => {
    const idx = findPalaceIdx(chart, pName);
    if (idx < 0) return [];
    const { stars, borrowed } = majorsOf(chart, idx);
    const area = PALACE_AREA[pName] ? ` (${PALACE_AREA[pName]})` : '';
    const lines: string[] = [];
    if (!stars.length) lines.push(`Cung ${pName}${area} vô chính diệu, cung xung chiếu cũng không có chính tinh.`);
    else if (borrowed)
      lines.push(`Cung ${pName}${area} vô chính diệu, mượn chính tinh cung xung chiếu: ${stars.map(starLabel).join(', ')}; ảnh hưởng gián tiếp, dễ thay đổi theo hoàn cảnh.`);
    else lines.push(`Cung ${pName}${area} có ${stars.map(starLabel).join(', ')}.`);
    for (const s of stars) lines.push(majorSentence(s, aspectIdx));
    const t = tableSentence(chart.palaces[idx], pick);
    if (t) lines.push(t);
    return lines;
  };

  /** Luận ngắn một cung: chính tinh + mô tả ngắn + phụ tinh */
  const brief = (pName: string): string[] => {
    const idx = findPalaceIdx(chart, pName);
    if (idx < 0) return [];
    const { stars, borrowed } = majorsOf(chart, idx);
    const area = PALACE_AREA[pName] ? ` (${PALACE_AREA[pName]})` : '';
    const clauses = stars.map((s) => {
      const d = starShortDesc(s.name) || (starNature(s.name) ? `mang tính ${starNature(s.name)}` : '');
      return d ? `${starLabel(s)}: ${d}` : starLabel(s);
    });
    const lines = [
      clauses.length
        ? `Cung ${pName}${area}${borrowed ? ' vô chính diệu, mượn cung xung chiếu' : ''} — ${clauses.join('; ')}.`
        : `Cung ${pName}${area} vô chính diệu.`,
    ];
    const t = tableSentence(chart.palaces[idx], minorPick);
    if (t) lines.push(t);
    return lines;
  };

  const ASPECT_IDX: Partial<Record<keyof ChartInterpretation, number>> = { personality: 0, love: 1, career: 2, finance: 3 };
  for (const { name: pName, aspect } of INTERPRET_PALACES) {
    const ai = ASPECT_IDX[aspect];
    const lines =
      ai !== undefined ? detail(pName, ai, aspect === 'love' ? lovePick : minorPick) : brief(pName);
    result[aspect].push(...lines);
  }
  if (chart.soul || chart.body)
    result.personality.push(`Mệnh chủ ${chart.soul || '?'}, Thân chủ ${chart.body || '?'}: Mệnh chủ thể hiện bản chất bẩm sinh, Thân chủ thể hiện xu hướng hành động về sau.`);

  const fe = nfcVi(chart.fiveElement);
  const element = Object.keys(FIVE_ELEMENT_TEXT).find((k) => fe.includes(nfcVi(k)));
  if (element) result.lifestyle.unshift(`Ngũ hành cục — ${FIVE_ELEMENT_TEXT[element]}`);

  return result;
}

// ---------------------------------------------------------------------------
// Main: getNatalChart
// ---------------------------------------------------------------------------

/**
 * Tạo lá số Tử Vi tiên thiên từ thông tin sinh.
 * @param profile - Thông tin cá nhân (PersonProfile)
 * @returns NatalChart - Lá số đầy đủ
 */
export function getNatalChart(profile: PersonProfile): NatalChart {
  if (
    !profile?.solarBirthDate ||
    !validateSolarBirthDate(profile.solarBirthDate) ||
    !isValidBirthTimeIndex(profile.birthTimeIndex) ||
    profile.birthTimeIndex < 0 ||
    profile.birthTimeIndex > 12
  ) {
    return {
      profileId: profile?.id ?? '',
      solarDate: '',
      lunarDate: '',
      soul: '',
      body: '',
      fiveElement: '',
      palaces: [],
    };
  }
  try {
    const astrolabe = getAstrolabe(profile);

    // Map 12 palaces
    const palaces: PalaceData[] = [];
    if (Array.isArray(astrolabe.palaces)) {
      astrolabe.palaces.forEach((palace: any, index: number) => {
        const mapped = mapPalace(palace, index);
        // Override ganZhi with safer extraction
        mapped.ganZhi = getPalaceGanZhi(palace) || mapped.ganZhi;
        palaces.push(mapped);
      });
    }

    const bodyIdx = palaces.findIndex((p) => p.isBodyPalace);
    const chart: NatalChart = {
      profileId: profile.id,
      solarDate: formatDMY(astrolabe.solarDate ?? dmyToIso(profile.solarBirthDate)),
      lunarDate: astrolabe.lunarDate ?? '',
      soul: astrolabe.soul ?? '',
      body: astrolabe.body ?? '',
      fiveElement: astrolabe.fiveElementsClass ?? '',
      bodyPalaceIndex: bodyIdx >= 0 ? bodyIdx : undefined,
      bodyPalaceName: bodyIdx >= 0 ? palaces[bodyIdx].name : undefined,
      palaces,
    };
    chart.interpretation = getChartInterpretation(chart);
    return chart;
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi tạo lá số cho ${profile.id}:`, error);
    // Return minimal fallback chart
    return {
      profileId: profile.id,
      solarDate: formatDMY(dmyToIso(profile.solarBirthDate)),
      lunarDate: '',
      soul: '',
      body: '',
      fiveElement: '',
      palaces: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Main: getDailyHoroscope
// ---------------------------------------------------------------------------

/**
 * Lấy Lưu Niên/Nguyệt/Nhật/Thời overlay cho một ngày cụ thể.
 * @param profile - Thông tin cá nhân
 * @param date - Ngày dương lịch dạng 'YYYY-M-D'
 * @returns DailyHoroscope - Dữ liệu horoscope đầy đủ
 */
export function getDailyHoroscope(
  profile: PersonProfile,
  date: string,
  timeIndex?: number,
): DailyHoroscope {
  if (
    !profile?.solarBirthDate ||
    !validateSolarBirthDate(profile.solarBirthDate) ||
    !isValidBirthTimeIndex(profile.birthTimeIndex) ||
    profile.birthTimeIndex < 0 ||
    profile.birthTimeIndex > 12
  ) {
    const emptyOverlay: HoroscopeOverlay = { palaceOverlays: [], soulPalaceIndex: 0 };
    return {
      profileId: profile?.id ?? '',
      date,
      yearly: emptyOverlay,
      monthly: emptyOverlay,
      daily: emptyOverlay,
      hourly: emptyOverlay,
    };
  }
  try {
    const astrolabe = getAstrolabe(profile);

    const resolvedTimeIndex = timeIndex ?? currentHourIndex();
    const horoscope = astrolabe.horoscope(date, resolvedTimeIndex);

    /**
     * Map a horoscope scope (yearly/monthly/daily/hourly) to HoroscopeOverlay.
     * iztro scope shape: { index, stars: Star[12][], mutagen: [Lộc, Quyền, Khoa, Kỵ] }
     * - index: vị trí cung Mệnh lưu trên lưới 12 cung
     * - stars[i]: các sao lưu rơi vào cung i (tên có hậu tố "(n)/(y)/(m)/(d)/(h)")
     * - mutagen: tên 4 sao chính tinh/phụ tinh được Tứ Hóa lưu
     */
    function mapHoroscopeScope(scope: any, scopeType: StarData['type']): HoroscopeOverlay {
      const palaceOverlays: HoroscopeOverlay['palaceOverlays'] = [];
      if (!scope) return { palaceOverlays, soulPalaceIndex: 0 };

      const soulPalaceIndex: number = typeof scope.index === 'number' ? scope.index : 0;
      const mutagenStars: string[] = Array.isArray(scope.mutagen) ? scope.mutagen : [];

      for (let idx = 0; idx < 12; idx++) {
        // Sao lưu của scope rơi vào cung idx
        const scopeStars: any[] = Array.isArray(scope.stars?.[idx]) ? scope.stars[idx] : [];
        const stars: StarData[] = scopeStars.map((s) => ({
          ...mapStar(s, scopeType),
          name: String(s?.name ?? '').replace(/\([a-z]\)$/, ''),
        }));

        // Tứ Hóa lưu: sao gốc (trong cung idx) bị Hóa theo can của scope (dùng canonicalStarKey)
        const natal = astrolabe.palaces?.[idx];
        const natalKeys = new Set<string>(
          [...(natal?.majorStars ?? []), ...(natal?.minorStars ?? [])].map((s: any) =>
            canonicalStarKey(s?.name ?? '')
          ),
        );
        const mutagens: string[] = [];
        mutagenStars.forEach((starName, mIdx) => {
          const normName = normalizeStarDisplayName(starName);
          if (natalKeys.has(canonicalStarKey(normName))) {
            mutagens.push(`${normName} Hóa ${MUTAGEN_ORDER[mIdx]}`);
          }
        });

        palaceOverlays.push({ palaceIndex: idx, stars, mutagens });
      }

      return { palaceOverlays, soulPalaceIndex };
    }

    return {
      profileId: profile.id,
      date,
      decadal: mapHoroscopeScope(horoscope?.decadal, 'yearly'),
      age: mapHoroscopeScope(horoscope?.age, 'yearly'),
      yearly: mapHoroscopeScope(horoscope?.yearly, 'yearly'),
      monthly: mapHoroscopeScope(horoscope?.monthly, 'monthly'),
      daily: mapHoroscopeScope(horoscope?.daily, 'daily'),
      hourly: mapHoroscopeScope(horoscope?.hourly, 'hourly'),
    };
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi lấy horoscope ${profile.id} cho ngày ${date}:`, error);
    const emptyOverlay: HoroscopeOverlay = { palaceOverlays: [], soulPalaceIndex: 0 };
    return {
      profileId: profile.id,
      date,
      yearly: emptyOverlay,
      monthly: emptyOverlay,
      daily: emptyOverlay,
      hourly: emptyOverlay,
    };
  }
}

/** Ý nghĩa Tứ Hóa lưu niên */
const YEARLY_MUTAGEN_HINT: Record<string, string> = {
  'Lộc': 'thuận lợi, có lộc và cơ hội',
  'Quyền': 'tăng quyền lực, chủ động nhưng dễ va chạm',
  'Khoa': 'có danh tiếng, được quý nhân giúp đỡ',
  'Kỵ': 'trở ngại, thị phi; cần thận trọng',
};

/**
 * Luận vận hạn trong năm (Lưu niên) của ngày `date` ('YYYY-M-D').
 */
export function getYearlyFortune(profile: PersonProfile, chart: NatalChart, date: string): string[] {
  const lines: string[] = [];
  const yearly = getDailyHoroscope(profile, date).yearly;
  if (!yearly.palaceOverlays.length) return lines;

  const bare = (i: number) => nfcVi(chart.palaces?.[i]?.name ?? '').replace(/^Cung\s+/, '');
  const areaOf = (i: number) => (PALACE_AREA[bare(i)] ? ` (${PALACE_AREA[bare(i)]})` : '');

  try {
    const y: any = getAstrolabe(profile).horoscope(date).yearly;
    if (y?.heavenlyStem && y?.earthlyBranch) lines.push(`Năm ${y.heavenlyStem} ${y.earthlyBranch}.`);
  } catch {
    /* bỏ qua can chi năm */
  }

  const si = yearly.soulPalaceIndex;
  if (chart.palaces?.[si]) {
    const { stars, borrowed } = majorsOf(chart, si);
    lines.push(
      `Mệnh lưu niên đóng tại cung ${bare(si)}${areaOf(si)}: trọng tâm của năm xoay quanh lĩnh vực này.` +
        (stars.length ? ` Chính tinh${borrowed ? ' (mượn cung xung chiếu)' : ''}: ${stars.map(starLabel).join(', ')}.` : ''),
    );
    for (const s of stars) {
      const d = starShortDesc(s.name);
      if (d) lines.push(`${s.name}: ${d}`);
    }
  }

  for (const o of yearly.palaceOverlays) {
    for (const m of o.mutagens) {
      const key = Object.keys(YEARLY_MUTAGEN_HINT).find((k) => m.endsWith(`Hóa ${k}`));
      lines.push(
        `${m} tại cung ${bare(o.palaceIndex)}${areaOf(o.palaceIndex)}` +
          (key ? `: năm nay lĩnh vực này ${YEARLY_MUTAGEN_HINT[key]}.` : '.'),
      );
    }
  }

  for (const o of yearly.palaceOverlays) {
    const items = o.stars
      .map((s) => s.name)
      .filter(Boolean)
      .map((n) => (LUU_STAR_TEXT[nfcVi(n)] ? `${n} (${LUU_STAR_TEXT[nfcVi(n)]})` : n));
    if (items.length) lines.push(`Sao lưu tại cung ${bare(o.palaceIndex)}${areaOf(o.palaceIndex)}: ${items.join(', ')}.`);
  }

  lines.push('Lời khuyên: tận dụng các cung có Hóa Lộc, Hóa Quyền, Hóa Khoa và sao cát để chủ động hành động; với cung có Hóa Kỵ hoặc sát tinh lưu, nên thận trọng, tránh quyết định vội vàng.');
  return lines;
}

// ---------------------------------------------------------------------------
// Main: getHoroscopeForDate (raw data)
// ---------------------------------------------------------------------------

/**
 * Lấy dữ liệu thô từ iztro cho một ngày (dùng cho debug/advanced).
 * @param profile - Thông tin cá nhân
 * @param solarDateStr - Ngày dương lịch dạng 'YYYY-M-D'
 * @param timeIndex - Chỉ số giờ (0-12)
 */
export function getHoroscopeForDate(
  profile: PersonProfile,
  solarDateStr: string,
  timeIndex?: number,
): any {
  if (
    !profile?.solarBirthDate ||
    !validateSolarBirthDate(profile.solarBirthDate) ||
    !isValidBirthTimeIndex(profile.birthTimeIndex) ||
    profile.birthTimeIndex < 0 ||
    profile.birthTimeIndex > 12
  ) {
    return null;
  }
  try {
    const astrolabe = getAstrolabe(profile);

    const resolvedTimeIndex = timeIndex ?? 0;
    return astrolabe.horoscope(solarDateStr, resolvedTimeIndex);
  } catch (error) {
    console.error(`[tuvi_engine] Lỗi khi lấy raw horoscope:`, error);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Utility: Find palace by name
// ---------------------------------------------------------------------------

/**
 * Tìm cung theo tên trong lá số.
 * @param chart - Lá số NatalChart
 * @param name - Tên cung (tiếng Việt, e.g. "Mệnh", "Phu Thê")
 */
export function findPalaceByName(chart: NatalChart, name: string): PalaceData | undefined {
  return chart.palaces.find((p) => {
    const pName = p.name.toLowerCase();
    const searchName = name.toLowerCase();
    return pName === searchName || pName.includes(searchName);
  });
}

/**
 * Lấy tất cả sao trong một cung (gộp chính tinh, phụ tinh, tạp diệu).
 */
export function getAllStarsInPalace(palace: PalaceData): StarData[] {
  return [
    ...palace.majorStars,
    ...palace.minorStars,
    ...palace.adjectiveStars,
  ];
}
