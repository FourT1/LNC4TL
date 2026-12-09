// ============================================================================
// trach_nhat/types.ts — Kiểu dữ liệu của Trạch Nhật (tìm ngày đẹp theo việc)
// ============================================================================
import type { LunarDateInfo, PersonProfile } from '../types';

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

/** Quan hệ giữa Chi tuổi và Chi ngày. */
export type QuanHeTuoi = 'lucHop' | 'tamHop' | 'lucHai' | 'lucXung';

export interface QuanHeTuoiItem {
  label: string;
  chi: string;
  quanHe: QuanHeTuoi;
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
