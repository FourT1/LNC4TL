// ============================================================================
// trach_nhat_engine.ts — TRẠCH NHẬT (擇日): Tìm ngày đẹp theo việc cần làm
//
// Chấm điểm một ngày dựa trên:
//   1. Việc mục tiêu nằm trong Nghi (宜) / Kỵ (忌) — có trọng số theo tầm
//      quan trọng của từng việc.
//   2. Hoàng Đạo / Hắc Đạo.
//   3. 12 Trực.
//   4. 28 Sao (Nhị Thập Bát Tú).
//   5. Các bộ lọc người dùng: Rằm, cuối tuần, bắt buộc Hoàng Đạo.
//   6. Tuổi chủ tài khoản ('self' | 'none') và đối phương tạm thời cho mục Hôn nhân:
//      loại ngày Lục Xung với tuổi, ưu tiên ngày Lục Hợp / Tam Hợp; nếu đối phương
//      có giờ sinh Âm lịch (0..12) thì xét thêm sao Lưu Nhật tại cung Mệnh & Phu Thê.
//
// Đây là hệ chấm điểm tham khảo theo các tiêu chí phổ thông, KHÔNG thay thế
// việc xem ngày của thầy hoặc phong tục địa phương.
// ============================================================================
import { Solar } from 'lunar-typescript';
import { isValidBirthTimeIndex, validateSolarBirthDate } from './auth';
import { getLunarDateInfo } from './calendar_engine';
import { pad2 } from './shared/date_format';
import { findPalaceByName, getDailyHoroscope, getNatalChart } from './tuvi_engine';
import type { LunarDateInfo, NatalChart, PersonProfile } from './types';
import rulesData from '../data/rules_dictionary.json';

/** Bộ lọc tuổi cá nhân: theo tuổi chủ tài khoản hoặc không lọc tuổi. */
export type TuoiLoc = 'self' | 'none';

/** Can Chi năm sinh (tuổi âm) tính từ ngày sinh Dương lịch. */
export interface TuoiInfo {
  label: string;
  canChi: string;
  chi: string;
}

/** Thông tin tuổi & giờ sinh đối phương nhập tạm thời cho danh mục Hôn nhân (không lưu DB). */
export interface PartnerTempInput {
  solarBirthDate: string;
  gender: '男' | '女';
  birthTimeIndex: number;
}

/**
 * Nhóm việc của Trạch Nhật.
 * Tách khỏi YiJiCategory của calendar_engine vì bộ lọc có nhu cầu riêng:
 * bỏ Tang sự / Y tế, thêm Mua vàng / Cắt tóc.
 */
export type ViecCategory =
  | 'honNhan'
  | 'tamLinh'
  | 'xayDung'
  | 'kinhDoanh'
  | 'xuatHanh'
  | 'muaVang'
  | 'catToc'
  | 'khac';

export type DoManh = 'ratTot' | 'tot' | 'kha' | 'binhThuong' | 'canTranh';

export interface ViecTrongDiem {
  han: string;
  vi: string;
  loai: 'nghi' | 'ky';
}

export interface LyDoDiem {
  huong: 'cong' | 'tru';
  text: string;
  diem: number;
}

export interface NgayTotResult {
  solarYear: number;
  solarMonth: number;
  solarDay: number;
  dateKey: string;
  dayOfWeek: string;
  dowIndex: number;
  info: LunarDateInfo;
  diem: number;
  doManh: DoManh;
  nhan: string;
  lyDo: LyDoDiem[];
  viecNen: ViecTrongDiem[];
  viecTranh: ViecTrongDiem[];
  tietKhi: string;
  truc: string;
  nhiThapBatTu: string;
  nhiThapBatTuMo: string;
  hoangDao: boolean;
  /** Bộ lọc tuổi đang áp dụng khi chấm điểm. */
  tuoiLoc: TuoiLoc;
  /** Quan hệ giữa ngày và từng tuổi đang lọc (rỗng nếu không lọc). */
  quanHeTuoi: QuanHeTuoiItem[];
  /** true nếu ngày Lục Xung với tuổi đang lọc → bị loại khỏi kết quả. */
  biXungTuoi: boolean;
}

export interface TieuChiLoc {
  categories: ViecCategory[];
  doManhToiThieu: DoManh;
  chiHoangDao: boolean;
  chiCuoiTuan: boolean;
  chiNgayRam: boolean;
  /** Tuổi cần xét xung/hợp: 'self' | 'none'. */
  tuoiLoc?: TuoiLoc;
  /** Hồ sơ cá nhân chủ tài khoản (dùng khi tuoiLoc === 'self'). */
  userProfile?: PersonProfile | null;
  /** Thông tin đối phương tạm thời (chỉ áp dụng khi có danh mục 'honNhan'). */
  partnerTemp?: PartnerTempInput | null;
  tuNgay: Date;
  denNgay: Date;
}

export const DO_MANH_ORDER: Record<DoManh, number> = {
  ratTot: 5,
  tot: 4,
  kha: 3,
  binhThuong: 2,
  canTranh: 1,
};

export const DO_MANH_LABEL: Record<DoManh, string> = {
  ratTot: 'Rất tốt',
  tot: 'Tốt',
  kha: 'Khá tốt',
  binhThuong: 'Bình thường',
  canTranh: 'Cần tránh',
};

export const DO_MANH_COLOR: Record<DoManh, string> = {
  ratTot: 'text-emerald-300',
  tot: 'text-lime-300',
  kha: 'text-amber-300',
  binhThuong: 'text-slate-300',
  canTranh: 'text-rose-300',
};

export const CATEGORY_LABEL: Record<ViecCategory, string> = {
  honNhan: 'Hôn nhân & Gia đạo',
  tamLinh: 'Tâm linh & Tế lễ',
  xayDung: 'Xây dựng & Nhà cửa',
  kinhDoanh: 'Kinh doanh & Công việc',
  xuatHanh: 'Xuất hành',
  muaVang: 'Mua vàng',
  catToc: 'Cắt tóc',
  khac: 'Sinh hoạt khác',
};

