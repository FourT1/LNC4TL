// ============================================================================
// data/weather/types.ts — Kiểu dữ liệu thời tiết & chu kỳ cập nhật
// ============================================================================

import type { SavedWeatherLocation } from '../weather_locations';

/** Chu kỳ tự động cập nhật thời tiết khi pop-up đang mở: 30 phút */
export const WEATHER_REFRESH_INTERVAL_MS = 30 * 60 * 1000;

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
