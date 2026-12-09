// ============================================================================
// data/weather/geocoding.ts — Tra tên địa phương từ tọa độ & ước lượng vị trí theo IP
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime as isTauri } from '../../core/shared/runtime';
import { findNearestVietnamProvince, normalizeSearchText } from '../weather_locations';
import { fetchRemoteText } from './remote_text';

/** Rút gọn tên địa phương tiếng Việt (ví dụ: "Cầu Giấy, Hà Nội") */
function formatPlaceLabel(parts: Array<string | undefined>, lat: number, lon: number): string {
  const cleaned: string[] = [];
  for (const raw of parts) {
    const p = (raw ?? '')
      .replace(/^(Thành phố|Tỉnh)\s+/i, '')
      .trim();
    if (!p) continue;
    const norm = normalizeSearchText(p);
    if (!cleaned.some((x) => normalizeSearchText(x) === norm || normalizeSearchText(x).includes(norm) || norm.includes(normalizeSearchText(x)))) {
      cleaned.push(p);
    }
  }
  if (cleaned.length > 0) {
    return cleaned.slice(0, 2).join(', ');
  }
  return findNearestVietnamProvince(lat, lon).name;
}

/** Tra cứu tên Quận/Huyện & Tỉnh/TP tiếng Việt từ tọa độ chính xác */
export async function reverseGeocodeLabel(lat: number, lon: number): Promise<string> {
  try {
    let raw: string;
    if (isTauri()) {
      raw = await invoke<string>('reverse_geocode_location', { lat, lon });
    } else {
      raw = await fetchRemoteText(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&localityLanguage=vi`
      );
    }
    const json = JSON.parse(raw) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
    };
    return formatPlaceLabel([json.locality, json.city, json.principalSubdivision], lat, lon);
  } catch {
    return findNearestVietnamProvince(lat, lon).name;
  }
}

/** Tầng 2: Fallback ước lượng vị trí theo IP khi thiết bị tắt Location Services */
export async function tryIpLocation(): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    let raw: string;
    if (isTauri()) {
      raw = await invoke<string>('fetch_ip_location');
    } else {
      raw = await fetchRemoteText('https://ipwho.is/');
    }
    const json = JSON.parse(raw) as {
      success?: boolean;
      latitude?: number | string;
      longitude?: number | string;
      city?: string;
      region?: string;
    };
    if (json.success === false) return null;
    const lat = Number(json.latitude);
    const lon = Number(json.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const label = formatPlaceLabel([json.city, json.region], lat, lon);
    return { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)), label };
  } catch {
    return null;
  }
}