/** Tiêu đề gợi ý khi thêm sự kiện từ một ngày đã chọn. */
export const CATEGORY_EVENT_TITLE: Record<ViecCategory, string> = {
  honNhan: 'Cưới hỏi',
  tamLinh: 'Tế lễ',
  xayDung: 'Động thổ',
  kinhDoanh: 'Khai trương',
  xuatHanh: 'Xuất hành',
  muaVang: 'Mua vàng',
  catToc: 'Cắt tóc',
  khac: 'Sinh hoạt',
};

// ---------------------------------------------------------------------------
// Bảng Hán → Việt cho các việc Nghi/Kỵ
// ---------------------------------------------------------------------------
export const APP_HAN_TO_VI: Record<string, string> = {
  '嫁娶': 'Cưới hỏi', '纳采': 'Nạp thái (dạm ngõ)', '问名': 'Vấn danh (hỏi tên)',
  '订盟': 'Đính hôn', '纳婿': 'Kén rể', '归宁': 'Về thăm nhà', '冠笄': 'Lễ trưởng thành',
  '合帐': 'May màn trướng', '安床': 'Kê giường', '求嗣': 'Cầu tự', '会亲友': 'Gặp gỡ bạn bè',
  '进人口': 'Nhận người vào nhà', '分居': 'Ra ở riêng',
  '祭祀': 'Tế lễ', '祈福': 'Cầu phúc', '斋醮': 'Lập đàn cúng', '开光': 'Khai quang',
  '安香': 'An hương', '出火': 'Dời bàn thờ', '谢土': 'Tạ thổ', '酬神': 'Tạ thần',
  '普渡': 'Cúng phổ độ', '解除': 'Giải trừ', '沐浴': 'Tắm gội',
  '安葬': 'An táng', '启钻': 'Cải táng', '修坟': 'Sửa mộ', '立碑': 'Dựng bia',
  '移柩': 'Di quan', '入殓': 'Nhập liệm', '行丧': 'Đưa tang', '除服': 'Mãn tang',
  '成服': 'Mặc tang phục', '开生坟': 'Xây sinh phần', '合寿木': 'Đóng thọ mộc',
  '破土': 'Phá thổ', '动土': 'Động thổ', '修造': 'Tu tạo', '起基': 'Đổ móng',
  '定磉': 'Đặt đá kê cột', '竖柱': 'Dựng cột', '上梁': 'Gác xà', '作梁': 'Làm xà',
  '开柱眼': 'Đục lỗ cột', '合脊': 'Lợp nóc', '盖屋': 'Lợp nhà', '架马': 'Dựng giàn',
  '安门': 'Lắp cửa', '修门': 'Sửa cửa', '补垣': 'Sửa tường', '修饰垣墙': 'Trang trí tường',
  '破屋': 'Phá nhà cũ', '坏垣': 'Phá tường', '拆卸': 'Tháo dỡ', '入宅': 'Nhập trạch',
  '移徙': 'Chuyển nhà', '归岫': 'Về nơi ở cũ', '作灶': 'Làm bếp', '开厕': 'Làm nhà vệ sinh',
  '掘井': 'Đào giếng', '开池': 'Đào ao', '开渠': 'Đào mương', '放水': 'Xả nước',
  '筑堤': 'Đắp đê', '塞穴': 'Lấp hang hốc', '平治道涂': 'Sửa đường', '造桥': 'Xây cầu',
  '造庙': 'Xây miếu', '造仓': 'Xây kho', '造畜稠': 'Làm chuồng trại', '造船': 'Đóng thuyền',
  '造车器': 'Đóng xe cộ', '安碓磑': 'Đặt cối xay', '安机械': 'Lắp máy móc', '挂匾': 'Treo biển hiệu',
  '伐木': 'Chặt cây', '断蚁': 'Diệt mối',
  '开市': 'Khai trương', '交易': 'Giao dịch', '立券': 'Ký hợp đồng', '纳财': 'Thu tiền',
  '开仓': 'Mở kho', '出货财': 'Xuất hàng', '置产': 'Mua tài sản', '雇佣': 'Thuê người',
  '赴任': 'Nhậm chức', '入学': 'Nhập học', '习艺': 'Học nghề', '词讼': 'Kiện tụng',
  '出行': 'Xuất hành', '乘船': 'Đi thuyền',
  '裁衣': 'Cắt may', '经络': 'Dệt vải', '扫舍': 'Quét dọn nhà', '理发': 'Cắt tóc',
  '整手足甲': 'Cắt móng', '求医': 'Đi khám bệnh', '治病': 'Chữa bệnh', '针灸': 'Châm cứu',
  '探病': 'Thăm người ốm', '栽种': 'Trồng trọt', '牧养': 'Chăn nuôi', '纳畜': 'Mua gia súc',
  '教牛马': 'Huấn luyện gia súc', '割蜜': 'Lấy mật ong', '取渔': 'Đánh cá', '结网': 'Đan lưới',
  '捕捉': 'Bắt bẫy', '畋猎': 'Săn bắn', '塑绘': 'Đắp tượng, vẽ tranh', '雕刻': 'Điêu khắc',
  '馀事勿取': 'Việc khác không nên làm', '余事勿取': 'Việc khác không nên làm',
  '诸事不宜': 'Mọi việc đều không nên', '无': 'Không có',
};

