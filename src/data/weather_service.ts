// ============================================================================
// weather_service.ts — Vị trí dự báo (GPS hoặc tỉnh tự chọn) & tải dự báo thời tiết
// từ Open-Meteo (miễn phí, không cần API key), hỗ trợ chu kỳ cập nhật 30 phút
// và cache ngoại tuyến.
//
// Entry giữ tương thích: phần thân đã tách sang `data/weather/*` (types, conditions,
// location_probes, geocoding, location_resolver, forecast). Không thêm logic tại đây.
// ============================================================================

export { WEATHER_REFRESH_INTERVAL_MS } from './weather/types';
export type {
  WeatherAdvice,
  WeatherConditionInfo,
  WeatherCurrent,
  WeatherDailyItem,
  WeatherData,
  WeatherDayPart,
  WeatherIconKind,
} from './weather/types';
export { buildWeatherAdvice, describeWmoCode } from './weather/conditions';
export { isGpsSupported, openSettingsForIssue } from './weather/location_probes';
export type { GpsIssue } from './weather/location_probes';
export { requestGpsLocation, resolveWeatherLocation } from './weather/location_resolver';
export type { ResolvedWeatherLocation } from './weather/location_resolver';
export { fetchWeatherForLocation, getCachedWeather } from './weather/forecast';
