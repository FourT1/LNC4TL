// ============================================================================
// calendar/han_viet_dict.ts — Từ điển Hán → Việt cho lịch Âm (Tiết khí, 12 Trực,
// 28 Sao, Nghi/Kỵ, tên tháng, thứ, 12 Thần Hoàng Đạo).
// Thuần TypeScript, không import React.
// ============================================================================

import { CON_GIAP, DIA_CHI, DIA_CHI_ORDER, THIEN_CAN } from './can_chi';

/** 24 Tiết Khí (节气) */
export const TIET_KHI: Map<string, string> = new Map([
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
export const TRUC: Map<string, string> = new Map([
  ['建', 'Kiến'], ['除', 'Trừ'], ['满', 'Mãn'], ['平', 'Bình'],
  ['定', 'Định'], ['执', 'Chấp'], ['破', 'Phá'], ['危', 'Nguy'],
  ['成', 'Thành'], ['收', 'Thu'], ['开', 'Khai'], ['闭', 'Bế'],
]);

/** 28 Sao — Nhị Thập Bát Tú (二十八宿) */
export const NHI_THAP_BAT_TU: Map<string, string> = new Map([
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

export const NGHI_KY: Map<string, string> = new Map([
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
export const LUNAR_MONTH_VIET = [
  'Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu',
  'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một', 'Chạp',
];

/** Tên thứ trong tuần tiếng Việt (index theo Date.getDay(): 0 = Chủ Nhật) */
export const WEEKDAY_VIET = [
  'Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư',
  'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy',
];

/** Có chứa chữ Hán không */
export const HAN_REGEX = /[一-鿿]/;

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

/** Xác định tên 12 Thần cho ngày dựa trên Địa Chi của tháng */
export const HOANG_DAO_MAP: Map<string, string[]> = new Map(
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
export const ALL_HAN_VIET: Map<string, string> = new Map([
  ...THIEN_CAN,
  ...DIA_CHI,
  ...CON_GIAP,
  ...TIET_KHI,
  ...TRUC,
  ...NHI_THAP_BAT_TU,
  ...NGHI_KY,
]);