const CATEGORY_OF: Array<[ViecCategory, string, string, string[]]> = [
  ['honNhan', 'Hôn nhân & Gia đạo', '💍', ['嫁娶', '纳采', '问名', '订盟', '纳婿', '归宁', '冠笄', '合帐', '安床', '求嗣', '会亲友', '进人口', '分居']],
  ['tamLinh', 'Tâm linh & Tế lễ', '🕯️', ['祭祀', '祈福', '斋醮', '开光', '安香', '出火', '谢土', '酬神', '普渡', '解除', '沐浴']],
  ['xayDung', 'Xây dựng & Nhà cửa', '🏠', ['动土', '修造', '起基', '定磉', '竖柱', '上梁', '作梁', '开柱眼', '合脊', '盖屋', '架马', '安门', '修门', '补垣', '修饰垣墙', '破屋', '坏垣', '拆卸', '入宅', '移徙', '归岫', '作灶', '开厕', '掘井', '开池', '开渠', '放水', '筑堤', '塞穴', '平治道涂', '造桥', '造庙', '造仓', '造畜稠', '造船', '造车器', '安碓磑', '安机械', '挂匾', '伐木', '断蚁']],
  ['kinhDoanh', 'Kinh doanh & Công việc', '💼', ['开市', '交易', '立券', '纳财', '开仓', '出货财', '置产', '雇佣', '赴任', '入学', '习艺', '词讼']],
  ['xuatHanh', 'Xuất hành', '🧭', ['出行', '乘船']],
  ['muaVang', 'Mua vàng', '🪙', ['纳财', '置产', '交易', '立券', '开市']],
  ['catToc', 'Cắt tóc', '✂️', ['理发', '整手足甲']],
  ['khac', 'Sinh hoạt khác', '🌿', ['裁衣', '经络', '扫舍', '栽种', '牧养', '纳畜', '教牛马', '割蜜', '取渔', '结网', '捕捉', '畋猎', '塑绘', '雕刻']],
];

/**
 * Một việc Hán có thể thuộc nhiều nhóm cùng lúc
 * (vd. 纳财 vừa là Kinh doanh vừa là Mua vàng), nên map trả về mảng.
 */
export const HAN_TO_CATEGORY: Map<string, ViecCategory[]> = (() => {
  const m = new Map<string, ViecCategory[]>();
  for (const [cat, , , list] of CATEGORY_OF) {
    for (const h of list) {
      const arr = m.get(h);
      if (arr) {
        if (!arr.includes(cat)) arr.push(cat);
      } else {
        m.set(h, [cat]);
      }
    }
  }
  return m;
})();

/**
 * Trọng số việc trong từng nhóm.
 * 3 = việc trọng yếu (nếu nằm trong Kỵ thì giới hạn điểm tối đa của ngày),
 * 2 = việc chính, 1 = việc phụ.
 */
const ITEM_WEIGHT: Record<string, number> = {
  // Hôn nhân
  '嫁娶': 3, '纳采': 2, '问名': 2, '订盟': 2, '纳婿': 2,
  '冠笄': 2, '安床': 2, '求嗣': 2, '进人口': 2,
  // Tâm linh
  '祭祀': 3, '祈福': 2, '斋醮': 2, '开光': 2, '安香': 2,
  '出火': 2, '谢土': 2, '酬神': 2, '普渡': 2,
  // Xây dựng & nhà cửa
  '入宅': 3, '动土': 3, '修造': 2, '起基': 2, '竖柱': 2,
  '上梁': 2, '盖屋': 2, '安门': 2, '移徙': 2, '作灶': 2, '拆卸': 2,
  // Kinh doanh
  '开市': 3, '交易': 2, '立券': 2, '纳财': 2, '开仓': 2,
  '出货财': 2, '置产': 2, '赴任': 2,
  // Xuất hành
  '出行': 3, '乘船': 2,
  // Mua vàng (dùng chung trọng số với Kinh doanh ở trên)
  // Cắt tóc
  '理发': 2, '整手足甲': 1,
};

/** Việc trọng yếu: nằm trong Kỵ sẽ giới hạn điểm tối đa của ngày. */
const CRITICAL_WEIGHT = 3;
const CRITICAL_KY_PENALTY = 10;
const CRITICAL_KY_SCORE_CAP = 30;

/** Điểm cộng/trừ của từng tiêu chí. */
const SCORE = {
  base: 50,
  nghiPerWeight: 4,
  nghiMax: 30,
  kyPerWeight: 6,
  kyMax: 48,
  noMatch: -4,
  duSuVatThu: -5,
  hoangDao: 15,
  hacDao: -6,
  trucTot: 5,
  trucXau: -6,
  saoCat: 4,
  saoHung: -4,
  ramBonus: 4,
  ramPenalty: -10,
  weekendBonus: 4,
  weekendPenalty: -12,
  forceHoangDaoPenalty: -16,
  chuSuBatNghi: -25,
  tuoiLucHop: 6,
  tuoiTamHop: 4,
  tuoiLucHai: -9,
  tuoiLucXung: -18,
} as const;

export const CATEGORY_GROUPS = CATEGORY_OF.map(([cat, nhom, icon, list]) => ({
  cat,
  nhom,
  icon,
  items: list.map((h) => ({ han: h, vi: APP_HAN_TO_VI[h] || h })),
}));

export function hanToViet(han: string): string {
  return APP_HAN_TO_VI[han] || han;
}

// ---------------------------------------------------------------------------
// Tiện ích ngày tháng (pad2 lấy từ core/shared/date_format)
// ---------------------------------------------------------------------------
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isWeekend(d: Date): boolean {
  const w = d.getDay();
  return w === 0 || w === 6;
}

// ---------------------------------------------------------------------------
// Tuổi cá nhân & đối phương — Can Chi năm sinh và quan hệ với Can Chi ngày
// ---------------------------------------------------------------------------
export type QuanHeTuoi = 'lucHop' | 'tamHop' | 'lucHai' | 'lucXung';

export interface QuanHeTuoiItem {
  label: string;
  chi: string;
  quanHe: QuanHeTuoi;
}

export const QUAN_HE_TUOI_LABEL: Record<QuanHeTuoi, string> = {
  lucHop: 'Lục Hợp',
  tamHop: 'Tam Hợp',
  lucHai: 'Lục Hại',
  lucXung: 'Lục Xung',
};

export const TUOI_LOC_LABEL: Record<TuoiLoc, string> = {
  self: 'Theo tuổi của tôi',
  none: 'Không lọc tuổi',
};

/** Lục Xung (六冲): 6 cặp Chi đối nhau. */
const LUC_XUNG: Record<string, string> = {
  'Tý': 'Ngọ', 'Ngọ': 'Tý',
  'Sửu': 'Mùi', 'Mùi': 'Sửu',
  'Dần': 'Thân', 'Thân': 'Dần',
  'Mão': 'Dậu', 'Dậu': 'Mão',
  'Thìn': 'Tuất', 'Tuất': 'Thìn',
  'Tỵ': 'Hợi', 'Hợi': 'Tỵ',
};

