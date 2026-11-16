// ============================================================================
// calendar_engine.ts — Âm lịch & Hán-Việt dictionary engine
// Wrapper around `lunar-typescript` with complete Vietnamese translation
// ============================================================================

import { Solar, Lunar } from 'lunar-typescript';
import type { LunarDateInfo } from './types';

// ---------------------------------------------------------------------------
// Hán-Việt Dictionaries
// ---------------------------------------------------------------------------

/** 10 Thiên Can (天干) */
const THIEN_CAN: Map<string, string> = new Map([
  ['甲', 'Giáp'], ['乙', 'Ất'], ['丙', 'Bính'], ['丁', 'Đinh'],
  ['戊', 'Mậu'], ['己', 'Kỷ'], ['庚', 'Canh'], ['辛', 'Tân'],
  ['壬', 'Nhâm'], ['癸', 'Quý'],
]);

/** 12 Địa Chi (地支) */
const DIA_CHI: Map<string, string> = new Map([
  ['子', 'Tý'], ['丑', 'Sửu'], ['寅', 'Dần'], ['卯', 'Mão'],
  ['辰', 'Thìn'], ['巳', 'Tỵ'], ['午', 'Ngọ'], ['未', 'Mùi'],
  ['申', 'Thân'], ['酉', 'Dậu'], ['戌', 'Tuất'], ['亥', 'Hợi'],
]);

/** 12 Con giáp (生肖) */
const CON_GIAP: Map<string, string> = new Map([
  ['鼠', 'Chuột'], ['牛', 'Trâu'], ['虎', 'Hổ'], ['兔', 'Mèo'],
  ['龙', 'Rồng'], ['蛇', 'Rắn'], ['马', 'Ngựa'], ['羊', 'Dê'],
  ['猴', 'Khỉ'], ['鸡', 'Gà'], ['狗', 'Chó'], ['猪', 'Lợn'],
]);

/** 24 Tiết Khí (节气) */
const TIET_KHI: Map<string, string> = new Map([
  ['小寒', 'Tiểu Hàn'], ['大寒', 'Đại Hàn'],
  ['立春', 'Lập Xuân'], ['雨水', 'Vũ Thủy'],
  ['惊蛰', 'Kinh Trập'], ['春分', 'Xuân Phân'],
  ['清明', 'Thanh Minh'], ['谷雨', 'Cốc Vũ'],
  ['立夏', 'Lập Hạ'], ['小满', 'Tiểu Mãn'],
  ['芒种', 'Mang Chủng'], ['夏至', 'Hạ Chí'],
  ['小暑', 'Tiểu Thử'], ['大暑', 'Đại Thử'],
  ['立秋', 'Lập Thu'], ['处暑', 'Xử Thử'],
  ['白露', 'Bạch Lộ'], ['秋分', 'Thu Phân'],
  ['寒露', 'Hàn Lộ'], ['霜降', 'Sương Giáng'],
  ['立冬', 'Lập Đông'], ['小雪', 'Tiểu Tuyết'],
  ['大雪', 'Đại Tuyết'], ['冬至', 'Đông Chí'],
]);

/** 12 Trực (建除十二值) */
const TRUC: Map<string, string> = new Map([
  ['建', 'Kiến'], ['除', 'Trừ'], ['满', 'Mãn'], ['平', 'Bình'],
  ['定', 'Định'], ['执', 'Chấp'], ['破', 'Phá'], ['危', 'Nguy'],
  ['成', 'Thành'], ['收', 'Thu'], ['开', 'Khai'], ['闭', 'Bế'],
]);

