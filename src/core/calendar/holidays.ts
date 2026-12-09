// ============================================================================
// calendar/holidays.ts — Ngày lễ Việt Nam (Dương lịch & Âm lịch)
// Thuần TypeScript, không import React.
// ============================================================================

import { Solar } from 'lunar-typescript';
import type { LunarDateInfo } from '../types';
import { pad2 } from '../shared/date_format';

/** Danh mục ngày lễ Dương lịch Việt Nam (MM-DD -> Tên ngày lễ) */
export const SOLAR_HOLIDAYS_VN: Record<string, string> = {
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
export const LUNAR_HOLIDAYS_VN: Record<string, string> = {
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

/** Khoá tra bảng ngày lễ 'MM-DD' */
function holidayKey(month: number, day: number): string {
  return `${pad2(month)}-${pad2(day)}`;
}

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
    const lunarKey = holidayKey(info.lunarMonth, info.lunarDay);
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
  const solarKey = holidayKey(info.solarMonth, info.solarDay);
  if (SOLAR_HOLIDAYS_VN[solarKey]) {
    names.push(SOLAR_HOLIDAYS_VN[solarKey]);
  }

  return names.length > 0 ? names.join(' • ') : null;
}
