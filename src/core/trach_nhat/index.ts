// ============================================================================
// trach_nhat/index.ts — API công khai của Trạch Nhật (擇日): tìm ngày đẹp theo việc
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
export type {
  BestDayFilter,
  DoManh,
  LyDoDiem,
  NgayTotResult,
  PartnerTempInput,
  QuanHeTuoi,
  QuanHeTuoiItem,
  TieuChiLoc,
  TuoiInfo,
  TuoiLoc,
  ViecCategory,
  ViecTrongDiem,
} from './types';
export {
  APP_HAN_TO_VI,
  CATEGORY_EVENT_TITLE,
  CATEGORY_GROUPS,
  CATEGORY_LABEL,
  DO_MANH_COLOR,
  DO_MANH_LABEL,
  DO_MANH_ORDER,
  HAN_TO_CATEGORY,
  QUAN_HE_TUOI_LABEL,
  TUOI_LOC_LABEL,
  hanToViet,
  scoreToDoManh,
  scoreToNhan,
} from './constants';
export { isWeekend, startOfDay, toDateKey } from './date_helpers';
export { buildTuoiInfoFromSolarDate, getDayChi, getQuanHeTuoi } from './tuoi';
export { evaluateDay } from './scoring';
export { bestDayPerCategory, findGoodDays } from './search';
export { pickMajorItems } from './major_items';
