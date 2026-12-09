// ============================================================================
// data/weather/location_resolver.ts — Xác định vị trí dự báo theo 3 tầng (thiết bị → IP → dự phòng)
// ============================================================================

import { isTauriRuntime as isTauri } from '../../core/shared/runtime';
import {
  getDefaultFallbackLocation,
  getSavedWeatherLocation,
  saveWeatherLocation,
  type SavedWeatherLocation,
} from '../weather_locations';
import { reverseGeocodeLabel, tryIpLocation } from './geocoding';
import { tryBrowserGeolocation, tryWindowsDefaultLocation, tryWindowsDeviceLocation } from './location_probes';
import { WEATHER_REFRESH_INTERVAL_MS } from './types';

/**
 * Lấy vị trí theo Windows Default Location (Settings -> Location -> Default location).
 * Trả `hasDefaultLocation: false` nếu người dùng chưa thiết lập trên Windows.
 */
export async function resolveWindowsDefaultLocation(): Promise<{
  location: SavedWeatherLocation | null;
  hasDefaultLocation: boolean;
}> {
  const defCoords = await tryWindowsDefaultLocation();
  if (!defCoords) {
    return { location: null, hasDefaultLocation: false };
  }
  const label = await reverseGeocodeLabel(defCoords.lat, defCoords.lon);
  const resolved: SavedWeatherLocation = {
    mode: 'default_location',
    source: 'default_location',
    lat: defCoords.lat,
    lon: defCoords.lon,
    label,
    accuracyMeters: defCoords.accuracy,
    resolvedAt: Date.now(),
  };
  saveWeatherLocation(resolved);
  return { location: resolved, hasDefaultLocation: true };
}

export interface ResolveLocationResult {
  location: SavedWeatherLocation;
  notice: string | null;
  needsLocationSettings: boolean;
}

/**
 * Xác định vị trí dùng để dự báo thời tiết:
 * - `manual`: dùng nguyên tỉnh/thành đã chọn.
 * - `default_location`: đọc trực tiếp Windows Default Location; nếu chưa đặt trả cờ nhắc mở Windows Settings.
 * - `auto` (mặc định lần đầu): dùng Windows Location Services (WinRT Geolocator), phân biệt rõ nguồn
 *   `Default` / `GPS` / `IPAddress`, và nhắc người dùng chuyển sang Default location nếu bị ước lượng theo IP.
 */
export async function resolvePreciseLocation(force = false): Promise<ResolveLocationResult> {
  const saved = getSavedWeatherLocation();

  if (saved.mode === 'manual' && !force) {
    return { location: saved, notice: null, needsLocationSettings: false };
  }

  if (saved.mode === 'default_location') {
    const defRes = await resolveWindowsDefaultLocation();
    if (defRes.hasDefaultLocation && defRes.location) {
      return { location: defRes.location, notice: null, needsLocationSettings: false };
    }
    const fallback = saved.resolvedAt > 0 ? saved : getDefaultFallbackLocation();
    return {
      location: { ...fallback, mode: 'default_location' },
      notice:
        'Windows chưa thiết lập Default location — bấm "Mở Default location trên Windows" để chọn đúng vị trí.',
      needsLocationSettings: isTauri(),
    };
  }

  if (
    !force &&
    saved.mode === 'auto' &&
    saved.source !== 'fallback' &&
    Date.now() - saved.resolvedAt < WEATHER_REFRESH_INTERVAL_MS
  ) {
    const isIp = saved.source === 'ip';
    return {
      location: saved,
      notice: isIp
        ? 'Đang ước lượng tạm theo IP (có thể chưa chính xác) — nếu vị trí chưa đúng, hãy bấm "Dùng Default location".'
        : null,
      needsLocationSettings: isIp && isTauri(),
    };
  }

  let permissionDenied = false;

  // Tầng 1a (trên Windows Tauri): Dùng Windows Location Services (WinRT Geolocator)
  if (isTauri()) {
    const winProbe = await tryWindowsDeviceLocation();
    permissionDenied = winProbe.permissionDenied;
    if (winProbe.coords) {
      const srcRaw = (winProbe.coords.positionSource ?? '').toLowerCase();
      const isIpSource = srcRaw === 'ipaddress';
      const isDefaultSource = srcRaw === 'default';
      const source: SavedWeatherLocation['source'] = isDefaultSource
        ? 'default_location'
        : isIpSource
          ? 'ip'
          : 'windows';
      const label = await reverseGeocodeLabel(winProbe.coords.lat, winProbe.coords.lon);
      const resolved: SavedWeatherLocation = {
        mode: 'auto',
        source,
        lat: winProbe.coords.lat,
        lon: winProbe.coords.lon,
        label,
        accuracyMeters: winProbe.coords.accuracy,
        resolvedAt: Date.now(),
      };
      saveWeatherLocation(resolved);
      return {
        location: resolved,
        notice: isIpSource
          ? 'Windows đang ước lượng theo IP (có thể chưa chính xác) — nếu vị trí chưa đúng, hãy bấm "Dùng Default location".'
          : null,
        needsLocationSettings: isIpSource,
      };
    }
  }

  // Tầng 1b: WebView2 / Browser Geolocation (chạy khi không bị Windows chặn quyền)
  if (!permissionDenied) {
    try {
      const geo = await tryBrowserGeolocation();
      const label = await reverseGeocodeLabel(geo.lat, geo.lon);
      const resolved: SavedWeatherLocation = {
        mode: 'auto',
        source: 'gps',
        lat: geo.lat,
        lon: geo.lon,
        label,
        accuracyMeters: geo.accuracy,
        resolvedAt: Date.now(),
      };
      saveWeatherLocation(resolved);
      return { location: resolved, notice: null, needsLocationSettings: false };
    } catch {
      /* chuyển tiếp sang fallback IP */
    }
  }

  // Tầng 2: Ước lượng theo IP mạng
  const ipLoc = await tryIpLocation();
  if (ipLoc) {
    const resolved: SavedWeatherLocation = {
      mode: 'auto',
      source: 'ip',
      lat: ipLoc.lat,
      lon: ipLoc.lon,
      label: ipLoc.label,
      accuracyMeters: null,
      resolvedAt: Date.now(),
    };
    saveWeatherLocation(resolved);
    return {
      location: resolved,
      notice: permissionDenied
        ? 'Windows chưa cấp quyền vị trí (đang ước lượng tạm theo IP) — hãy bấm "Dùng Default location" nếu chưa chính xác.'
        : 'Đang ước lượng tạm theo IP (có thể chưa chính xác) — nếu vị trí chưa đúng, hãy bấm "Dùng Default location".',
      needsLocationSettings: isTauri(),
    };
  }

  // Tầng 3: Fallback vị trí lưu cũ hoặc Hà Nội
  const fallback = saved.resolvedAt > 0 ? saved : getDefaultFallbackLocation();
  return {
    location: fallback,
    notice: 'Không truy cập được dịch vụ vị trí — đang dùng vị trí dự phòng hoặc bấm "Dùng Default location".',
    needsLocationSettings: isTauri(),
  };
}