/** 28 Sao — Nhị Thập Bát Tú (二十八宿) */
const NHI_THAP_BAT_TU: Map<string, string> = new Map([
  ['角', 'Giác'], ['亢', 'Cang'], ['氐', 'Đê'], ['房', 'Phòng'],
  ['心', 'Tâm'], ['尾', 'Vĩ'], ['箕', 'Cơ'],
  ['斗', 'Đẩu'], ['牛', 'Ngưu'], ['女', 'Nữ'], ['虚', 'Hư'],
  ['危', 'Nguy'], ['室', 'Thất'], ['壁', 'Bích'],
  ['奎', 'Khuê'], ['娄', 'Lâu'], ['胃', 'Vị'], ['昴', 'Mão'],
  ['毕', 'Tất'], ['觜', 'Chủy'], ['参', 'Sâm'],
  ['井', 'Tỉnh'], ['鬼', 'Quỷ'], ['柳', 'Liễu'], ['星', 'Tinh'],
  ['张', 'Trương'], ['翼', 'Dực'], ['轸', 'Chẩn'],
]);

/**
 * Nghi/Kỵ — toàn bộ việc mà lunar-typescript có thể trả về
 * (đã quét đối chiếu 60 năm dữ liệu 1990–2049).
 */
export type YiJiCategory = 'honNhan' | 'tamLinh' | 'tangSu' | 'xayDung' | 'kinhDoanh' | 'xuatHanh' | 'yTe' | 'khac';

export interface YiJiEntry {
  vi: string;
  category: YiJiCategory;
}

const NGHI_KY: Map<string, string> = new Map([
  // Hôn nhân - gia đạo
  ['嫁娶', 'Cưới hỏi'], ['纳采', 'Nạp thái (dạm ngõ)'], ['问名', 'Vấn danh (hỏi tên)'],
  ['订盟', 'Đính hôn'], ['纳婿', 'Kén rể'], ['归宁', 'Về thăm nhà'],
  ['冠笄', 'Lễ trưởng thành'], ['合帐', 'May màn trướng'], ['安床', 'Kê giường'],
  ['求嗣', 'Cầu tự'], ['会亲友', 'Gặp gỡ bạn bè'], ['进人口', 'Nhận người vào nhà'],
  ['分居', 'Ra ở riêng'],
  // Tâm linh - tế lễ
  ['祭祀', 'Tế lễ'], ['祈福', 'Cầu phúc'], ['斋醮', 'Lập đàn cúng'],
  ['开光', 'Khai quang'], ['安香', 'An hương'], ['出火', 'Dời bàn thờ'],
  ['谢土', 'Tạ thổ'], ['酬神', 'Tạ thần'], ['普渡', 'Cúng phổ độ'],
  ['解除', 'Giải trừ'], ['沐浴', 'Tắm gội'],
  // Tang sự
  ['安葬', 'An táng'], ['启钻', 'Cải táng'], ['修坟', 'Sửa mộ'],
  ['立碑', 'Dựng bia'], ['移柩', 'Di quan'], ['入殓', 'Nhập liệm'],
  ['行丧', 'Đưa tang'], ['除服', 'Mãn tang'], ['成服', 'Mặc tang phục'],
  ['开生坟', 'Xây sinh phần'], ['合寿木', 'Đóng thọ mộc'], ['破土', 'Phá thổ'],
  // Xây dựng - nhà cửa
  ['动土', 'Động thổ'], ['修造', 'Tu tạo'], ['起基', 'Đổ móng'],
  ['定磉', 'Đặt đá kê cột'], ['竖柱', 'Dựng cột'], ['上梁', 'Gác xà'],
  ['作梁', 'Làm xà'], ['开柱眼', 'Đục lỗ cột'], ['合脊', 'Lợp nóc'],
  ['盖屋', 'Lợp nhà'], ['架马', 'Dựng giàn'], ['安门', 'Lắp cửa'],
  ['修门', 'Sửa cửa'], ['补垣', 'Sửa tường'], ['修饰垣墙', 'Trang trí tường'],
  ['破屋', 'Phá nhà cũ'], ['坏垣', 'Phá tường'], ['拆卸', 'Tháo dỡ'],
  ['入宅', 'Nhập trạch'], ['移徙', 'Chuyển nhà'], ['归岫', 'Về nơi ở cũ'],
  ['作灶', 'Làm bếp'], ['开厕', 'Làm nhà vệ sinh'], ['掘井', 'Đào giếng'],
  ['开池', 'Đào ao'], ['开渠', 'Đào mương'], ['放水', 'Xả nước'],
  ['筑堤', 'Đắp đê'], ['塞穴', 'Lấp hang hốc'], ['平治道涂', 'Sửa đường'],
  ['造桥', 'Xây cầu'], ['造庙', 'Xây miếu'], ['造仓', 'Xây kho'],
  ['造畜稠', 'Làm chuồng trại'], ['造船', 'Đóng thuyền'], ['造车器', 'Đóng xe cộ'],
  ['安碓磑', 'Đặt cối xay'], ['安机械', 'Lắp máy móc'], ['挂匾', 'Treo biển hiệu'],
  ['伐木', 'Chặt cây'], ['断蚁', 'Diệt mối'],
  // Kinh doanh - công việc
  ['开市', 'Khai trương'], ['交易', 'Giao dịch'], ['立券', 'Ký hợp đồng'],
  ['纳财', 'Thu tiền'], ['开仓', 'Mở kho'], ['出货财', 'Xuất hàng'],
  ['置产', 'Mua tài sản'], ['雇佣', 'Thuê người'], ['赴任', 'Nhậm chức'],
  ['入学', 'Nhập học'], ['习艺', 'Học nghề'], ['词讼', 'Kiện tụng'],
  ['出行', 'Xuất hành'], ['乘船', 'Đi thuyền'],
  // Sinh hoạt
  ['裁衣', 'Cắt may'], ['经络', 'Dệt vải'], ['扫舍', 'Quét dọn nhà'],
  ['理发', 'Cắt tóc'], ['整手足甲', 'Cắt móng'], ['求医', 'Đi khám bệnh'],
  ['治病', 'Chữa bệnh'], ['针灸', 'Châm cứu'], ['探病', 'Thăm người ốm'],
  ['栽种', 'Trồng trọt'], ['牧养', 'Chăn nuôi'], ['纳畜', 'Mua gia súc'],
  ['教牛马', 'Huấn luyện gia súc'], ['割蜜', 'Lấy mật ong'], ['取渔', 'Đánh cá'],
  ['结网', 'Đan lưới'], ['捕捉', 'Bắt bẫy'], ['畋猎', 'Săn bắn'],
  ['塑绘', 'Đắp tượng, vẽ tranh'], ['雕刻', 'Điêu khắc'],
  // Tổng quát
  ['馀事勿取', 'Việc khác không nên làm'], ['余事勿取', 'Việc khác không nên làm'],
  ['诸事不宜', 'Mọi việc đều không nên'], ['无', 'Không có'],
]);

