import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  Moon,
  Pin,
  Search,
  Settings,
  Snowflake,
  Sun,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  searchVietnamProvinces,
  type SavedWeatherLocation,
  type VietnamProvince,
  type WeatherRegion,
} from '../../data/weather_locations';
import {
  describeWmoCode,
  type WeatherAdvice,
  type WeatherData,
} from '../../data/weather_service';
import { isAndroidRuntime } from '../../core/shared/runtime';

interface WeatherForecastCardProps {
  location: SavedWeatherLocation;
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  locationNotice: string | null;
  needsLocationSettings: boolean;
  isOfflineCache: boolean;
  onSelectProvince: (province: VietnamProvince) => void;
  onUsePreciseLocation: () => void;
  onUseDefaultLocation: () => void;
  onOpenLocationSettings: () => void;
}

const REGIONS: WeatherRegion[] = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];

function renderWeatherIcon(code: number, isDay: boolean, className = 'w-6 h-6') {
  const { icon } = describeWmoCode(code, isDay);
  switch (icon) {
    case 'sun':
      return <Sun className={`${className} text-accent-fg`} strokeWidth={1.5} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-700`} strokeWidth={1.5} />;
    case 'partly-cloudy-day':
      return <CloudSun className={`${className} text-accent-fg`} strokeWidth={1.5} />;
    case 'partly-cloudy-night':
      return <CloudMoon className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'fog':
      return <CloudFog className={`${className} text-ink-soft`} strokeWidth={1.5} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-700`} strokeWidth={1.5} />;
    case 'storm':
      return <CloudLightning className={`${className} text-rose-700`} strokeWidth={1.5} />;
    case 'snow':
      return <Snowflake className={`${className} text-cyan-700`} strokeWidth={1.5} />;
    case 'cloud':
    default:
      return <Cloud className={`${className} text-ink-soft`} strokeWidth={1.5} />;
  }
}

function getAdviceStyle(level: WeatherAdvice['level']): string {
  switch (level) {
    case 'alert':
      return 'bg-rose-600/20 text-rose-700 border-rose-600/50';
    case 'warn':
      return 'bg-accent/20 text-accent-fg border-accent/45';
    case 'cold':
      return 'bg-sky-600/20 text-sky-700 border-sky-600/45';
    case 'ok':
    default:
      return 'bg-emerald-600/20 text-emerald-700 border-emerald-600/45';
  }
}

