// ============================================================================
// trach-nhat/constants.ts — Hằng số hiển thị dùng chung cho bảng Trạch Nhật
// (nhãn ngắn, màu nhãn/thanh điểm, các lựa chọn bộ lọc). Không tính lịch.
// ============================================================================
import type { DoManh, TuoiLoc, ViecCategory } from '../../core/trach_nhat_engine';

/** Nhãn thứ trong tuần, chỉ số 0 = Chủ nhật. */
export const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Các khoảng tìm kiếm có sẵn (số ngày). */
export const RANGE_PRESETS = [30, 90, 180, 365];

/** Các mức độ mạnh tối thiểu cho phép chọn. */
export const MIN_OPTIONS: DoManh[] = ['ratTot', 'tot', 'kha', 'binhThuong'];

/** Nhãn ngắn của từng nhóm việc trên nút chọn. */
export const CATEGORY_SHORT: Record<ViecCategory, string> = {
  honNhan: 'Hôn nhân',
  tamLinh: 'Tâm linh',
  xayDung: 'Nhà cửa',
  kinhDoanh: 'Kinh doanh',
  xuatHanh: 'Xuất hành',
  muaVang: 'Mua vàng',
  catToc: 'Cắt tóc',
  khac: 'Khác',
};

/** Các lựa chọn lọc theo tuổi. */
export const TUOI_OPTIONS: TuoiLoc[] = ['self', 'none'];

/** Lớp nhãn theo quan hệ tuổi (Lục Hợp, Tam Hợp, Lục Hại, Lục Xung). */
export const TUOI_BADGE_CLASS: Record<string, string> = {
  lucHop: 'badge-emerald',
  tamHop: 'badge-sky',
  lucHai: 'badge-rose',
  lucXung: 'badge-red',
};

/** Màu thanh điểm theo độ mạnh của ngày. */
export const BAR_COLOR: Record<DoManh, string> = {
  ratTot: 'bg-emerald-700',
  tot: 'bg-sky-700',
  kha: 'bg-accent-hover',
  binhThuong: 'bg-line-strong',
  canTranh: 'bg-rose-700',
};
