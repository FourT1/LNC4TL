import React, { useMemo, useState } from 'react';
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
  RefreshCw,
  Snowflake,
  Sun,
  Umbrella,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  describeWmoCode,
  isGpsSupported,
  type WeatherAdvice,
  type WeatherData,
} from '../../data/weather_service';
import type { WeatherForecastState } from './useWeatherForecast';
import WeatherLocationSheet, { GPS_ISSUE_TEXT } from './WeatherLocationSheet';

interface WeatherForecastCardProps {
  state: WeatherForecastState;
}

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

/** "08:12", kèm ngày khi dự báo được lưu từ hôm khác: "08:12 14/12" */
function formatFetchedAt(iso: string): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  if (at.toDateString() === new Date().toDateString()) return time;
  return `${time} ${at.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`;
}

const PRIMARY_BUTTON =
  'min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-accent text-accent-on text-sm font-semibold active:bg-accent-hover focus-ring';
const SECONDARY_BUTTON =
  'min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-paper-card text-ink text-sm font-semibold active:bg-paper-sunk focus-ring';

const ForecastBody: React.FC<{ weather: WeatherData }> = ({ weather }) => {
  const { current, dayParts, upcomingDays, advice } = weather;

  // Thang nhiệt chung cho 3 thanh ngày tới
  const tempScale = useMemo(() => {
    const temps = upcomingDays.flatMap((d) => [d.tempMin, d.tempMax]);
    const min = Math.min(...temps);
    return { min, span: Math.max(1, Math.max(...temps) - min) };
  }, [upcomingDays]);

  const metrics = [
    { label: 'Độ ẩm', value: `${current.humidity}%`, Icon: Droplets },
    { label: 'Gió', value: `${current.windSpeed} km/h`, Icon: Wind },
    { label: 'Mưa', value: `${current.rainChanceToday}%`, Icon: Umbrella },
    { label: 'UV', value: current.uvIndexMax.toFixed(1), Icon: Sun },
  ];

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-3">
        {renderWeatherIcon(current.weatherCode, current.isDay, 'w-11 h-11 shrink-0')}
        <p className="text-4xl leading-none font-bold text-ink num-tabular">{current.temperature}°</p>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink break-words">
            {describeWmoCode(current.weatherCode, current.isDay).label}
          </p>
          <p className="text-xs text-ink-soft num-tabular">Cảm giác như {current.apparentTemperature}°</p>
        </div>
        <p className="shrink-0 text-right text-xs text-ink-soft num-tabular leading-relaxed">
          Cao <span className="font-semibold text-ink">{current.tempMaxToday}°</span>
          <br />
          Thấp <span className="font-semibold text-ink">{current.tempMinToday}°</span>
        </p>
      </div>

      <dl className="grid grid-cols-4 gap-1.5">
        {metrics.map(({ label, value, Icon }) => (
          <div key={label} className="px-1 py-2 rounded-lg bg-paper-card/70 border border-line/70 text-center min-w-0">
            <dt className="text-xs text-ink-soft inline-flex items-center gap-1">
              <Icon className="w-3 h-3 text-ink-mute" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </dt>
            <dd className="mt-0.5 text-[13px] max-md:text-[14px] font-bold text-ink num-tabular whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h4 className="text-xs font-semibold text-ink-soft mb-1">Hôm nay</h4>
        <ul className="grid grid-cols-4">
          {dayParts.map((part) => (
            <li key={part.hourLabel} className="flex flex-col items-center gap-1 py-1 text-center">
              <span className="text-xs text-ink-soft num-tabular">
                {part.label} {part.hourLabel}
              </span>
              {renderWeatherIcon(part.weatherCode, part.isDay, 'w-6 h-6')}
              <span className="text-sm font-bold text-ink num-tabular">{part.temperature}°</span>
              <span className="text-xs text-ink-soft num-tabular">Mưa {part.rainChance}%</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-ink-soft mb-1">3 ngày tới</h4>
        <ul className="divide-y divide-line/70">
          {upcomingDays.map((day) => {
            const left = ((day.tempMin - tempScale.min) / tempScale.span) * 100;
            const width = Math.max(8, ((day.tempMax - day.tempMin) / tempScale.span) * 100);
            return (
              <li key={day.date} className="flex items-center gap-2 py-2 text-xs num-tabular">
                <span className="w-[92px] shrink-0 whitespace-nowrap">
                  <span className="font-semibold text-ink">{day.weekdayLabel}</span>{' '}
                  <span className="text-ink-mute">{day.shortDateLabel}</span>
                </span>
                {renderWeatherIcon(day.weatherCode, true, 'w-4 h-4 shrink-0')}
                <span className="w-9 shrink-0 text-ink-soft">{day.rainChanceMax}%</span>
                <span className="w-6 shrink-0 text-right text-ink-soft">{day.tempMin}°</span>
                <span className="flex-1 h-1.5 rounded-full bg-paper-sunk relative overflow-hidden" aria-hidden="true">
                  <span
                    className="absolute inset-y-0 rounded-full bg-accent/60"
                    style={{ left: `${Math.min(left, 92).toFixed(1)}%`, width: `${width.toFixed(1)}%` }}
                  />
                </span>
                <span className="w-6 shrink-0 font-semibold text-ink">{day.tempMax}°</span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className={`px-3 py-2 rounded-lg border text-xs font-medium ${getAdviceStyle(advice.level)}`}>{advice.text}</p>
    </div>
  );
};

/** Thẻ thời tiết trong Chào Ngày Mới: nơi dự báo, dự báo hôm nay và 3 ngày tới. */
const WeatherForecastCard: React.FC<WeatherForecastCardProps> = ({ state }) => {
  const { location, weather, loading, error, locationIssue, isOfflineCache } = state;
  const [sheetOpen, setSheetOpen] = useState(false);
  const issueText = locationIssue ? GPS_ISSUE_TEXT[locationIssue] : null;

  // Chưa có nơi nào để dự báo mà bị từ chối quyền → mở luôn bảng chọn tỉnh
  const handleRequestGps = async () => {
    const issue = await state.requestGps();
    if (!location && (issue === 'denied' || issue === 'blocked')) setSheetOpen(true);
  };
  const handleGpsAction = () => {
    if (issueText?.opensSettings) state.openLocationSettings();
    else void handleRequestGps();
  };

  const status = loading
    ? 'Đang cập nhật…'
    : weather && isOfflineCache
      ? `Ngoại tuyến, lưu lúc ${formatFetchedAt(weather.fetchedAt)}`
      : weather
        ? `Cập nhật ${formatFetchedAt(weather.fetchedAt)}`
        : '';

  return (
    <section aria-label="Thời tiết" className="card max-md:rounded-[18px] max-md:p-3.5 space-y-3">
      {location ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={`Đổi vị trí dự báo, đang xem ${location.label}`}
            className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-left rounded-lg focus-ring"
          >
            {location.mode === 'auto' ? (
              <LocateFixed className="w-4 h-4 shrink-0 text-accent-fg" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <MapPin className="w-4 h-4 shrink-0 text-accent-fg" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-sm font-bold text-ink">
                <span className="truncate py-[0.08em]">{location.label}</span>
                <ChevronDown className="w-4 h-4 shrink-0 text-ink-mute" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="flex items-center gap-1 text-xs text-ink-soft num-tabular" aria-live="polite">
                {isOfflineCache && !loading && (
                  <WifiOff className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )}
                {status}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => void state.refreshNow()}
            disabled={loading}
            aria-label="Làm mới dự báo thời tiết"
            className="shrink-0 -mr-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-accent-fg disabled:opacity-50 focus-ring"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Thời tiết</h3>
            <p className="mt-1 text-sm text-ink-soft">
              {issueText
                ? `${issueText.message} Bạn vẫn có thể tự chọn tỉnh/thành.`
                : isGpsSupported()
                  ? 'Bật vị trí hoặc chọn tỉnh/thành để xem dự báo nơi bạn ở.'
                  : 'Chọn tỉnh/thành để xem dự báo nơi bạn ở.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isGpsSupported() && (
              <button type="button" onClick={handleGpsAction} disabled={loading} className={`${PRIMARY_BUTTON} flex-1 whitespace-nowrap disabled:opacity-60`}>
                <LocateFixed className={`w-4 h-4 ${loading ? 'animate-pulse' : ''}`} strokeWidth={1.75} aria-hidden="true" />
                {loading ? 'Đang định vị…' : issueText?.action ?? 'Bật vị trí'}
              </button>
            )}
            <button type="button" onClick={() => setSheetOpen(true)} className={`${SECONDARY_BUTTON} flex-1 whitespace-nowrap`}>
              <MapPin className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              Chọn tỉnh/thành
            </button>
          </div>
        </div>
      )}

      {/* Có vị trí cũ nhưng GPS lần này lỗi: báo ngắn kèm nút xử lý */}
      {location && issueText && !loading && (
        <div className="flex items-center justify-between gap-2 pl-3 pr-1 rounded-lg bg-accent/10 border border-accent/30 text-xs text-ink">
          <span className="py-2">
            {issueText.message}
            {location.mode === 'auto' && ' Đang dùng vị trí gần nhất.'}
          </span>
          <button type="button" onClick={handleGpsAction} className="shrink-0 min-h-[44px] px-2 font-semibold text-accent-fg underline focus-ring rounded">
            {issueText.action}
          </button>
        </div>
      )}

      {location && !weather && loading && (
        <div className="space-y-3 animate-pulse" aria-hidden="true">
          <div className="h-11 rounded-lg bg-paper-sunk/70" />
          <div className="h-14 rounded-lg bg-paper-sunk/70" />
          <div className="h-24 rounded-lg bg-paper-sunk/70" />
        </div>
      )}

      {location && !weather && !loading && error && (
        <p className="text-sm text-ink-soft">{error} Kiểm tra kết nối mạng rồi bấm làm mới.</p>
      )}

      {weather && <ForecastBody weather={weather} />}

      <WeatherLocationSheet
        isOpen={sheetOpen}
        location={location}
        locationIssue={locationIssue}
        onClose={() => setSheetOpen(false)}
        onRequestGps={() => void handleRequestGps()}
        onOpenSettings={state.openLocationSettings}
        onSelectPlace={(place) => void state.selectPlace(place)}
      />
    </section>
  );
};

export default WeatherForecastCard;
