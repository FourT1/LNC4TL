// ============================================================================
// data/weather/location_resolver.ts — Xác định vị trí dự báo: GPS của máy hoặc tỉnh tự chọn.
// Không đoán theo IP, không có nơi mặc định.
// ============================================================================

import {
  getSavedWeatherLocation,
  roundCoord,
  type SavedWeatherLocation,
} from '../weather_locations';
import { reverseGeocodeLabel } from './geocoding';
import { readGps, type GpsIssue } from './location_probes';
import { WEATHER_REFRESH_INTERVAL_MS } from './types';

export interface ResolvedWeatherLocation {
  /** `null` = chưa có vị trí nào → mời bật vị trí hoặc chọn tỉnh */
  location: SavedWeatherLocation | null;
  issue: GpsIssue | null;
}

/** Đọc GPS rồi tra tên nơi. Không tự lưu: nơi gọi lưu khi kết quả còn hiệu lực. */
async function locateByGps(ask: boolean): Promise<ResolvedWeatherLocation> {
  const gps = await readGps(ask);
  if (!gps.ok) return { location: null, issue: gps.issue };
  const lat = roundCoord(gps.lat);
  const lon = roundCoord(gps.lon);
  const label = await reverseGeocodeLabel(lat, lon);
  return {
    location: { mode: 'auto', source: 'gps', lat, lon, label, resolvedAt: Date.now() },
    issue: null,
  };
}

/** Người dùng bấm "Bật vị trí": được phép hỏi quyền. Lỗi thì giữ vị trí đang dùng. */
export async function requestGpsLocation(): Promise<ResolvedWeatherLocation> {
  const res = await locateByGps(true);
  return res.location ? res : { location: getSavedWeatherLocation(), issue: res.issue };
}

/**
 * Vị trí cho một lần cập nhật dự báo (không bao giờ hỏi quyền):
 * - Tỉnh tự chọn: dùng nguyên.
 * - GPS đã lưu chưa quá 30 phút: dùng lại, trừ khi `force`.
 * - Còn lại: đọc GPS; không được thì dùng vị trí đã lưu gần nhất.
 */
export async function resolveWeatherLocation(force: boolean): Promise<ResolvedWeatherLocation> {
  const saved = getSavedWeatherLocation();
  if (saved?.mode === 'manual') return { location: saved, issue: null };
  if (saved && !force && Date.now() - saved.resolvedAt < WEATHER_REFRESH_INTERVAL_MS) {
    return { location: saved, issue: null };
  }
  const res = await locateByGps(false);
  if (res.location) return res;
  // Chưa từng bật vị trí: chỉ hiện lời mời, không báo lỗi
  return { location: saved, issue: saved ? res.issue : null };
}