/** Tên tháng Âm lịch tiếng Việt (1-12) */
const LUNAR_MONTH_VIET = [
  'Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu',
  'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một', 'Chạp',
];

/** Có chứa chữ Hán không */
const HAN_REGEX = /[一-鿿]/;

/**
 * Hoàng Đạo lục thần — 6 Hoàng Đạo thần theo Địa Chi của ngày.
 * Chu kỳ 12 thần: Thanh Long, Minh Đường, Thiên Hình, Chu Tước, Kim Quỹ, Thiên Đức,
 *                  Bạch Hổ, Ngọc Đường, Thiên Lao, Huyền Vũ, Tư Mệnh, Câu Trần.
 * Trong đó 6 Hoàng Đạo (cát): Thanh Long, Minh Đường, Kim Quỹ, Thiên Đức, Ngọc Đường, Tư Mệnh.
 * Khởi từ Tý: Thanh Long. Mỗi chi tiến 1 bước.
 */
const THAP_NHI_THAN = [
  'Thanh Long', 'Minh Đường', 'Thiên Hình', 'Chu Tước', 'Kim Quỹ', 'Thiên Đức',
  'Bạch Hổ', 'Ngọc Đường', 'Thiên Lao', 'Huyền Vũ', 'Tư Mệnh', 'Câu Trần',
];
const HOANG_DAO_THAN = new Set(['Thanh Long', 'Minh Đường', 'Kim Quỹ', 'Thiên Đức', 'Ngọc Đường', 'Tư Mệnh']);
const DIA_CHI_ORDER = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