const WeatherForecastCard: React.FC<WeatherForecastCardProps> = ({
  location,
  weather,
  loading,
  error,
  locationNotice,
  needsLocationSettings,
  isOfflineCache,
  onSelectProvince,
  onUsePreciseLocation,
  onUseDefaultLocation,
  onOpenLocationSettings,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    // Điện thoại: không tự bật bàn phím, người dùng chạm vào ô mới mở
    const focusTimer = window.setTimeout(() => {
      if (!isAndroidRuntime()) searchInputRef.current?.focus();
    }, 20);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.clearTimeout(focusTimer);
    };
  }, [dropdownOpen]);

  const filteredProvinces = useMemo(
    () => searchVietnamProvinces(searchQuery),
    [searchQuery]
  );

  const isDefaultSource = location.source === 'default_location';
  const isPreciseSource =
    location.mode === 'auto' && (location.source === 'gps' || location.source === 'windows');
  const isIpSource = location.mode === 'auto' && location.source === 'ip';

  const cachedTimeLabel = useMemo(() => {
    if (!weather?.fetchedAt) return '';
    return new Date(weather.fetchedAt).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [weather?.fetchedAt]);

  const tempScale = useMemo(() => {
    if (!weather) return { min: 15, span: 20 };
    const temps = [
      weather.current.tempMinToday,
      weather.current.tempMaxToday,
      ...weather.upcomingDays.flatMap((d) => [d.tempMin, d.tempMax]),
    ];
    const min = Math.min(...temps);
    const max = Math.max(...temps);
    return { min, span: Math.max(1, max - min) };
  }, [weather]);

  const currentDesc = weather
    ? describeWmoCode(weather.current.weatherCode, weather.current.isDay).label
    : '';

  return (
    <section className="rounded-xl max-md:rounded-[18px] p-3.5 sm:p-4 bg-gradient-to-br from-sky-100/45 via-paper-rail/80 to-indigo-100/40 border border-sky-600/35 shadow-lg space-y-3.5 relative min-w-0">
      {/* Hàng tiêu đề: Tên khối + Chọn vị trí (mặc định chính xác) + Badge khuyến nghị */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/90 pb-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-sky-600/15 border border-sky-600/30 flex items-center justify-center text-sky-700 shrink-0">
              <CloudSun className="w-4 h-4" strokeWidth={1.5} />
            </span>
            <h3 className="text-xs md:text-sm font-bold uppercase tracking-wider text-sky-700">
              Dự Báo Thời Tiết Hôm Nay
            </h3>
          </div>

          {/* Bộ chọn vị trí chính xác hoặc 63 tỉnh/thành */}
          <div className="relative max-w-full" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((open) => !open)}
              className="min-h-[44px] md:min-h-0 max-w-full inline-flex items-center gap-1.5 px-2.5 py-1.5 md:py-1 rounded-lg bg-paper-rail/90 hover:bg-paper-sunk border border-sky-600/35 hover:border-sky-600/60 text-xs font-semibold text-ink transition-colors focus-ring"
              title="Đổi vị trí dự báo thời tiết"
            >
              <MapPin className="w-3.5 h-3.5 text-accent-fg shrink-0" strokeWidth={1.5} />
              <span className="truncate py-[0.08em]">{location.label}</span>
              {isDefaultSource && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 text-emerald-700 border border-emerald-600/35 text-[11px] md:text-[10px] font-bold shrink-0">
                  Mặc định
                </span>
              )}
              {isPreciseSource && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 text-emerald-700 border border-emerald-600/35 text-[11px] md:text-[10px] font-bold shrink-0">
                  GPS
                </span>
              )}
              {isIpSource && (
                <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent-fg border border-accent/35 text-[11px] md:text-[10px] font-bold shrink-0">
                  ~ IP
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-ink-soft shrink-0" strokeWidth={1.5} />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-paper-rail border border-line shadow-2xl z-30 overflow-hidden">
                <div className="p-2 border-b border-line bg-paper-rail/70 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onUsePreciseLocation();
                    }}
                    className={`w-full min-h-[44px] md:min-h-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      location.mode === 'auto'
                        ? 'bg-emerald-600/15 text-emerald-700 border-emerald-600/40'
                        : 'bg-paper-rail text-sky-700 border-sky-600/35 hover:bg-sky-600/10'
                    }`}
                  >
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate py-[0.08em]">Tự động (Windows Location)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onUseDefaultLocation();
                    }}
                    className={`w-full min-h-[44px] md:min-h-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      location.mode === 'default_location'
                        ? 'bg-emerald-600/15 text-emerald-700 border-emerald-600/40'
                        : 'bg-paper-rail text-accent-fg border-accent/35 hover:bg-accent/10'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate py-[0.08em]">Dùng Windows Default Location</span>
                  </button>

                  {(location.mode === 'default_location' || needsLocationSettings) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onOpenLocationSettings();
                      }}
                      className="w-full min-h-[44px] md:min-h-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-paper-rail text-ink-soft border border-line hover:text-accent-fg hover:border-accent/40 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 shrink-0 text-accent-fg" strokeWidth={1.5} />
                      <span className="truncate py-[0.08em]">Đặt / đổi Default location trên Windows</span>
                    </button>
                  )}

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm 63 tỉnh/TP (gõ không dấu: hcm, da lat...)"
                      className="w-full min-h-[44px] md:min-h-0 pl-8 pr-2.5 py-1.5 rounded-lg bg-paper-rail border border-line text-base md:text-xs text-ink placeholder-ink-mute focus:outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto p-1.5 space-y-1 text-xs">
                  {filteredProvinces.length === 0 ? (
                    <div className="px-3 py-4 text-center text-ink-soft">
                      Không tìm thấy tỉnh/thành phù hợp.
                    </div>
                  ) : (
                    REGIONS.map((region) => {
                      const items = filteredProvinces.filter((p) => p.region === region);
                      if (items.length === 0) return null;
                      return (
                        <div key={region}>
                          <div className="px-2 pt-1.5 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                            {region}
                          </div>
                          {items.map((province) => {
                            const selected =
                              location.mode === 'manual' && location.provinceId === province.id;
                            return (
                              <button
                                key={province.id}
                                type="button"
                                onClick={() => {
                                  setDropdownOpen(false);
                                  setSearchQuery('');
                                  onSelectProvince(province);
                                }}
                                className={`w-full min-h-[44px] md:min-h-0 flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                                  selected
                                    ? 'bg-sky-600/20 text-sky-700 border border-sky-600/40 font-semibold'
                                    : 'text-ink hover:bg-paper-sunk border border-transparent'
                                }`}
                              >
                                <span>{province.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Badge khuyến nghị thông minh */}
        {loading && !weather ? (
          <div className="px-3 py-1 rounded-full text-xs font-medium border bg-paper-sunk/80 text-ink-soft border-line animate-pulse">
            Đang đồng bộ thời tiết…
          </div>
        ) : weather ? (
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${getAdviceStyle(
              weather.advice.level
            )}`}
          >
            <span>{weather.advice.text}</span>
          </div>
        ) : null}
      </div>

      {/* Dải nhắc ngoại tuyến hoặc quyền vị trí */}
      {isOfflineCache && weather ? (
        <div className="px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/30 text-xs text-accent-fg flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          <span>
            Ngoại tuyến — đang hiển thị dữ liệu lưu lúc {cachedTimeLabel} (bấm ⟳ trên thanh tiêu đề để thử lại).
          </span>
        </div>
      ) : locationNotice ? (
        <div className="px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/25 text-xs text-accent-fg/90 flex flex-wrap items-center justify-between gap-2">
          <span>{locationNotice}</span>
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {location.mode === 'default_location' ? (
              <>
                {needsLocationSettings && (
                  <button
                    type="button"
                    onClick={onOpenLocationSettings}
                    className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 md:py-0.5 rounded-md bg-accent/20 hover:bg-accent/30 text-accent-fg border border-accent/40 font-semibold transition-colors"
                  >
                    <Settings className="w-3 h-3" strokeWidth={1.5} />
                    <span>Mở Default location trên Windows</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onUseDefaultLocation}
                  className="min-h-[44px] md:min-h-0 inline-flex items-center text-accent-fg hover:text-accent-fg underline font-semibold shrink-0"
                >
                  Kiểm tra lại
                </button>
              </>
            ) : (
              <>
                {needsLocationSettings && (
                  <button
                    type="button"
                    onClick={onUseDefaultLocation}
                    className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 md:py-0.5 rounded-md bg-accent/20 hover:bg-accent/30 text-accent-fg border border-accent/40 font-semibold transition-colors"
                  >
                    <Pin className="w-3 h-3" strokeWidth={1.5} />
                    <span>Dùng Default location</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onUsePreciseLocation}
                  className="min-h-[44px] md:min-h-0 inline-flex items-center text-accent-fg hover:text-accent-fg underline font-semibold shrink-0"
                >
                  Định vị lại
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Nội dung chính */}
      {loading && !weather ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse">
          <div className="lg:col-span-4 h-32 rounded-xl bg-paper-rail/80 border border-line" />
          <div className="lg:col-span-4 grid grid-cols-4 gap-2">
            <div className="h-32 rounded-xl bg-paper-rail/80 border border-line" />
            <div className="h-32 rounded-xl bg-paper-rail/80 border border-line" />
            <div className="h-32 rounded-xl bg-paper-rail/80 border border-line" />
            <div className="h-32 rounded-xl bg-paper-rail/80 border border-line" />
          </div>
          <div className="lg:col-span-4 h-32 rounded-xl bg-paper-rail/80 border border-line" />
        </div>
      ) : !weather && error ? (
        <div className="p-4 rounded-xl bg-paper-rail/80 border border-line text-xs text-accent-fg flex items-center justify-between gap-3">
          <span>⚠️ {error} Vui lòng kiểm tra kết nối mạng hoặc bấm nút ⟳ trên thanh tiêu đề.</span>
        </div>
      ) : weather ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Khối 1: Thời tiết hiện tại */}
          <div className="lg:col-span-4 rounded-xl p-3.5 bg-paper-rail/85 border border-line flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-sky-600/10 border border-sky-600/20 flex items-center justify-center shrink-0">
                  {renderWeatherIcon(weather.current.weatherCode, weather.current.isDay, 'w-7 h-7 sm:w-8 sm:h-8')}
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-bold text-ink num-tabular">
                      {weather.current.temperature}°C
                    </span>
                    <span className="text-xs text-ink-soft num-tabular">
                      Cảm giác {weather.current.apparentTemperature}°
                    </span>
                  </div>
                  <p className="text-xs font-medium text-sky-700 mt-0.5 truncate py-[0.08em]">{currentDesc}</p>
                </div>
              </div>

              <div className="text-right text-xs num-tabular shrink-0">
                <p className="text-accent-fg font-semibold">↑ {weather.current.tempMaxToday}°</p>
                <p className="text-sky-700">↓ {weather.current.tempMinToday}°</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-2 border-t border-line/90 text-xs">
              <div className="px-2 py-1.5 rounded-lg bg-paper-rail/70 border border-line/70 min-w-0">
                <p className="text-ink-soft flex items-center gap-1 truncate py-[0.08em]">
                  <Droplets className="w-3 h-3 text-sky-700 shrink-0" strokeWidth={1.5} />
                  <span className="truncate py-[0.08em]">Độ ẩm</span>
                </p>
                <p className="font-bold text-ink num-tabular mt-0.5">
                  {weather.current.humidity}%
                </p>
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-paper-rail/70 border border-line/70 min-w-0">
                <p className="text-ink-soft flex items-center gap-1 truncate py-[0.08em]">
                  <Wind className="w-3 h-3 text-teal-700 shrink-0" strokeWidth={1.5} />
                  <span className="truncate py-[0.08em]">Gió</span>
                </p>
                <p className="font-bold text-ink num-tabular mt-0.5 truncate py-[0.08em]">
                  {weather.current.windSpeed} km/h
                </p>
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-paper-rail/70 border border-line/70 min-w-0">
                <p className="text-ink-soft flex items-center gap-1 truncate py-[0.08em]">
                  <Sun className="w-3 h-3 text-accent-fg shrink-0" strokeWidth={1.5} />
                  <span className="truncate py-[0.08em]">UV max</span>
                </p>
                <p
                  className={`font-bold num-tabular mt-0.5 ${
                    weather.current.uvIndexMax >= 8 ? 'text-accent-fg' : 'text-ink'
                  }`}
                >
                  {weather.current.uvIndexMax.toFixed(1)}
                </p>
              </div>
            </div>
          </div>

          {/* Khối 2: 4 buổi trong ngày */}
          <div className="lg:col-span-4 flex flex-col justify-between min-w-0">
            <p className="text-xs font-semibold text-ink-soft mb-2">Theo khung giờ hôm nay</p>
            <div className="grid grid-cols-2 min-[360px]:grid-cols-4 gap-1.5 sm:gap-2 flex-1">
              {weather.dayParts.map((part) => (
                <div
                  key={part.hourLabel}
                  className="rounded-xl p-2.5 bg-paper-rail/85 border border-line/90 flex flex-col items-center justify-between text-center gap-1.5 hover:border-sky-600/35 transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{part.label}</p>
                    <p className="text-[11px] text-ink-mute num-tabular">{part.hourLabel}</p>
                  </div>
                  {renderWeatherIcon(part.weatherCode, part.isDay, 'w-6 h-6')}
                  <div>
                    <p className="text-sm font-bold text-ink num-tabular">{part.temperature}°</p>
                    <p
                      className={`text-xs num-tabular ${
                        part.rainChance >= 30 ? 'text-sky-700 font-semibold' : 'text-ink-soft'
                      }`}
                    >
                      💧 {part.rainChance}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Khối 3: Xu hướng 3 ngày tới */}
          <div className="lg:col-span-4 flex flex-col justify-between min-w-0">
            <p className="text-xs font-semibold text-ink-soft mb-2">Xu hướng 3 ngày tới</p>
            <div className="space-y-1.5 flex-1 flex flex-col justify-between">
              {weather.upcomingDays.map((day) => {
                const leftPct = ((day.tempMin - tempScale.min) / tempScale.span) * 100;
                const widthPct = Math.max(12, ((day.tempMax - day.tempMin) / tempScale.span) * 100);
                return (
                  <div
                    key={day.date}
                    className="flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-2 rounded-lg bg-paper-rail/70 border border-line/80 text-xs min-w-0"
                  >
                    <div className="w-20 sm:w-24 shrink-0 truncate py-[0.08em]">
                      <span className="font-semibold text-ink">{day.weekdayLabel}</span>
                      <span className="text-ink-mute ml-1 num-tabular">{day.shortDateLabel}</span>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-1.5 w-[52px] sm:w-14 shrink-0">
                      {renderWeatherIcon(day.weatherCode, true, 'w-4 h-4 shrink-0')}
                      <span
                        className={`num-tabular ${
                          day.rainChanceMax >= 45 ? 'text-sky-700 font-semibold' : 'text-ink-soft'
                        }`}
                      >
                        {day.rainChanceMax}%
                      </span>
                    </div>
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                      <span className="text-ink-soft num-tabular w-7 text-right">
                        {day.tempMin}°
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-paper-sunk relative overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-700 to-accent-hover"
                          style={{
                            left: `${leftPct.toFixed(1)}%`,
                            width: `${widthPct.toFixed(1)}%`,
                          }}
                        />
                      </div>
                      <span className="text-accent-fg font-semibold num-tabular w-7">
                        {day.tempMax}°
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default WeatherForecastCard;
