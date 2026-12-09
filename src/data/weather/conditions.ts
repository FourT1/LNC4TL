// ============================================================================
// data/weather/conditions.ts — Mô tả mã thời tiết WMO & khuyến nghị nhanh
// ============================================================================

import type { WeatherAdvice, WeatherConditionInfo, WeatherCurrent, WeatherDayPart } from './types';

/** Ánh xạ mã thời tiết WMO (0–99) sang mô tả tiếng Việt và nhóm biểu tượng */
export function describeWmoCode(code: number, isDay = true): WeatherConditionInfo {
  if (code === 0) {
    return {
      label: isDay ? 'Trời quang, nắng đẹp' : 'Trời quang, ít mây',
      icon: isDay ? 'sun' : 'moon',
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? 'Ít mây, nắng dịu' : 'Mây rải rác',
      icon: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
    };
  }
  if (code === 3) return { label: 'Nhiều mây, âm u', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Có sương mù', icon: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Mưa phùn nhẹ', icon: 'drizzle' };
  if (code === 61 || code === 80) return { label: 'Mưa nhẹ rải rác', icon: 'rain' };
  if (code === 63 || code === 81) return { label: 'Mưa vừa', icon: 'rain' };
  if (code === 65 || code === 82 || code === 66 || code === 67) return { label: 'Mưa to', icon: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Tuyết rơi / rét đậm', icon: 'snow' };
  if (code >= 95) return { label: 'Mưa giông kèm sấm sét', icon: 'storm' };
  return { label: 'Nhiều mây', icon: 'cloud' };
}

/**
 * Sinh khuyến nghị thời tiết nhanh dựa trên các ngưỡng thực tế:
 * - Mã >= 95: cảnh báo giông sét
 * - Xác suất mưa trong ngày >= 60% hoặc đang có mưa: nhắc mang ô / áo mưa
 * - Nhiệt độ cao nhất >= 35°C hoặc UV >= 8: nhắc chống nắng & bù nước
 * - Nhiệt độ thấp nhất <= 17°C: nhắc giữ ấm
 */
export function buildWeatherAdvice(current: WeatherCurrent, dayParts: WeatherDayPart[]): WeatherAdvice {
  const maxPartRain = dayParts.reduce((max, p) => Math.max(max, p.rainChance), 0);
  const maxRain = Math.max(current.rainChanceToday, maxPartRain);
  const hasStorm = current.weatherCode >= 95 || dayParts.some((p) => p.weatherCode >= 95);

  if (hasStorm) {
    return {
      level: 'alert',
      text: '⛈️ Có khả năng mưa giông — hạn chế di chuyển ngoài trời khi có sấm sét',
    };
  }
  if (maxRain >= 60 || current.precipitation > 0 || (current.weatherCode >= 61 && current.weatherCode <= 82)) {
    return {
      level: 'warn',
      text: `☂️ Khả năng mưa cao (${maxRain}%) — nhớ mang ô hoặc áo mưa`,
    };
  }
  if (current.tempMaxToday >= 35 || current.uvIndexMax >= 8) {
    return {
      level: 'warn',
      text: `☀️ Nắng nóng / UV cao (${current.uvIndexMax.toFixed(1)}) — chú ý chống nắng & uống đủ nước`,
    };
  }
  if (current.tempMinToday <= 17) {
    return {
      level: 'cold',
      text: `🧥 Trời se lạnh (${Math.round(current.tempMinToday)}°C) — nên mặc thêm áo ấm sáng & tối`,
    };
  }
  return {
    level: 'ok',
    text: '✨ Thời tiết dễ chịu — thuận lợi cho công việc và di chuyển',
  };
}
