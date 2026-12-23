// ============================================================================
// daily/daily_helpers.ts — Nhãn, màu và hàm định dạng của màn Nhật Vận
// ============================================================================
import type { DailyHoroscope } from '../../core/types';
import { formatDMY } from '../../core/date_utils';

export const formatDateVN = (d: Date): string => {
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[d.getDay()]}, ${formatDMY(d)}`;
};

export const categoryLabel: Record<string, string> = {
  excellent: 'Đại Cát',
  good: 'Tốt',
  neutral: 'Bình Thường',
  caution: 'Cần Tránh',
};

export const categoryBadgeClass: Record<string, string> = {
  excellent: 'badge-emerald',
  good: 'badge-sky',
  neutral: 'badge-slate',
  caution: 'badge-red',
};

/** Trích các sao Lưu Nhật tiêu biểu tại cung Mệnh lưu của đương số */
export const getKeySummary = (horoscope: DailyHoroscope | null): string[] => {
  if (!horoscope) return ['Chưa có dữ liệu sao lưu cho ngày này.'];
  const summaries: string[] = [];
  try {
    const daily = horoscope.daily;
    if (daily.palaceOverlays.length > 0) {
      const menhOverlay = daily.palaceOverlays.find(
        (o) => o.palaceIndex === daily.soulPalaceIndex
      );
      if (menhOverlay && menhOverlay.stars.length > 0) {
        summaries.push(`Mệnh lưu: ${menhOverlay.stars.map((s) => s.name).join(', ')}`);
      }
      if (menhOverlay && menhOverlay.mutagens.length > 0) {
        summaries.push(`Tứ Hóa lưu: ${menhOverlay.mutagens.join(', ')}`);
      }
    }
  } catch {
    summaries.push('Dữ liệu sao lưu đang được chuẩn bị...');
  }
  if (summaries.length === 0) {
    summaries.push('Khí vận Lưu Nhật vận chuyển ổn định, không có sao biến động mạnh.');
  }
  return summaries;
};

/** Số nhãn Nghi/Kỵ tối đa hiện sẵn trên mobile; phần còn lại mở bằng nút "+N". */
export const NGHI_KY_LIMIT = 8;
