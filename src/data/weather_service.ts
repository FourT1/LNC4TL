// ============================================================================
// weather_service.ts — Dịch vụ định vị chính xác 3 tầng & tải dự báo thời tiết
// từ Open-Meteo (miễn phí, không cần API key), hỗ trợ chu kỳ cập nhật 30 phút
// và cache ngoại tuyến.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import {
  findNearestVietnamProvince,
  getDefaultFallbackLocation,
  getSavedWeatherLocation,
  normalizeSearchText,
  saveWeatherLocation,
  type SavedWeatherLocation,
} from './weather_locations';

/** Chu kỳ tự động cập nhật thời tiết khi pop-up đang mở: 30 phút */
export const WEATHER_REFRESH_INTERVAL_MS = 30 * 60 * 1000;

const WEATHER_CACHE_KEY = 'lnc4tl:weather_cache_v2';

export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm'
  | 'snow';

export interface WeatherConditionInfo {
  label: string;
  icon: WeatherIconKind;
}

export interface WeatherCurrent {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  weatherCode: number;
  isDay: boolean;
  uvIndexMax: number;
  rainChanceToday: number;
  tempMinToday: number;
  tempMaxToday: number;
}

export interface WeatherDayPart {
  label: 'Sáng' | 'Trưa' | 'Chiều' | 'Tối';
  hourLabel: '07h' | '12h' | '17h' | '21h';
  temperature: number;
  weatherCode: number;
  rainChance: number;
  isDay: boolean;
}

export interface WeatherDailyItem {
  date: string;
  weekdayLabel: string;
  shortDateLabel: string;
  weatherCode: number;
  tempMin: number;
  tempMax: number;
  rainChanceMax: number;
}

export interface WeatherAdvice {
  level: 'ok' | 'cold' | 'warn' | 'alert';
  text: string;
}

export interface WeatherData {
  location: SavedWeatherLocation;
  fetchedAt: string;
  current: WeatherCurrent;
  dayParts: WeatherDayPart[];
  upcomingDays: WeatherDailyItem[];
  advice: WeatherAdvice;
}

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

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

/** Mở trang Cài đặt Vị trí Windows (Settings -> Privacy & security -> Location) */
export async function openWindowsLocationSettings(): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke('open_windows_location_settings');
  } catch (err) {
    console.error('Không mở được Cài đặt Vị trí Windows:', err);
  }
}

interface DeviceLocationProbe {
  coords: { lat: number; lon: number; accuracy: number | null; positionSource?: string } | null;
  permissionDenied: boolean;
  hasDefaultLocation: boolean;
  reason?: string;
}