/** Xác định tên 12 Thần cho ngày dựa trên Địa Chi của tháng */
const HOANG_DAO_MAP: Map<string, string[]> = new Map(
  DIA_CHI_ORDER.map((chi, idx) => {
    const gods: string[] = [];
    for (let i = 0; i < 12; i++) {
      const godIdx = (idx + i) % 12;
      if (HOANG_DAO_THAN.has(THAP_NHI_THAN[godIdx])) {
        gods.push(THAP_NHI_THAN[godIdx]);
      }
    }
    return [chi, gods];
  }),
);

/** All dictionaries merged for universal translation */
const ALL_HAN_VIET: Map<string, string> = new Map([
  ...THIEN_CAN,
  ...DIA_CHI,
  ...CON_GIAP,
  ...TIET_KHI,
  ...TRUC,
  ...NHI_THAP_BAT_TU,
  ...NGHI_KY,
]);

// ---------------------------------------------------------------------------
// Vietnamese day-of-week names
// ---------------------------------------------------------------------------

const WEEKDAY_VIET = [
  'Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư',
  'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy',
];

// ---------------------------------------------------------------------------
// Helper: Universal Hán → Việt translator
// ---------------------------------------------------------------------------

/**
 * Dịch chuỗi Hán tự sang tiếng Việt.
 * Thử khớp toàn bộ chuỗi trước, rồi khớp từng ký tự.
 */
export function translateHanToViet(han: string): string {
  if (!han) return '';

  // Try exact match on full string first
  const exact = ALL_HAN_VIET.get(han);
  if (exact) return exact;

  // Try translating character by character (for GanZhi compounds etc.)
  let result = '';
  let i = 0;
  while (i < han.length) {
    // Try 2-char match first (most GanZhi are 2 chars)
    if (i + 1 < han.length) {
      const twoChar = han.substring(i, i + 2);
      const twoMatch = ALL_HAN_VIET.get(twoChar);
      if (twoMatch) {
        result += (result ? ' ' : '') + twoMatch;
        i += 2;
        continue;
      }
    }
    // Single char match
    const oneChar = han[i];
    const oneMatch = ALL_HAN_VIET.get(oneChar);
    if (oneMatch) {
      result += (result ? ' ' : '') + oneMatch;
    } else {
      // Keep original if no mapping found (could be Vietnamese already)
      result += oneChar;
    }
    i++;
  }
  return result || han;
}

/**
 * Translate a GanZhi (Can Chi) string.
 * GanZhi is always 2 characters: 1 Thiên Can + 1 Địa Chi.
 */
function translateGanZhi(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return translateHanToViet(ganZhi);
  const gan = THIEN_CAN.get(ganZhi[0]) ?? ganZhi[0];
  const zhi = DIA_CHI.get(ganZhi[1]) ?? ganZhi[1];
  return `${gan} ${zhi}`;
}

// ---------------------------------------------------------------------------
// Helper: Vietnamese day of week
// ---------------------------------------------------------------------------

/** Định dạng hiển thị dd/mm/yyyy từ Date hoặc chuỗi 'YYYY-M-D' / 'dd/mm/yyyy' */
export function formatDMY(input: Date | string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (input instanceof Date) {
    return `${pad(input.getDate())}/${pad(input.getMonth() + 1)}/${input.getFullYear()}`;
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  if (iso) return `${pad(+iso[3])}/${pad(+iso[2])}/${iso[1]}`;
  return input;
}

/** Chuyển 'dd/mm/yyyy' → 'YYYY-M-D' (định dạng iztro). Chuỗi ISO giữ nguyên. */
export function dmyToIso(input: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input.trim());
  return m ? `${m[3]}-${+m[2]}-${+m[1]}` : input;
}