/** Lục Hại (六害): 6 cặp Chi khắc hại. */
const LUC_HAI: Record<string, string> = {
  'Tý': 'Mùi', 'Mùi': 'Tý',
  'Sửu': 'Ngọ', 'Ngọ': 'Sửu',
  'Dần': 'Tỵ', 'Tỵ': 'Dần',
  'Mão': 'Thìn', 'Thìn': 'Mão',
  'Thân': 'Hợi', 'Hợi': 'Thân',
  'Dậu': 'Tuất', 'Tuất': 'Dậu',
};

/** Lục Hợp (六合): 6 cặp Chi hòa hợp. */
const LUC_HOP: Record<string, string> = {
  'Tý': 'Sửu', 'Sửu': 'Tý',
  'Dần': 'Hợi', 'Hợi': 'Dần',
  'Mão': 'Tuất', 'Tuất': 'Mão',
  'Thìn': 'Dậu', 'Dậu': 'Thìn',
  'Tỵ': 'Thân', 'Thân': 'Tỵ',
  'Ngọ': 'Mùi', 'Mùi': 'Ngọ',
};

/** Tam Hợp (三合): 4 bộ ba Chi. */
const TAM_HOP: Record<string, string[]> = {
  'Thân': ['Tý', 'Thìn'], 'Tý': ['Thân', 'Thìn'], 'Thìn': ['Thân', 'Tý'],
  'Hợi': ['Mão', 'Mùi'], 'Mão': ['Hợi', 'Mùi'], 'Mùi': ['Hợi', 'Mão'],
  'Dần': ['Ngọ', 'Tuất'], 'Ngọ': ['Dần', 'Tuất'], 'Tuất': ['Dần', 'Ngọ'],
  'Tỵ': ['Dậu', 'Sửu'], 'Dậu': ['Tỵ', 'Sửu'], 'Sửu': ['Tỵ', 'Dậu'],
};

