import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSavedWeatherLocation,
  placeLabel,
  saveWeatherLocation,
  type SavedWeatherLocation,
  type VietnamPlace,
} from '../../data/weather_locations';
import {
  WEATHER_REFRESH_INTERVAL_MS,
  fetchWeatherForLocation,
  getCachedWeather,
  openSettingsForIssue,
  requestGpsLocation,
  resolveWeatherLocation,
  type GpsIssue,
  type ResolvedWeatherLocation,
  type WeatherData,
} from '../../data/weather_service';

export interface WeatherForecastState {
  /** `null` = chưa bật vị trí và chưa chọn tỉnh */
  location: SavedWeatherLocation | null;
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  locationIssue: GpsIssue | null;
  isOfflineCache: boolean;
  refreshNow: () => Promise<void>;
  /** Trả về lỗi GPS nếu không lấy được vị trí, null nếu thành công */
  requestGps: () => Promise<GpsIssue | null>;
  openLocationSettings: () => void;
  selectPlace: (place: VietnamPlace) => Promise<void>;
}

/**
 * Hook quản lý chu kỳ cập nhật thời tiết gắn với vòng đời đóng/mở Pop-up:
 * - Khi pop-up tắt (`isOpen = false`): dừng hẳn timer, không chạy ngầm.
 * - Khi pop-up mở lại (`isOpen = true`): hiển thị cache ngay và tự động cập nhật dữ liệu mới.
 * - Khi pop-up đang mở: tự động làm mới định kỳ mỗi 30 phút.
 */
export function useWeatherForecast(isOpen: boolean): WeatherForecastState {
  const [location, setLocation] = useState<SavedWeatherLocation | null>(() => getSavedWeatherLocation());
  const [weather, setWeather] = useState<WeatherData | null>(() => getCachedWeather(location));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationIssue, setLocationIssue] = useState<GpsIssue | null>(null);
  const [isOfflineCache, setIsOfflineCache] = useState(false);

  // Mỗi lần cập nhật có một số thứ tự; kết quả của lần cũ bị bỏ qua
  const reqIdRef = useRef(0);
  const awaitingSettingsRef = useRef(false);

  const runUpdate = useCallback(
    async (locate: () => Promise<ResolvedWeatherLocation>): Promise<GpsIssue | null> => {
      const reqId = ++reqIdRef.current;
      const isStale = () => reqId !== reqIdRef.current;
      setLoading(true);
      setError(null);
      let cached: WeatherData | null = null;

      try {
        const { location: target, issue } = await locate();
        if (isStale()) return null;
        setLocation(target);
        setLocationIssue(issue);
        cached = getCachedWeather(target);
        setWeather(cached);
        if (!target) return issue;
        saveWeatherLocation(target);

        const data = await fetchWeatherForLocation(target);
        if (isStale()) return null;
        setWeather(data);
        setIsOfflineCache(false);
        return issue;
      } catch (err) {
        if (isStale()) return null;
        console.error('Tải dự báo thời tiết thất bại:', err);
        setError('Không tải được dự báo thời tiết.');
        setIsOfflineCache(Boolean(cached));
        return null;
      } finally {
        if (!isStale()) setLoading(false);
      }
    },
    []
  );

  // Chỉ chạy khi Pop-up đang mở: mở lại là cập nhật ngay, và đặt chu kỳ 30 phút khi đang mở
  useEffect(() => {
    if (!isOpen) return;
    void runUpdate(() => resolveWeatherLocation(false));
    const timerId = window.setInterval(() => {
      void runUpdate(() => resolveWeatherLocation(true));
    }, WEATHER_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timerId);
  }, [isOpen, runUpdate]);

  const refreshNow = useCallback(async () => {
    await runUpdate(() => resolveWeatherLocation(true));
  }, [runUpdate]);

  const requestGps = useCallback(() => runUpdate(requestGpsLocation), [runUpdate]);

  const openLocationSettings = useCallback(() => {
    if (locationIssue) awaitingSettingsRef.current = openSettingsForIssue(locationIssue);
  }, [locationIssue]);

  // Quay lại app từ trang Cài đặt → thử lại GPS ngay
  useEffect(() => {
    if (!isOpen) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !awaitingSettingsRef.current) return;
      awaitingSettingsRef.current = false;
      void requestGps();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [isOpen, requestGps]);

  const selectPlace = useCallback(
    async (place: VietnamPlace) => {
      const next: SavedWeatherLocation = {
        mode: 'manual',
        source: 'manual',
        lat: place.lat,
        lon: place.lon,
        label: placeLabel(place),
        provinceId: place.id,
        resolvedAt: Date.now(),
      };
      await runUpdate(async () => ({ location: next, issue: null }));
    },
    [runUpdate]
  );

  return {
    location,
    weather,
    loading,
    error,
    locationIssue,
    isOfflineCache,
    refreshNow,
    requestGps,
    openLocationSettings,
    selectPlace,
  };
}
