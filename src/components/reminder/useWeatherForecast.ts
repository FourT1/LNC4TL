import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSavedWeatherLocation,
  saveWeatherLocation,
  type SavedWeatherLocation,
  type VietnamProvince,
} from '../../data/weather_locations';
import {
  WEATHER_REFRESH_INTERVAL_MS,
  fetchWeatherForLocation,
  getCachedWeather,
  openWindowsLocationSettings,
  resolvePreciseLocation,
  resolveWindowsDefaultLocation,
  type WeatherData,
} from '../../data/weather_service';

export interface WeatherForecastState {
  location: SavedWeatherLocation;
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  locationNotice: string | null;
  needsLocationSettings: boolean;
  isOfflineCache: boolean;
  refreshNow: () => Promise<void>;
  usePreciseLocation: () => Promise<void>;
  useWindowsDefaultLocation: () => Promise<void>;
  openLocationSettings: () => Promise<void>;
  selectProvince: (province: VietnamProvince) => Promise<void>;
}

/**
 * Hook quản lý chu kỳ cập nhật thời tiết gắn với vòng đời đóng/mở Pop-up:
 * - Khi pop-up tắt (`isOpen = false`): dừng hẳn timer, không chạy ngầm.
 * - Khi pop-up mở lại (`isOpen = true`): hiển thị cache ngay và tự động cập nhật dữ liệu mới.
 * - Khi pop-up đang mở: tự động làm mới định kỳ mỗi 30 phút.
 */
export function useWeatherForecast(isOpen: boolean): WeatherForecastState {
  const [location, setLocation] = useState<SavedWeatherLocation>(() => getSavedWeatherLocation());
  const [weather, setWeather] = useState<WeatherData | null>(() => getCachedWeather());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [needsLocationSettings, setNeedsLocationSettings] = useState(false);
  const [isOfflineCache, setIsOfflineCache] = useState(false);

  const reqIdRef = useRef(0);
  const locationRef = useRef(location);
  const weatherRef = useRef(weather);
  const awaitingSettingsActionRef = useRef<'auto' | 'default_location' | null>(null);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  const runUpdate = useCallback(
    async (opts: { forceLocation: boolean; overrideLocation?: SavedWeatherLocation }) => {
      const reqId = ++reqIdRef.current;
      setLoading(true);
      setError(null);

      try {
        let targetLocation = opts.overrideLocation;

        if (!targetLocation) {
          const resolved = await resolvePreciseLocation(opts.forceLocation);
          if (reqId !== reqIdRef.current) return;
          targetLocation = resolved.location;
          setLocation(targetLocation);
          setLocationNotice(resolved.notice);
          setNeedsLocationSettings(resolved.needsLocationSettings);
        } else {
          setLocation(targetLocation);
          setLocationNotice(null);
          setNeedsLocationSettings(false);
        }

        const data = await fetchWeatherForLocation(targetLocation);
        if (reqId !== reqIdRef.current) return;
        setWeather(data);
        setIsOfflineCache(false);
        setError(null);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        console.error('Tải dự báo thời tiết thất bại:', err);
        setError('Không tải được dữ liệu thời tiết mới nhất.');
        setIsOfflineCache(Boolean(weatherRef.current));
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Chỉ chạy khi Pop-up đang mở: mở lại là cập nhật ngay, và đặt chu kỳ 30 phút khi đang mở
  useEffect(() => {
    if (!isOpen) return;

    void runUpdate({ forceLocation: false });

    const timerId = window.setInterval(() => {
      void runUpdate({ forceLocation: true });
    }, WEATHER_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isOpen, runUpdate]);

  /** Dùng chung với nút Làm mới (⟳) trên Header Pop-up */
  const refreshNow = useCallback(async () => {
    await runUpdate({ forceLocation: locationRef.current.mode !== 'manual' });
  }, [runUpdate]);

  /** Chuyển về chế độ tự động định vị qua Windows Location Services */
  const usePreciseLocation = useCallback(async () => {
    const resetAuto: SavedWeatherLocation = {
      ...locationRef.current,
      mode: 'auto',
      source: 'fallback',
      resolvedAt: 0,
    };
    saveWeatherLocation(resetAuto);
    setLocation(resetAuto);
    await runUpdate({ forceLocation: true });
  }, [runUpdate]);

  /**
   * Chuyển sang dùng Windows Default Location:
   * - Nếu đã đặt Default location trên Windows -> cập nhật ngay lập tức.
   * - Nếu chưa đặt -> direct thẳng tới trang Default location trong Windows Settings.
   */
  const useWindowsDefaultLocation = useCallback(async () => {
    const res = await resolveWindowsDefaultLocation();
    if (res.hasDefaultLocation && res.location) {
      await runUpdate({ forceLocation: false, overrideLocation: res.location });
      return;
    }
    awaitingSettingsActionRef.current = 'default_location';
    setNeedsLocationSettings(true);
    setLocationNotice(
      'Bạn chưa đặt Default location trên Windows — hãy chọn "Default location → Set default" trong Windows Settings vừa mở, sau đó quay lại đây.'
    );
    await openWindowsLocationSettings();
  }, [runUpdate]);

  /** Mở thẳng Cài đặt Vị trí Windows; khi người dùng quay lại app sẽ tự kiểm tra lại ngay */
  const openLocationSettings = useCallback(async () => {
    awaitingSettingsActionRef.current =
      locationRef.current.mode === 'default_location' ? 'default_location' : 'auto';
    await openWindowsLocationSettings();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let retryTimer: number | undefined;
    const onWindowFocus = () => {
      const pendingAction = awaitingSettingsActionRef.current;
      if (!pendingAction) return;
      awaitingSettingsActionRef.current = null;
      retryTimer = window.setTimeout(() => {
        if (pendingAction === 'default_location') {
          void (async () => {
            const res = await resolveWindowsDefaultLocation();
            if (res.hasDefaultLocation && res.location) {
              await runUpdate({ forceLocation: false, overrideLocation: res.location });
            }
          })();
        } else {
          void usePreciseLocation();
        }
      }, 400);
    };
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.removeEventListener('focus', onWindowFocus);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [isOpen, runUpdate, usePreciseLocation]);

  /** Chọn thủ công 1 trong 63 tỉnh/thành phố Việt Nam */
  const selectProvince = useCallback(
    async (province: VietnamProvince) => {
      const nextLocation: SavedWeatherLocation = {
        mode: 'manual',
        source: 'manual',
        lat: province.lat,
        lon: province.lon,
        label: province.name,
        provinceId: province.id,
        accuracyMeters: null,
        resolvedAt: Date.now(),
      };
      saveWeatherLocation(nextLocation);
      await runUpdate({ forceLocation: false, overrideLocation: nextLocation });
    },
    [runUpdate]
  );

  return {
    location,
    weather,
    loading,
    error,
    locationNotice,
    needsLocationSettings,
    isOfflineCache,
    refreshNow,
    usePreciseLocation,
    useWindowsDefaultLocation,
    openLocationSettings,
    selectProvince,
  };
}