/** Trả về tên thứ tiếng Việt cho Date */
export function getDayOfWeekViet(date: Date): string {
  return WEEKDAY_VIET[date.getDay()] ?? '';
}

// ---------------------------------------------------------------------------
// Helper: Determine Hoàng Đạo / Hắc Đạo
// ---------------------------------------------------------------------------

/**
 * Xác định ngày Hoàng Đạo dựa trên Nhị Thập Bát Tú luck.
 * lunar-typescript's `getXiuLuck()` returns '吉' (cát) or '凶' (hung).
 * We also use getDayLu() info as backup.
 */
function determineHuangDao(lunar: Lunar): boolean {
  try {
    // Thần trực nhật của ngày (Thanh Long, Minh Đường...) thuộc Hoàng Đạo hay Hắc Đạo
    return lunar.getDayTianShenType() === '黄道';
  } catch {
    return false;
  }
}

/** Tên ngày Âm lịch tiếng Việt: Mùng 1..10, 11..30 */
function lunarDayNameViet(day: number): string {
  return day <= 10 ? `Mùng ${day}` : `${day}`;
}

/** Tên tháng Âm lịch tiếng Việt, có ghi chú tháng nhuận */
function lunarMonthNameViet(month: number): string {
  const name = LUNAR_MONTH_VIET[Math.abs(month) - 1] ?? `${Math.abs(month)}`;
  return month < 0 ? `Tháng ${name} (nhuận)` : `Tháng ${name}`;
}

/** Dịch danh sách Nghi/Kỵ, loại bỏ mục chưa có bản dịch để không lọt chữ Hán ra UI */
function translateYiJi(items: string[]): string[] {
  return items
    .map((item) => NGHI_KY.get(item) ?? translateHanToViet(item))
    .filter((item) => {
      if (HAN_REGEX.test(item)) {
        console.warn(`[calendar_engine] Thiếu bản dịch Nghi/Kỵ: ${item}`);
        return false;
      }
      return true;
    });
}

/**
 * Translate xiuLuck from Chinese to Vietnamese.
 */
function translateXiuLuck(luck: string): string {
  if (luck === '吉') return 'Cát';
  if (luck === '凶') return 'Hung';
  return translateHanToViet(luck);
}

// ---------------------------------------------------------------------------
// Helper: Extract Địa Chi from GanZhi
// ---------------------------------------------------------------------------

function extractDiaChi(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return '';
  const zhi = ganZhi[ganZhi.length - 1];
  return DIA_CHI.get(zhi) ?? translateHanToViet(zhi);
}

// ---------------------------------------------------------------------------
// Main function: getLunarDateInfo
// ---------------------------------------------------------------------------

/**
 * Lấy thông tin Âm lịch đầy đủ cho một ngày dương lịch.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 * @param day - Ngày dương lịch
 * @param hourIndex - Chỉ số giờ (0-12), mặc định = giờ hiện tại
 */
/** Giờ hiện tại → chỉ số giờ iztro (0 = Tý sớm, 12 = Tý muộn 23h) */
export const currentHourIndex = (h = new Date().getHours()) => (h === 23 ? 12 : Math.floor((h + 1) / 2));

