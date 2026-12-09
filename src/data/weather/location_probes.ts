// ============================================================================
// data/weather/location_probes.ts — Dò tọa độ thiết bị (Windows Location, Default location, WebView2)
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime as isTauri } from '../../core/shared/runtime';

/** Mở trang Cài đặt Vị trí Windows (Settings -> Privacy & security -> Location) */
export async function openWindowsLocationSettings(): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke('open_windows_location_settings');
  } catch (err) {
    console.error('Không mở được Cài đặt Vị trí Windows:', err);
  }
}

export interface DeviceLocationProbe {
  coords: { lat: number; lon: number; accuracy: number | null; positionSource?: string } | null;
  permissionDenied: boolean;
  hasDefaultLocation: boolean;
  reason?: string;
}

/** Đọc trực tiếp Windows Default Location (`Geolocator::DefaultGeoposition`) */
export async function tryWindowsDefaultLocation(): Promise<{
  lat: number;
  lon: number;
  accuracy: number | null;
} | null> {
  if (!isTauri()) return null;
  try {
    const raw = await invoke<string>('get_windows_default_location');
    const parsed = JSON.parse(raw) as {
      ok?: boolean;
      hasDefaultLocation?: boolean;
      lat?: number;
      lon?: number;
      accuracy?: number | null;
    };
    if (
      parsed.ok &&
      parsed.hasDefaultLocation &&
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lon === 'number' &&
      Number.isFinite(parsed.lon)
    ) {
      return {
        lat: parsed.lat,
        lon: parsed.lon,
        accuracy: typeof parsed.accuracy === 'number' ? parsed.accuracy : 200,
      };
    }
  } catch {
    /* bỏ qua nếu không đọc được */
  }
  return null;
}

/** Tầng 1a: Thử lấy tọa độ chính xác từ Geolocation API của WebView2 / Trình duyệt */
export function tryBrowserGeolocation(): Promise<{ lat: number; lon: number; accuracy: number | null }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Trình duyệt không hỗ trợ Geolocation'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lon: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null,
        });
      },
      (err) => reject(new Error(err.message || 'Không lấy được vị trí WebView2')),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

/** Tầng 1b: Thử lấy tọa độ từ Windows Location Services (WinRT Geolocator -> GeoCoordinateWatcher) */
export async function tryWindowsDeviceLocation(): Promise<DeviceLocationProbe> {
  if (!isTauri()) {
    return { coords: null, permissionDenied: false, hasDefaultLocation: false, reason: 'not_tauri' };
  }
  try {
    const raw = await invoke<string>('get_device_location');
    const parsed = JSON.parse(raw) as {
      ok?: boolean;
      hasDefaultLocation?: boolean;
      lat?: number;
      lon?: number;
      accuracy?: number | null;
      positionSource?: string;
      permissionDenied?: boolean;
      reason?: string;
    };
    if (
      parsed.ok &&
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lon === 'number' &&
      Number.isFinite(parsed.lon)
    ) {
      return {
        coords: {
          lat: parsed.lat,
          lon: parsed.lon,
          accuracy: typeof parsed.accuracy === 'number' ? parsed.accuracy : null,
          positionSource: parsed.positionSource,
        },
        permissionDenied: false,
        hasDefaultLocation: Boolean(parsed.hasDefaultLocation),
      };
    }
    return {
      coords: null,
      permissionDenied: Boolean(parsed.permissionDenied),
      hasDefaultLocation: Boolean(parsed.hasDefaultLocation),
      reason: parsed.reason,
    };
  } catch {
    return { coords: null, permissionDenied: false, hasDefaultLocation: false, reason: 'invoke_error' };
  }
}
