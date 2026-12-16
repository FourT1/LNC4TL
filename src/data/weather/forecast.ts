// ============================================================================
// data/weather/forecast.ts — Tải dự báo Open-Meteo, chuẩn hoá dữ liệu & cache ngoại tuyến
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime as isTauri } from '../../core/shared/runtime';
import { pad2 } from '../../core/shared/date_format';
import { haversineKm, type SavedWeatherLocation } from '../weather_locations';
import { buildWeatherAdvice } from './conditions';
import { fetchRemoteText } from './remote_text';
import type { WeatherCurrent, WeatherDailyItem, WeatherData, WeatherDayPart } from './types';

const WEATHER_CACHE_KEY = 'lnc4tl:weather_cache_v2';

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
    shortDateLabel: `${pad2(d)}/${pad2(m)}`,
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
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat.toFixed(2)}&longitude=${location.lon.toFixed(2)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=4`;
    raw = await fetchRemoteText(url);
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

/** Dự báo lưu cách vị trí hiện tại quá mức này (km) thì coi là của nơi khác */
const CACHE_MAX_DISTANCE_KM = 20;

/** Dự báo lưu gần nhất của đúng nơi đang chọn (hiện tức thì hoặc khi mất mạng); nơi khác → null */
export function getCachedWeather(location: SavedWeatherLocation | null): WeatherData | null {
  if (!location) return null;
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as WeatherData;
    const km = haversineKm(data.location.lat, data.location.lon, location.lat, location.lon);
    return km <= CACHE_MAX_DISTANCE_KM ? data : null;
  } catch {
    return null;
  }
}