/** Đọc trực tiếp Windows Default Location (`Geolocator::DefaultGeoposition`) */
async function tryWindowsDefaultLocation(): Promise<{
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

/** Tầng 1a: Thử lấy tọa độ chính xác từ Geolocation API của WebView2 / Trình duyệt */
function tryBrowserGeolocation(): Promise<{ lat: number; lon: number; accuracy: number | null }> {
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
async function tryWindowsDeviceLocation(): Promise<DeviceLocationProbe> {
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
async function reverseGeocodeLabel(lat: number, lon: number): Promise<string> {
  try {
    let raw: string;
    if (isTauri()) {
      raw = await invoke<string>('reverse_geocode_location', { lat, lon });
    } else {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&localityLanguage=vi`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      raw = await res.text();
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
async function tryIpLocation(): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    let raw: string;
    if (isTauri()) {
      raw = await invoke<string>('fetch_ip_location');
    } else {
      const res = await fetch('https://ipwho.is/');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      raw = await res.text();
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

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation_probability?: number[];
    weather_code?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
    uv_index_max?: number[];
  };
}

const WEEKDAY_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function formatWeekdayVi(isoDate: string): { weekdayLabel: string; shortDateLabel: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return { weekdayLabel: isoDate, shortDateLabel: isoDate };
  const dt = new Date(y, m - 1, d);
  return {
    weekdayLabel: WEEKDAY_VI[dt.getDay()] ?? isoDate,
    shortDateLabel: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
  };
}

const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : fallback;

/** Tải dự báo thời tiết từ Open-Meteo theo đúng tọa độ và lưu cache ngoại tuyến */
export async function fetchWeatherForLocation(location: SavedWeatherLocation): Promise<WeatherData> {
  let raw: string;
  if (isTauri()) {
    raw = await invoke<string>('fetch_weather', { lat: location.lat, lon: location.lon });
  } else {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat.toFixed(4)}&longitude=${location.lon.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=4`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    raw = await res.text();
  }

  const json = JSON.parse(raw) as OpenMeteoResponse;
  if (!json.current || !json.daily || !json.daily.time?.length) {
    throw new Error('Dữ liệu thời tiết trả về không hợp lệ');
  }

  const todayIso = json.daily.time[0];
  const current: WeatherCurrent = {
    temperature: Math.round(num(json.current.temperature_2m)),
    apparentTemperature: Math.round(num(json.current.apparent_temperature, num(json.current.temperature_2m))),
    humidity: Math.round(num(json.current.relative_humidity_2m)),
    windSpeed: Math.round(num(json.current.wind_speed_10m)),
    precipitation: num(json.current.precipitation),
    weatherCode: Math.round(num(json.current.weather_code)),
    isDay: num(json.current.is_day, 1) === 1,
    uvIndexMax: num(json.daily.uv_index_max?.[0]),
    rainChanceToday: Math.round(num(json.daily.precipitation_probability_max?.[0])),
    tempMinToday: Math.round(num(json.daily.temperature_2m_min?.[0], num(json.current.temperature_2m))),
    tempMaxToday: Math.round(num(json.daily.temperature_2m_max?.[0], num(json.current.temperature_2m))),
  };

  // Trích xuất 4 khung giờ chuẩn trong ngày: Sáng 07h, Trưa 12h, Chiều 17h, Tối 21h
  const hourlyTimes = json.hourly?.time ?? [];
  const slotDefs: Array<{ label: WeatherDayPart['label']; hourLabel: WeatherDayPart['hourLabel']; hh: string; isDay: boolean; fallbackIdx: number }> = [
    { label: 'Sáng', hourLabel: '07h', hh: '07:00', isDay: true, fallbackIdx: 7 },
    { label: 'Trưa', hourLabel: '12h', hh: '12:00', isDay: true, fallbackIdx: 12 },
    { label: 'Chiều', hourLabel: '17h', hh: '17:00', isDay: true, fallbackIdx: 17 },
    { label: 'Tối', hourLabel: '21h', hh: '21:00', isDay: false, fallbackIdx: 21 },
  ];

  const dayParts: WeatherDayPart[] = slotDefs.map((slot) => {
    const targetIso = `${todayIso}T${slot.hh}`;
    let idx = hourlyTimes.indexOf(targetIso);
    if (idx < 0) idx = Math.min(slot.fallbackIdx, Math.max(0, hourlyTimes.length - 1));
    return {
      label: slot.label,
      hourLabel: slot.hourLabel,
      temperature: Math.round(num(json.hourly?.temperature_2m?.[idx], current.temperature)),
      weatherCode: Math.round(num(json.hourly?.weather_code?.[idx], current.weatherCode)),
      rainChance: Math.round(num(json.hourly?.precipitation_probability?.[idx])),
      isDay: slot.isDay,
    };
  });

  // Trích xuất 3 ngày kế tiếp (bỏ qua index 0 là hôm nay)
  const upcomingDays: WeatherDailyItem[] = (json.daily.time ?? []).slice(1, 4).map((dateStr, offset) => {
    const idx = offset + 1;
    const { weekdayLabel, shortDateLabel } = formatWeekdayVi(dateStr);
    return {
      date: dateStr,
      weekdayLabel,
      shortDateLabel,
      weatherCode: Math.round(num(json.daily?.weather_code?.[idx], current.weatherCode)),
      tempMin: Math.round(num(json.daily?.temperature_2m_min?.[idx], current.tempMinToday)),
      tempMax: Math.round(num(json.daily?.temperature_2m_max?.[idx], current.tempMaxToday)),
      rainChanceMax: Math.round(num(json.daily?.precipitation_probability_max?.[idx])),
    };
  });

  const data: WeatherData = {
    location,
    fetchedAt: new Date().toISOString(),
    current,
    dayParts,
    upcomingDays,
    advice: buildWeatherAdvice(current, dayParts),
  };

  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(data));
  } catch {
    /* bỏ qua lỗi bộ nhớ localStorage */
  }
  return data;
}

/** Đọc dữ liệu thời tiết lưu gần nhất (hiển thị tức thì hoặc dùng khi mất mạng) */
export function getCachedWeather(): WeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as WeatherData) : null;
  } catch {
    return null;
  }
}