export function getLunarDateInfo(
  year: number,
  month: number,
  day: number,
  hourIndex?: number,
): LunarDateInfo {
  try {
    // Determine hour index from current time if not provided (12 = Tý muộn 23h)
    const resolvedHourIndex = hourIndex ?? currentHourIndex();
    const solar = Solar.fromYmdHms(year, month, day, Math.min(resolvedHourIndex * 2, 23), 0, 0);
    const lunar = solar.getLunar();

    // Year Can Chi
    let yearCanChi: string;
    try {
      yearCanChi = translateGanZhi(lunar.getYearInGanZhi());
    } catch {
      yearCanChi = '';
    }

    // Month Can Chi
    let monthCanChi: string;
    try {
      monthCanChi = translateGanZhi(lunar.getMonthInGanZhi());
    } catch {
      monthCanChi = '';
    }

    // Day Can Chi
    let dayCanChi: string;
    try {
      dayCanChi = translateGanZhi(lunar.getDayInGanZhi());
    } catch {
      dayCanChi = '';
    }

    // Time Can Chi
    let timeCanChi: string;
    try {
      timeCanChi = translateGanZhi(lunar.getTimeInGanZhi());
    } catch {
      try {
        // Fallback: get just the Zhi for the time
        const timeZhi = lunar.getTimeZhi();
        timeCanChi = DIA_CHI.get(timeZhi) ?? translateHanToViet(timeZhi);
      } catch {
        timeCanChi = '';
      }
    }

    // Zodiac (con giáp)
    let zodiac: string;
    try {
      const zodiacCn = lunar.getYearShengXiao();
      zodiac = CON_GIAP.get(zodiacCn) ?? translateHanToViet(zodiacCn);
    } catch {
      zodiac = '';
    }

    // Tiết khí
    let jieQi: string | null = null;
    try {
      const jqCn = lunar.getJieQi();
      if (jqCn) {
        jieQi = TIET_KHI.get(jqCn) ?? translateHanToViet(jqCn);
      }
    } catch {
      // No jieqi on this day
    }

    // Next Tiết khí
    let nextJieQi: { name: string; date: string } | null = null;
    try {
      const nextJq = lunar.getNextJieQi();
      if (nextJq) {
        const nextName = TIET_KHI.get(nextJq.getName()) ?? translateHanToViet(nextJq.getName());
        const nextSolar = nextJq.getSolar();
        nextJieQi = {
          name: nextName,
          date: `${nextSolar.getYear()}-${nextSolar.getMonth()}-${nextSolar.getDay()}`,
        };
      }
    } catch {
      // Some versions may not have getNextJieQi
    }

    // 12 Trực
    let zhi: string;
    try {
      const zhiCn = lunar.getZhiXing();
      zhi = TRUC.get(zhiCn) ?? translateHanToViet(zhiCn);
    } catch {
      try {
        // Fallback method name
        const zhiCn = (lunar as any).getZhi?.() ?? '';
        zhi = TRUC.get(zhiCn) ?? translateHanToViet(zhiCn);
      } catch {
        zhi = '';
      }
    }

    // 28 Sao
    let xiu: string;
    let xiuLuck: string;
    try {
      const xiuCn = lunar.getXiu();
      xiu = NHI_THAP_BAT_TU.get(xiuCn) ?? translateHanToViet(xiuCn);
      xiuLuck = translateXiuLuck(lunar.getXiuLuck());
    } catch {
      xiu = '';
      xiuLuck = '';
    }

    // Hoàng Đạo
    const isHuangDao = determineHuangDao(lunar);

    // Nghi (宜) list
    let yiList: string[] = [];
    try {
      yiList = translateYiJi(lunar.getDayYi());
    } catch {
      // No yi data
    }

    // Kỵ (忌) list
    let jiList: string[] = [];
    try {
      jiList = translateYiJi(lunar.getDayJi());
    } catch {
      // No ji data
    }

    // Day of week
    const jsDate = new Date(year, month - 1, day);
    const dayOfWeek = getDayOfWeekViet(jsDate);

    // Lunar month/day names (tiếng Việt)
    const lunarMonthName = lunarMonthNameViet(lunar.getMonth());
    const lunarDayName = lunarDayNameViet(lunar.getDay());

    return {
      // Dương lịch
      solarYear: year,
      solarMonth: month,
      solarDay: day,
      dayOfWeek,

      // Âm lịch
      lunarYear: lunar.getYear(),
      lunarMonth: Math.abs(lunar.getMonth()),
      lunarDay: lunar.getDay(),
      lunarMonthName,
      lunarDayName,
      isLeapMonth: lunar.getMonth() < 0, // lunar-typescript returns negative month for leap months

      // Can Chi
      yearCanChi,
      monthCanChi,
      dayCanChi,
      timeCanChi,

      // Con giáp
      zodiac,

      // Tiết khí
      jieQi,
      nextJieQi,

      // 12 Trực
      zhi,

      // 28 Sao
      xiu,
      xiuLuck,

      // Hoàng Đạo
      isHuangDao,

      // Nghi / Kỵ
      yiList,
      jiList,
    };
  } catch (error) {
    console.error(`[calendar_engine] Lỗi khi lấy thông tin ngày ${year}-${month}-${day}:`, error);
    // Return a minimal fallback
    const jsDate = new Date(year, month - 1, day);
    return {
      solarYear: year,
      solarMonth: month,
      solarDay: day,
      dayOfWeek: getDayOfWeekViet(jsDate),
      lunarYear: 0,
      lunarMonth: 0,
      lunarDay: 0,
      lunarMonthName: '',
      lunarDayName: '',
      isLeapMonth: false,
      yearCanChi: '',
      monthCanChi: '',
      dayCanChi: '',
      timeCanChi: '',
      zodiac: '',
      jieQi: null,
      nextJieQi: null,
      zhi: '',
      xiu: '',
      xiuLuck: '',
      isHuangDao: false,
      yiList: [],
      jiList: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Helper: getMonthDays
// ---------------------------------------------------------------------------

/**
 * Lấy thông tin Âm lịch cho tất cả ngày trong tháng dương lịch.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 */
export function getMonthDays(year: number, month: number): LunarDateInfo[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const result: LunarDateInfo[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    result.push(getLunarDateInfo(year, month, day));
  }

  return result;
}

// ---------------------------------------------------------------------------
// Ngày lễ Việt Nam (Dương lịch & Âm lịch)
// ---------------------------------------------------------------------------

/** Danh mục ngày lễ Dương lịch Việt Nam (MM-DD -> Tên ngày lễ) */
const SOLAR_HOLIDAYS_VN: Record<string, string> = {
  '01-01': 'Tết Dương Lịch',
  '02-14': 'Lễ Tình Nhân (Valentine)',
  '02-27': 'Ngày Thầy thuốc Việt Nam',
  '03-08': 'Ngày Quốc tế Phụ nữ',
  '04-30': 'Ngày Giải phóng miền Nam',
  '05-01': 'Ngày Quốc tế Lao động',
  '06-01': 'Ngày Quốc tế Thiếu nhi',
  '06-28': 'Ngày Gia đình Việt Nam',
  '09-02': 'Ngày Quốc khánh Việt Nam',
  '10-20': 'Ngày Phụ nữ Việt Nam',
  '10-21': 'Ngày Phụ nữ Việt Nam (tiếp nối)',
  '11-20': 'Ngày Nhà giáo Việt Nam',
  '12-22': 'Ngày Quân đội Nhân dân Việt Nam',
  '12-24': 'Lễ Giáng Sinh (Đêm Noel)',
  '12-25': 'Lễ Giáng Sinh',
};

/** Danh mục ngày lễ Âm lịch Việt Nam (MM-DD -> Tên ngày lễ, không tính tháng nhuận) */
const LUNAR_HOLIDAYS_VN: Record<string, string> = {
  '01-01': 'Mùng 1 Tết Nguyên Đán',
  '01-02': 'Mùng 2 Tết Nguyên Đán',
  '01-03': 'Mùng 3 Tết Nguyên Đán',
  '01-15': 'Tết Nguyên Tiêu (Rằm tháng Giêng)',
  '03-03': 'Tết Hàn Thực',
  '03-10': 'Giỗ Tổ Hùng Vương',
  '04-15': 'Lễ Phật Đản',
  '05-05': 'Tết Đoan Ngọ',
  '07-07': 'Lễ Thất Tịch',
  '07-15': 'Lễ Vu Lan (Rằm tháng Bảy)',
  '08-15': 'Tết Trung Thu (Rằm tháng Tám)',
  '09-09': 'Tết Trùng Cửu',
  '12-23': 'Tiễn Ông Công Ông Táo',
  '12-30': 'Đêm Giao Thừa',
};

export interface UpcomingHoliday {
  /** Chuỗi ngày dương lịch YYYY-MM-DD */
  date: string;
  /** Tên ngày lễ */
  name: string;
  /** Số ngày còn lại tính từ ngày gốc (0 = hôm nay, 1 = ngày mai...) */
  daysLeft: number;
  /** Chuỗi ngày âm lịch hiển thị phụ trợ (vd: "15/8 ÂL") */
  lunarLabel: string;
}

const pad2Num = (n: number): string => String(n).padStart(2, '0');

/**
 * Tra cứu tên Ngày lễ Việt Nam (cả Dương lịch và Âm lịch) cho một ngày.
 * Trả về `null` nếu là ngày thường.
 */
export function getVietnameseHoliday(
  info: Pick<
    LunarDateInfo,
    'solarYear' | 'solarMonth' | 'solarDay' | 'lunarMonth' | 'lunarDay' | 'isLeapMonth'
  >
): string | null {
  const names: string[] = [];

  // 1. Kiểm tra lễ Âm lịch (bỏ qua tháng nhuận)
  if (!info.isLeapMonth && info.lunarMonth > 0 && info.lunarDay > 0) {
    const lunarKey = `${pad2Num(info.lunarMonth)}-${pad2Num(info.lunarDay)}`;
    if (LUNAR_HOLIDAYS_VN[lunarKey]) {
      names.push(LUNAR_HOLIDAYS_VN[lunarKey]);
    } else if (info.lunarMonth === 12 && info.lunarDay === 29) {
      // Kiểm tra tháng Chạp thiếu (29 ngày): nếu ngày mai là Mùng 1 tháng Giêng thì 29 Chạp là Giao Thừa
      try {
        const nextDate = new Date(info.solarYear, info.solarMonth - 1, info.solarDay + 1);
        const nextSolar = Solar.fromYmd(
          nextDate.getFullYear(),
          nextDate.getMonth() + 1,
          nextDate.getDate()
        );
        const nextLunar = nextSolar.getLunar();
        if (nextLunar.getMonth() === 1 && nextLunar.getDay() === 1) {
          names.push('Đêm Giao Thừa');
        }
      } catch {
        // Bỏ qua nếu ngoài phạm vi
      }
    }
  }

  // 2. Kiểm tra lễ Dương lịch
  const solarKey = `${pad2Num(info.solarMonth)}-${pad2Num(info.solarDay)}`;
  if (SOLAR_HOLIDAYS_VN[solarKey]) {
    names.push(SOLAR_HOLIDAYS_VN[solarKey]);
  }

  return names.length > 0 ? names.join(' • ') : null;
}

/**
 * Quét danh sách các ngày lễ Việt Nam sắp diễn ra trong khoảng `[0, daysAhead]` ngày tới
 * tính từ `fromDate` (mặc định: hôm nay).
 */
export function getUpcomingHolidays(fromDate: Date = new Date(), daysAhead = 7): UpcomingHoliday[] {
  const result: UpcomingHoliday[] = [];
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());

  for (let offset = 0; offset <= daysAhead; offset++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const info = getLunarDateInfo(y, m, day);
    const holidayName = getVietnameseHoliday(info);
    if (holidayName) {
      result.push({
        date: `${y}-${pad2Num(m)}-${pad2Num(day)}`,
        name: holidayName,
        daysLeft: offset,
        lunarLabel: `${info.lunarDay}/${info.lunarMonth} ÂL`,
      });
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Exported dictionaries (for use by other engines)
// ---------------------------------------------------------------------------

export {
  THIEN_CAN,
  DIA_CHI,
  CON_GIAP,
  TIET_KHI,
  TRUC,
  NHI_THAP_BAT_TU,
  NGHI_KY,
  HOANG_DAO_MAP,
};