/** Lấy Chi của ngày từ chuỗi Can Chi tiếng Việt ("Kỷ Tỵ" → "Tỵ"). */
export function getDayChi(info: LunarDateInfo): string {
  const parts = String(info.dayCanChi || '').trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

/** Quan hệ giữa Chi tuổi và Chi ngày. */
export function getQuanHeTuoi(tuoiChi: string, dayChi: string): QuanHeTuoi | null {
  if (!tuoiChi || !dayChi) return null;
  if (LUC_XUNG[tuoiChi] === dayChi) return 'lucXung';
  if (LUC_HAI[tuoiChi] === dayChi) return 'lucHai';
  if (LUC_HOP[tuoiChi] === dayChi) return 'lucHop';
  if ((TAM_HOP[tuoiChi] || []).includes(dayChi)) return 'tamHop';
  return null;
}

/**
 * Tính thông tin Can Chi năm sinh Âm lịch từ chuỗi ngày sinh Dương lịch `dd/mm/yyyy`.
 * Trả về `null` nếu ngày sinh rỗng hoặc không hợp lệ.
 */
export function buildTuoiInfoFromSolarDate(
  solarBirthDate: string,
  label = 'Bản mệnh',
): TuoiInfo | null {
  const trimmed = (solarBirthDate || '').trim();
  if (!validateSolarBirthDate(trimmed)) return null;
  const [dd, mm, yyyy] = trimmed.split('/').map((x) => parseInt(x, 10));
  if (!dd || !mm || !yyyy) return null;
  try {
    const info = getLunarDateInfo(yyyy, mm, dd);
    const canChi = String(info.yearCanChi || '').trim();
    const chi = canChi.split(/\s+/).pop() || '';
    if (!canChi || !chi) return null;
    return {
      label: (label || '').trim() || 'Bản mệnh',
      canChi,
      chi,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Đánh giá sao Lưu Nhật tại cung Mệnh & Phu Thê của đối phương (mục Hôn nhân)
// ---------------------------------------------------------------------------
const starDescs = rulesData.starDescriptions as Record<
  string,
  { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
>;

/** Điểm cộng/trừ từng sao & Tứ Hóa Lưu Nhật đối phương (giới hạn tổng trong [-12, +12]) */
const PARTNER_LIU_NHAT_WEIGHT = {
  catStar: 2,
  hungStar: -2,
  catMutagen: 3,
  kyMutagen: -4,
  minDelta: -12,
  maxDelta: 12,
} as const;

const PARTNER_CHART_CACHE_LIMIT = 24;
const partnerChartCache = new Map<string, { profile: PersonProfile; chart: NatalChart }>();

function getCachedPartnerChart(
  partner: PartnerTempInput,
): { profile: PersonProfile; chart: NatalChart } | null {
  const birthDate = (partner.solarBirthDate || '').trim();
  if (!validateSolarBirthDate(birthDate) || !isValidBirthTimeIndex(partner.birthTimeIndex)) {
    return null;
  }
  const gender: '男' | '女' = partner.gender === '女' ? '女' : '男';
  const partnerFingerprint = `${birthDate}|${gender}|${partner.birthTimeIndex}`;
  const hit = partnerChartCache.get(partnerFingerprint);
  if (hit) return hit;

  const profile: PersonProfile = {
    id: 'temp_partner',
    name: 'Đối phương',
    gender,
    solarBirthDate: birthDate,
    birthTimeIndex: partner.birthTimeIndex,
    avatar: '💍',
  };
  const chart = getNatalChart(profile);
  if (!chart.palaces.length) return null;

  const entry = { profile, chart };
  if (partnerChartCache.size >= PARTNER_CHART_CACHE_LIMIT) {
    partnerChartCache.clear();
  }
  partnerChartCache.set(partnerFingerprint, entry);
  return entry;
}

/**
 * Chấm điểm sao Lưu Nhật & Tứ Hóa Lưu Nhật tại 2 cung Mệnh và Phu Thê của đối phương.
 * Tổng điểm điều chỉnh được kẹp an toàn trong khoảng [-12, +12].
 */
function evaluatePartnerMarriageLiuNhat(
  partner: PartnerTempInput,
  dateKey: string,
): LyDoDiem | null {
  const cached = getCachedPartnerChart(partner);
  if (!cached) return null;

  const horo = getDailyHoroscope(cached.profile, dateKey);
  const overlays = horo.daily?.palaceOverlays;
  if (!Array.isArray(overlays) || overlays.length === 0) return null;

  const menhPalace = findPalaceByName(cached.chart, 'Mệnh');
  const phuThePalace = findPalaceByName(cached.chart, 'Phu Thê');
  const targetIndices = Array.from(
    new Set(
      [menhPalace?.position, phuThePalace?.position].filter(
        (idx): idx is number => typeof idx === 'number' && idx >= 0,
      ),
    ),
  );
  if (targetIndices.length === 0) return null;

  let rawDelta = 0;
  const catHighlights: string[] = [];
  const hungHighlights: string[] = [];

  for (const palaceIdx of targetIndices) {
    const ov = overlays.find((o) => o.palaceIndex === palaceIdx);
    if (!ov) continue;

    for (const star of ov.stars) {
      const desc = starDescs[star.name];
      if (desc?.nature === 'cát') {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.catStar;
        if (!catHighlights.includes(star.name)) catHighlights.push(star.name);
      } else if (desc?.nature === 'hung') {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.hungStar;
        if (!hungHighlights.includes(star.name)) hungHighlights.push(star.name);
      }

      if (star.mutagen) {
        if (
          star.mutagen.includes('Lộc') ||
          star.mutagen.includes('Quyền') ||
          star.mutagen.includes('Khoa')
        ) {
          rawDelta += PARTNER_LIU_NHAT_WEIGHT.catMutagen;
          const tag = `${star.name} Hóa ${star.mutagen}`;
          if (!catHighlights.includes(tag)) catHighlights.push(tag);
        } else if (star.mutagen.includes('Kỵ')) {
          rawDelta += PARTNER_LIU_NHAT_WEIGHT.kyMutagen;
          const tag = `${star.name} Hóa Kỵ`;
          if (!hungHighlights.includes(tag)) hungHighlights.push(tag);
        }
      }
    }

    for (const mutagen of ov.mutagens) {
      if (
        mutagen.includes('Lộc') ||
        mutagen.includes('Quyền') ||
        mutagen.includes('Khoa')
      ) {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.catMutagen;
        if (!catHighlights.includes(mutagen)) catHighlights.push(mutagen);
      } else if (mutagen.includes('Kỵ')) {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.kyMutagen;
        if (!hungHighlights.includes(mutagen)) hungHighlights.push(mutagen);
      }
    }
  }

  const diem = Math.max(
    PARTNER_LIU_NHAT_WEIGHT.minDelta,
    Math.min(PARTNER_LIU_NHAT_WEIGHT.maxDelta, rawDelta),
  );

  const summaryParts: string[] = [];
  if (catHighlights.length > 0) {
    summaryParts.push(`cát: ${catHighlights.slice(0, 3).join(', ')}`);
  }
  if (hungHighlights.length > 0) {
    summaryParts.push(`lưu ý: ${hungHighlights.slice(0, 3).join(', ')}`);
  }
  const detailSuffix = summaryParts.length > 0 ? ` (${summaryParts.join('; ')})` : '';

  if (diem > 0) {
    return {
      huong: 'cong',
      text: `Lưu Nhật cung Mệnh & Phu Thê đối phương cát lợi${detailSuffix}`,
      diem,
    };
  }
  if (diem < 0) {
    return {
      huong: 'tru',
      text: `Lưu Nhật cung Mệnh & Phu Thê đối phương vướng sát/kỵ${detailSuffix}`,
      diem,
    };
  }
  return {
    huong: 'cong',
    text: `Lưu Nhật cung Mệnh & Phu Thê đối phương cân bằng${detailSuffix}`,
    diem: 0,
  };
}

export function scoreToDoManh(score: number): DoManh {
  if (score >= 80) return 'ratTot';
  if (score >= 65) return 'tot';
  if (score >= 50) return 'kha';
  if (score >= 32) return 'binhThuong';
  return 'canTranh';
}

/** Nhãn ngắn, đồng bộ ngưỡng với scoreToDoManh để UI không mâu thuẫn. */
export function scoreToNhan(score: number): string {
  if (score >= 80) return 'Đại Cát';
  if (score >= 65) return 'Cát';
  if (score >= 50) return 'Tiểu Cát';
  if (score >= 32) return 'Bình Hòa';
  return 'Hung';
}

// ---------------------------------------------------------------------------
// Cache dữ liệu ngày — mỗi ngày chỉ dựng Solar/Lunar một lần cho cả phiên quét
// ---------------------------------------------------------------------------
interface DayContext {
  info: LunarDateInfo;
  nghi: string[];
  ky: string[];
}

const CONTEXT_CACHE_LIMIT = 2200;
const contextCache = new Map<string, DayContext>();

function getDayContext(date: Date): DayContext {
  const key = toDateKey(date);
  const hit = contextCache.get(key);
  if (hit) return hit;

  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();

  const info = getLunarDateInfo(y, m, d);
  let nghi: string[] = [];
  let ky: string[] = [];
  try {
    const lunar = Solar.fromYmd(y, m, d).getLunar();
    nghi = lunar.getDayYi() || [];
    ky = lunar.getDayJi() || [];
  } catch {
    // Không có dữ liệu Nghi/Kỵ → vẫn chấm theo các tiêu chí khác
  }

  const ctx: DayContext = { info, nghi, ky };
  if (contextCache.size >= CONTEXT_CACHE_LIMIT) contextCache.clear();
  contextCache.set(key, ctx);
  return ctx;
}

// ---------------------------------------------------------------------------
// Chấm điểm 1 ngày
// ---------------------------------------------------------------------------
const TRUC_TOT = new Set(['Khai', 'Thành', 'Định', 'Mãn', 'Bình']);
const TRUC_XAU = new Set(['Phá', 'Bế', 'Nguy', 'Kiến']);

function scoreWithContext(date: Date, ctx: DayContext, tieuChi: TieuChiLoc): NgayTotResult {
  const { info, nghi, ky } = ctx;
  const lyDo: LyDoDiem[] = [];
  const viecNen: ViecTrongDiem[] = [];
  const viecTranh: ViecTrongDiem[] = [];
  let diem: number = SCORE.base;
  let scoreCap: number = 100;

  const cats = tieuChi.categories;

  // 1) Việc mục tiêu có trong Nghi / Kỵ — cộng và trừ ĐỘC LẬP, có trọng số.
  if (cats.length > 0) {
    const catSet = new Set(cats);
    const seenNghi = new Set<string>();
    const seenKy = new Set<string>();
    let hitPoints = 0;
    let missPoints = 0;
    let hitCount = 0;
    let missCount = 0;
    const criticalKyNames: string[] = [];

    for (const v of nghi) {
      if (seenNghi.has(v)) continue;
      const catsOf = HAN_TO_CATEGORY.get(v);
      if (!catsOf || !catsOf.some((c) => catSet.has(c))) continue;
      seenNghi.add(v);
      hitCount += 1;
      hitPoints += SCORE.nghiPerWeight * (ITEM_WEIGHT[v] ?? 1);
      viecNen.push({ han: v, vi: hanToViet(v), loai: 'nghi' });
    }

    for (const v of ky) {
      if (seenKy.has(v)) continue;
      const catsOf = HAN_TO_CATEGORY.get(v);
      if (!catsOf || !catsOf.some((c) => catSet.has(c))) continue;
      seenKy.add(v);
      missCount += 1;
      const w = ITEM_WEIGHT[v] ?? 1;
      missPoints += SCORE.kyPerWeight * w;
      if (w >= CRITICAL_WEIGHT) criticalKyNames.push(hanToViet(v));
      viecTranh.push({ han: v, vi: hanToViet(v), loai: 'ky' });
    }

    if (hitCount > 0) {
      const bonus = Math.min(SCORE.nghiMax, hitPoints);
      diem += bonus;
      lyDo.push({
        huong: 'cong',
        text: `${hitCount} việc thuộc nhóm đang chọn nằm trong mục Nghi`,
        diem: bonus,
      });
    }

    if (missCount > 0) {
      const pen = Math.min(SCORE.kyMax, missPoints);
      diem -= pen;
      lyDo.push({
        huong: 'tru',
        text: `${missCount} việc thuộc nhóm đang chọn nằm trong mục Kỵ`,
        diem: -pen,
      });
    }

    if (hitCount === 0 && missCount === 0) {
      diem += SCORE.noMatch;
      lyDo.push({
        huong: 'tru',
        text: 'Ngày không nhắc tới việc đang tìm (trung tính)',
        diem: SCORE.noMatch,
      });
    }

    // Việc trọng yếu nằm trong Kỵ → trừ thêm và chặn điểm tối đa.
    if (criticalKyNames.length > 0) {
      diem -= CRITICAL_KY_PENALTY;
      scoreCap = Math.min(scoreCap, CRITICAL_KY_SCORE_CAP);
      lyDo.push({
        huong: 'tru',
        text: `Việc trọng yếu nằm trong mục Kỵ (${criticalKyNames.join(', ')}) — điểm tối đa ${CRITICAL_KY_SCORE_CAP}`,
        diem: -CRITICAL_KY_PENALTY,
      });
    }

    // "Dư sự vật thủ": chỉ nên làm đúng việc đã ghi, việc khác bớt tốt.
    if (hitCount === 0 && (nghi.includes('馀事勿取') || nghi.includes('余事勿取'))) {
      diem += SCORE.duSuVatThu;
      lyDo.push({
        huong: 'tru',
        text: 'Ngày "Dư sự vật thủ" — chỉ nên làm việc đã ghi',
        diem: SCORE.duSuVatThu,
      });
    }
  }

  // 2) Hoàng Đạo / Hắc Đạo
  if (info.isHuangDao) {
    diem += SCORE.hoangDao;
    lyDo.push({ huong: 'cong', text: 'Ngày Hoàng Đạo', diem: SCORE.hoangDao });
  } else {
    diem += SCORE.hacDao;
    lyDo.push({ huong: 'tru', text: 'Ngày Hắc Đạo', diem: SCORE.hacDao });
  }

  // 3) 12 Trực
  const trucText = String(info.zhi || '');
  if (TRUC_TOT.has(trucText)) {
    diem += SCORE.trucTot;
    lyDo.push({
      huong: 'cong',
      text: `Trực ${trucText} — thuận cho nhiều việc`,
      diem: SCORE.trucTot,
    });
  } else if (TRUC_XAU.has(trucText)) {
    diem += SCORE.trucXau;
    lyDo.push({
      huong: 'tru',
      text: `Trực ${trucText} — nên thận trọng`,
      diem: SCORE.trucXau,
    });
  }

  // 4) 28 Tú
  const xiuText = String(info.xiu || '');
  const xiuLuck = String(info.xiuLuck || '');
  if (xiuLuck.includes('Cát') || xiuLuck.includes('吉')) {
    diem += SCORE.saoCat;
    lyDo.push({
      huong: 'cong',
      text: `Nhị thập bát tú: ${xiuText} (${xiuLuck})`,
      diem: SCORE.saoCat,
    });
  } else if (xiuLuck.includes('Hung') || xiuLuck.includes('凶')) {
    diem += SCORE.saoHung;
    lyDo.push({
      huong: 'tru',
      text: `Nhị thập bát tú: ${xiuText} (${xiuLuck})`,
      diem: SCORE.saoHung,
    });
  }

  // 5) Rằm (chỉ khi người dùng bật bộ lọc)
  if (tieuChi.chiNgayRam) {
    if (info.lunarDay === 15) {
      diem += SCORE.ramBonus;
      lyDo.push({ huong: 'cong', text: 'Đúng ngày Rằm (âm lịch 15)', diem: SCORE.ramBonus });
    } else {
      diem += SCORE.ramPenalty;
      lyDo.push({ huong: 'tru', text: 'Không phải ngày Rằm', diem: SCORE.ramPenalty });
    }
  }

  // 6) Cuối tuần (chỉ khi người dùng bật bộ lọc)
  if (tieuChi.chiCuoiTuan) {
    if (isWeekend(date)) {
      diem += SCORE.weekendBonus;
      lyDo.push({ huong: 'cong', text: 'Rơi vào cuối tuần', diem: SCORE.weekendBonus });
    } else {
      diem += SCORE.weekendPenalty;
      lyDo.push({ huong: 'tru', text: 'Ngày trong tuần', diem: SCORE.weekendPenalty });
    }
  }

  // 7) Bắt buộc Hoàng Đạo
  if (tieuChi.chiHoangDao && !info.isHuangDao) {
    diem += SCORE.forceHoangDaoPenalty;
    lyDo.push({
      huong: 'tru',
      text: 'Bắt buộc Hoàng Đạo nhưng ngày này là Hắc Đạo',
      diem: SCORE.forceHoangDaoPenalty,
    });
  }

  // 8) Đại kỵ
  if (ky.includes('诸事不宜')) {
    diem += SCORE.chuSuBatNghi;
    lyDo.push({
      huong: 'tru',
      text: 'Ngày "Chư sự bất nghi" — đại kỵ mọi việc',
      diem: SCORE.chuSuBatNghi,
    });
  }

  // 9) Xét xung/hại/hợp Chi tuổi chủ tài khoản & đối phương (mục Hôn nhân)
  const tuoiLoc: TuoiLoc = tieuChi.tuoiLoc ?? 'none';
  const quanHeTuoi: QuanHeTuoiItem[] = [];
  let biXungTuoi = false;
  const dayChi = getDayChi(info);
  const dateKey = toDateKey(date);

  const applyTuoiCheck = (tInfo: TuoiInfo | null): void => {
    if (!tInfo) return;
    const qh = getQuanHeTuoi(tInfo.chi, dayChi);
    if (!qh) return;
    quanHeTuoi.push({ label: tInfo.label, chi: tInfo.chi, quanHe: qh });
    if (qh === 'lucXung') {
      biXungTuoi = true;
      diem += SCORE.tuoiLucXung;
      lyDo.push({
        huong: 'tru',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Xung với ngày (${dayChi})`,
        diem: SCORE.tuoiLucXung,
      });
    } else if (qh === 'lucHai') {
      diem += SCORE.tuoiLucHai;
      lyDo.push({
        huong: 'tru',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Hại với ngày (${dayChi})`,
        diem: SCORE.tuoiLucHai,
      });
    } else if (qh === 'lucHop') {
      diem += SCORE.tuoiLucHop;
      lyDo.push({
        huong: 'cong',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Hợp với ngày (${dayChi})`,
        diem: SCORE.tuoiLucHop,
      });
    } else if (qh === 'tamHop') {
      diem += SCORE.tuoiTamHop;
      lyDo.push({
        huong: 'cong',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Tam Hợp với ngày (${dayChi})`,
        diem: SCORE.tuoiTamHop,
      });
    }
  };

  if (tuoiLoc === 'self' && tieuChi.userProfile?.solarBirthDate) {
    const selfTuoi = buildTuoiInfoFromSolarDate(
      tieuChi.userProfile.solarBirthDate,
      tieuChi.userProfile.name || 'Bản mệnh',
    );
    applyTuoiCheck(selfTuoi);
  }

  // Riêng danh mục Hôn nhân có đối phương tạm thời hợp lệ:
  // (i) Luôn xét xung/hợp tuổi năm của Đối phương.
  // (ii) Nếu có giờ sinh Âm lịch (0..12), xét thêm sao Lưu Nhật tại cung Mệnh & Phu Thê của đối phương.
  if (
    cats.includes('honNhan') &&
    tieuChi.partnerTemp?.solarBirthDate &&
    validateSolarBirthDate(tieuChi.partnerTemp.solarBirthDate)
  ) {
    const partnerTuoi = buildTuoiInfoFromSolarDate(
      tieuChi.partnerTemp.solarBirthDate,
      'Đối phương',
    );
    applyTuoiCheck(partnerTuoi);

    if (isValidBirthTimeIndex(tieuChi.partnerTemp.birthTimeIndex)) {
      const partnerLiuNhat = evaluatePartnerMarriageLiuNhat(tieuChi.partnerTemp, dateKey);
      if (partnerLiuNhat) {
        diem += partnerLiuNhat.diem;
        lyDo.push(partnerLiuNhat);
      }
    }
  }

  const rawScore = Math.round(diem);
  diem = Math.max(0, Math.min(scoreCap, rawScore));
  // Nếu bị chặn trần, ghi thêm dòng để tổng các lý do khớp với điểm hiển thị.
  if (rawScore > diem) {
    lyDo.push({
      huong: 'tru',
      text: `Điểm gốc ${rawScore} bị giới hạn tối đa ${diem} vì việc trọng yếu nằm trong Kỵ`,
      diem: diem - rawScore,
    });
  }
  const doManh = scoreToDoManh(diem);

  return {
    solarYear: date.getFullYear(),
    solarMonth: date.getMonth() + 1,
    solarDay: date.getDate(),
    dateKey,
    dayOfWeek: info.dayOfWeek,
    dowIndex: date.getDay(),
    info,
    diem,
    doManh,
    nhan: scoreToNhan(diem),
    lyDo,
    viecNen,
    viecTranh,
    tietKhi: info.jieQi || '',
    truc: trucText,
    nhiThapBatTu: xiuText,
    nhiThapBatTuMo: xiuLuck,
    hoangDao: !!info.isHuangDao,
    tuoiLoc,
    quanHeTuoi,
    biXungTuoi,
  };
}

export function evaluateDay(date: Date, tieuChi: TieuChiLoc): NgayTotResult {
  const d = startOfDay(date);
  return scoreWithContext(d, getDayContext(d), tieuChi);
}

// ---------------------------------------------------------------------------
// Tìm ngày đẹp trong khoảng
// ---------------------------------------------------------------------------
/** Giới hạn số ngày quét trong một lần để tránh treo UI (~10 năm). */
const MAX_SCAN_DAYS = 3660;

function countDays(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86400000) + 1;
}

export function findGoodDays(tieuChi: TieuChiLoc): NgayTotResult[] {
  const from = startOfDay(tieuChi.tuNgay);
  const to = startOfDay(tieuChi.denNgay);
  const results: NgayTotResult[] = [];
  if (to.getTime() < from.getTime()) return results;

  const minOrder = DO_MANH_ORDER[tieuChi.doManhToiThieu];
  const limit = Math.min(countDays(from, to), MAX_SCAN_DAYS);

  for (let i = 0; i < limit; i += 1) {
    const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    try {
      const r = evaluateDay(cur, tieuChi);
      const pass =
        DO_MANH_ORDER[r.doManh] >= minOrder &&
        (!tieuChi.chiHoangDao || r.hoangDao) &&
        (!tieuChi.chiCuoiTuan || isWeekend(cur)) &&
        (!tieuChi.chiNgayRam || r.info.lunarDay === 15) &&
        !r.biXungTuoi;
      if (pass) results.push(r);
    } catch {
      // Bỏ qua ngày lỗi, không làm hỏng cả lần tìm
    }
  }

  results.sort((a, b) => b.diem - a.diem || a.dateKey.localeCompare(b.dateKey));
  return results;
}

/**
 * Chọn tối đa topN ngày, ưu tiên trải đều các tháng để người dùng dễ chọn.
 */
export function getTopDays(tieuChi: TieuChiLoc, topN = 5): NgayTotResult[] {
  const all = findGoodDays(tieuChi);
  const picked: NgayTotResult[] = [];
  const usedMonths = new Set<string>();

  for (const d of all) {
    if (picked.length >= topN) break;
    const mk = `${d.solarYear}-${d.solarMonth}`;
    if (!usedMonths.has(mk)) {
      usedMonths.add(mk);
      picked.push(d);
    }
  }
  for (const d of all) {
    if (picked.length >= topN) break;
    if (!picked.some((p) => p.dateKey === d.dateKey)) picked.push(d);
  }
  return picked;
}

/** Gom kết quả thành từng tháng để hiển thị nhóm. */
export function groupByMonth(
  list: NgayTotResult[],
): Array<{ key: string; label: string; days: NgayTotResult[] }> {
  const map = new Map<string, NgayTotResult[]>();
  for (const d of list) {
    const key = `${d.solarYear}-${pad2(d.solarMonth)}`;
    const arr = map.get(key) || [];
    arr.push(d);
    map.set(key, arr);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, days]) => ({
      key,
      label: `Tháng ${days[0].solarMonth}/${days[0].solarYear}`,
      days: days.slice().sort((a, b) => a.solarDay - b.solarDay),
    }));
}

export interface BestDayFilter {
  chiHoangDao?: boolean;
  chiCuoiTuan?: boolean;
  chiNgayRam?: boolean;
  doManhToiThieu?: DoManh;
  /** Tuổi cần xét xung/hợp: 'self' | 'none'. */
  tuoiLoc?: TuoiLoc;
  /** Hồ sơ cá nhân chủ tài khoản (dùng khi tuoiLoc === 'self'). */
  userProfile?: PersonProfile | null;
  /** Thông tin đối phương tạm thời (chỉ xét cho mục 'honNhan'). */
  partnerTemp?: PartnerTempInput | null;
}

/**
 * Ngày đẹp nhất cho từng loại việc trong một khoảng.
 * Chỉ dựng dữ liệu lịch một lần cho mỗi ngày, sau đó chấm cho 8 nhóm việc.
 */
export function bestDayPerCategory(
  tuNgay: Date,
  denNgay: Date,
  filter: BestDayFilter = {},
): Array<{ cat: ViecCategory; label: string; best: NgayTotResult | null }> {
  const cats = Object.keys(CATEGORY_LABEL) as ViecCategory[];
  const bestMap = new Map<ViecCategory, NgayTotResult>();
  const from = startOfDay(tuNgay);
  const to = startOfDay(denNgay);
  if (to.getTime() < from.getTime()) {
    return cats.map((cat) => ({ cat, label: CATEGORY_LABEL[cat], best: null }));
  }

  const limit = Math.min(countDays(from, to), MAX_SCAN_DAYS);
  const minOrder = DO_MANH_ORDER[filter.doManhToiThieu ?? 'kha'];
  const minLevel = filter.doManhToiThieu ?? 'kha';

  for (let i = 0; i < limit; i += 1) {
    const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    let ctx: DayContext;
    try {
      ctx = getDayContext(cur);
    } catch {
      continue;
    }

    if (filter.chiHoangDao && !ctx.info.isHuangDao) continue;
    if (filter.chiCuoiTuan && !isWeekend(cur)) continue;
    if (filter.chiNgayRam && ctx.info.lunarDay !== 15) continue;

    for (const cat of cats) {
      const r = scoreWithContext(cur, ctx, {
        categories: [cat],
        doManhToiThieu: minLevel,
        chiHoangDao: !!filter.chiHoangDao,
        chiCuoiTuan: !!filter.chiCuoiTuan,
        chiNgayRam: !!filter.chiNgayRam,
        tuoiLoc: filter.tuoiLoc ?? 'none',
        userProfile: filter.userProfile ?? null,
        partnerTemp: cat === 'honNhan' ? (filter.partnerTemp ?? null) : null,
        tuNgay: from,
        denNgay: to,
      });
      if (r.biXungTuoi) continue;
      if (DO_MANH_ORDER[r.doManh] < minOrder) continue;
      const prev = bestMap.get(cat);
      if (!prev || r.diem > prev.diem || (r.diem === prev.diem && r.dateKey < prev.dateKey)) {
        bestMap.set(cat, r);
      }
    }
  }

  return cats.map((cat) => ({
    cat,
    label: CATEGORY_LABEL[cat],
    best: bestMap.get(cat) ?? null,
  }));
}
