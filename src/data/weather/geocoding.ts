// ============================================================================
// data/weather/geocoding.ts — Tra tên địa phương từ tọa độ
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime as isTauri } from '../../core/shared/runtime';
import { findNearestVietnamPlace, normalizeSearchText, placeLabel } from '../weather_locations';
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
  return placeLabel(findNearestVietnamPlace(lat, lon));
}

/** Tra cứu tên Quận/Huyện & Tỉnh/TP tiếng Việt từ tọa độ (đã làm tròn ~1 km) */
export async function reverseGeocodeLabel(lat: number, lon: number): Promise<string> {
  try {
    let raw: string;
    if (isTauri()) {
      raw = await invoke<string>('reverse_geocode_location', { lat, lon });
    } else {
      raw = await fetchRemoteText(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&localityLanguage=vi`
      );
    }
    const json = JSON.parse(raw) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
    };
    return formatPlaceLabel([json.locality, json.city, json.principalSubdivision], lat, lon);
  } catch {
    return placeLabel(findNearestVietnamPlace(lat, lon));
  }
}
