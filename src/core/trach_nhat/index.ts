// ============================================================================
// trach_nhat/index.ts — API công khai của Trạch Nhật (擇日): tìm ngày đẹp theo việc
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
export { bestDayPerCategory, findGoodDays, getTopDays, groupByMonth } from './search';
