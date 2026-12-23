// ============================================================================
// trach_nhat/constants.ts — Nhãn, nhóm việc, trọng số và bảng điểm của Trạch Nhật
// ============================================================================
import { NGHI_KY } from '../calendar/han_viet_dict';
import { DAY_CATEGORY_LABEL } from '../day_labels';
import type { DayCategory } from '../types';
import type { DoManh, QuanHeTuoi, TuoiLoc, ViecCategory } from './types';

export const DO_MANH_ORDER: Record<DoManh, number> = {
  ratTot: 5,
  tot: 4,
  kha: 3,
  binhThuong: 2,
  canTranh: 1,
};

/** 5 mức của engine quy về 4 mức hiển thị dùng chung với Lịch và Hôm Nay ("khá" gộp vào Bình Thường) */
const DO_MANH_CATEGORY: Record<DoManh, DayCategory> = {
  ratTot: 'excellent',
  tot: 'good',
  kha: 'neutral',
  binhThuong: 'neutral',
  canTranh: 'caution',
};

export function doManhLabel(level: DoManh): string {
  return DAY_CATEGORY_LABEL[DO_MANH_CATEGORY[level]];
}

export const DO_MANH_COLOR: Record<DoManh, string> = {
  ratTot: 'text-emerald-700',
  tot: 'text-sky-700',
  kha: 'text-ink-soft',
  binhThuong: 'text-ink-soft',
  canTranh: 'text-rose-700',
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

// ---------------------------------------------------------------------------
// Bảng Hán → Việt cho các việc Nghi/Kỵ (dùng chung từ điển NGHI_KY của lịch)
// ---------------------------------------------------------------------------
export const APP_HAN_TO_VI: Record<string, string> = Object.fromEntries(NGHI_KY);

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
export const ITEM_WEIGHT: Record<string, number> = {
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
export const CRITICAL_WEIGHT = 3;
export const CRITICAL_KY_PENALTY = 10;
export const CRITICAL_KY_SCORE_CAP = 30;

/** Điểm cộng/trừ của từng tiêu chí. */
export const SCORE = {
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

/** 12 Trực: nhóm thuận (cộng điểm) và nhóm cần thận trọng (trừ điểm). */
export const TRUC_TOT = new Set(['Khai', 'Thành', 'Định', 'Mãn', 'Bình']);
export const TRUC_XAU = new Set(['Phá', 'Bế', 'Nguy', 'Kiến']);

/** Giới hạn số ngày quét trong một lần để tránh treo UI (~10 năm). */
export const MAX_SCAN_DAYS = 3660;

export const CATEGORY_GROUPS = CATEGORY_OF.map(([cat, nhom, icon, list]) => ({
  cat,
  nhom,
  icon,
  items: list.map((h) => ({ han: h, vi: APP_HAN_TO_VI[h] || h })),
}));

export function hanToViet(han: string): string {
  return APP_HAN_TO_VI[han] || han;
}

/** Ngưỡng điểm → độ mạnh: ≥80 rất tốt, ≥65 tốt, ≥50 khá, ≥32 bình thường, còn lại cần tránh. */
export function scoreToDoManh(score: number): DoManh {
  if (score >= 80) return 'ratTot';
  if (score >= 65) return 'tot';
  if (score >= 50) return 'kha';
  if (score >= 32) return 'binhThuong';
  return 'canTranh';
}
