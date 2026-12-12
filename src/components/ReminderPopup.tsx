import React, { useMemo, useCallback } from 'react';
import {
  AlertCircle,
  BellRing,
  Calendar,
  RefreshCw,
  Repeat,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { UpcomingSpecialEvent } from '../data/db';
import type { UpcomingHoliday } from '../core/calendar_engine';
import { getLunarDateInfo } from '../core/calendar_engine';
import { formatDMY, formatDaysLeft } from '../core/date_utils';
import { formatDmy } from '../core/shared/date_format';
import { getActiveProfile } from '../data/profile_store';
import { useDayMascot } from './theme/useThemeAssets';
import WeatherForecastCard from './reminder/WeatherForecastCard';
import { useWeatherForecast } from './reminder/useWeatherForecast';

export interface ReminderPopupProps {
  isOpen: boolean;
  onClose: () => void;
  specialEvents: UpcomingSpecialEvent[];
  holidays: UpcomingHoliday[];
  onSelectDate?: (dateStr: string) => void;
  selfName?: string;
}

const ReminderPopup: React.FC<ReminderPopupProps> = ({
  isOpen,
  onClose,
  specialEvents,
  holidays,
  onSelectDate,
  selfName,
}) => {
  // Tính lại "hôm nay" mỗi lần mở pop-up (app có thể chạy qua nhiều ngày)
  const now = useMemo(() => new Date(), [isOpen]);
  const todayLunar = useMemo(
    () => getLunarDateInfo(now.getFullYear(), now.getMonth() + 1, now.getDate()),
    [now]
  );

  // Thời tiết: mở lại là cập nhật ngay, đang mở tự cập nhật mỗi 30 phút, tắt pop-up là dừng
  const weatherState = useWeatherForecast(isOpen);
  const { refreshNow: refreshWeather } = weatherState;

  const handleRefreshWeather = useCallback(() => {
    void refreshWeather();
  }, [refreshWeather]);

  // Linh vật ngày hôm nay (Địa Chi × giới tính hồ sơ; chưa có hồ sơ → Nam) cho Header (M-CH3)
  const mascot = useDayMascot(todayLunar, now, getActiveProfile()?.gender);

  if (!isOpen) {
    return null;
  }

  const hasReminders = specialEvents.length > 0 || holidays.length > 0;
  const weatherFetchedLabel = weatherState.weather?.fetchedAt
    ? new Date(weatherState.weather.fetchedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;
  const hasWeatherStatus =
    weatherState.loading ||
    Boolean(weatherState.isOfflineCache && weatherFetchedLabel) ||
    Boolean(weatherState.weather && weatherFetchedLabel) ||
    Boolean(weatherState.error);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 max-md:p-0">
      {/* Khung Pop-up Chào Ngày Mới (Desktop Modal / Mobile Full-Screen Sheet 100dvh) */}
      <div className="w-[90vw] max-w-6xl max-h-[86vh] max-md:w-full max-md:max-w-none max-md:h-[100dvh] max-md:max-h-[100dvh] max-md:rounded-none max-md:border-0 bg-obsidian-rail border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header có linh vật ngày hôm nay lấp ló tinh tế bên phải (M-CH3) */}
        <div className="relative overflow-hidden px-4 md:px-6 py-3.5 max-md:pt-[max(0.875rem,env(safe-area-inset-top))] bg-obsidian-elevated border-b border-slate-700/50 shrink-0">
          {mascot.src1x1 && (
            <div
              className="absolute right-0 inset-y-0 w-36 sm:w-44 pointer-events-none select-none z-0"
              aria-hidden="true"
              style={{
                WebkitMaskImage: 'linear-gradient(to left, #000 35%, transparent 100%)',
                maskImage: 'linear-gradient(to left, #000 35%, transparent 100%)',
              }}
            >
              <img
                src={mascot.src1x1}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                className="w-full h-full object-contain object-right"
                style={{ opacity: 'var(--backdrop-opacity, 0.45)' }}
              />
            </div>
          )}

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-white leading-normal flex items-center gap-2 flex-wrap">
                  <span>Lưu Nhật Các — Chào Ngày Mới</span>
                  <Sun className="w-5 h-5 text-amber-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                </h2>
                <p className="text-xs text-slate-400 leading-normal">
                  {selfName
                    ? `Nhắc nhở sự kiện, ngày lễ & dự báo thời tiết cho ${selfName}`
                    : 'Nhắc nhở sự kiện, ngày lễ & dự báo thời tiết hôm nay'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <div className="text-left sm:text-right min-w-0">
                <p className="text-sm font-semibold text-amber-300 num-tabular">
                  {todayLunar.dayOfWeek},{' '}
                  {formatDmy(todayLunar.solarYear, todayLunar.solarMonth, todayLunar.solarDay)}
                </p>
                <p className="text-xs text-slate-400">
                  Âm lịch: {todayLunar.lunarDayName} {todayLunar.lunarMonthName} • Ngày {todayLunar.dayCanChi}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRefreshWeather}
                disabled={weatherState.loading}
                title="Làm mới dự báo thời tiết"
                aria-label="Làm mới dự báo thời tiết"
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg bg-obsidian-card border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50 disabled:opacity-50 transition-colors focus-ring inline-flex items-center justify-center shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 ${weatherState.loading ? 'animate-spin' : ''}`}
                  strokeWidth={1.5}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Trạng thái thời tiết */}
        {hasWeatherStatus && (
          <div className="px-4 md:px-6 py-1.5 text-[11px] border-b border-slate-800 bg-obsidian-canvas shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1">
            {weatherState.loading ? (
              <span className="text-sky-300 inline-flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                <span>Đang cập nhật thời tiết {weatherState.location.label}…</span>
              </span>
            ) : weatherState.isOfflineCache && weatherFetchedLabel ? (
              <span className="text-amber-400/80 inline-flex items-center gap-1.5 num-tabular">
                <WifiOff className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Thời tiết {weatherState.location.label} ngoại tuyến (lưu lúc {weatherFetchedLabel})
                </span>
              </span>
            ) : weatherState.weather && weatherFetchedLabel ? (
              <span className="text-sky-300 num-tabular inline-flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Thời tiết {weatherState.location.label} • {weatherFetchedLabel} (tự động 30p)
                </span>
              </span>
            ) : weatherState.error ? (
              <span className="text-amber-400/80 inline-flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Chưa tải được dự báo thời tiết</span>
              </span>
            ) : null}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 md:p-5 space-y-4 md:space-y-5 bg-obsidian-canvas">
          {/* PHẦN TRÊN: Nhắc nhở Sự kiện đặc biệt & Ngày lễ */}
          {hasReminders && (
            <div className="rounded-xl max-md:rounded-[18px] p-4 bg-obsidian-card border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Nhắc Nhở Sắp Tới (Trong 7 Ngày)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {specialEvents.map((item, idx) => (
                  <div
                    key={`evt-${idx}`}
                    onClick={() => onSelectDate?.(item.date)}
                    className={`p-3 rounded-xl bg-obsidian-elevated border border-amber-500/40 transition-all ${
                      onSelectDate ? 'cursor-pointer hover:border-amber-300' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-amber-100 break-words leading-normal">
                          {item.event.title}
                        </p>
                        <p className="text-xs text-amber-300/90 mt-1 num-tabular inline-flex items-center gap-1.5 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          <span>{formatDMY(item.date)}</span>
                          {item.event.isRecurring && (
                            <span className="inline-flex items-center gap-1 text-slate-300">
                              • <Repeat className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" /> Hằng năm
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border num-tabular ${
                          item.daysLeft === 0
                            ? 'bg-amber-500/30 text-amber-200 border-amber-400 animate-pulse'
                            : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                        }`}
                      >
                        {formatDaysLeft(item.daysLeft)}
                      </span>
                    </div>
                  </div>
                ))}

                {holidays.map((h, idx) => (
                  <div
                    key={`hol-${idx}`}
                    onClick={() => onSelectDate?.(h.date)}
                    className={`p-3 rounded-xl bg-obsidian-elevated border border-sky-500/35 transition-all ${
                      onSelectDate ? 'cursor-pointer hover:border-sky-300' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-sky-100 break-words leading-normal">
                          {h.name}
                        </p>
                        <p className="text-xs text-sky-300/80 mt-1 num-tabular inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            {formatDMY(h.date)} ({h.lunarLabel})
                          </span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border num-tabular ${
                          h.daysLeft === 0
                            ? 'bg-sky-500/30 text-sky-100 border-sky-300 animate-pulse'
                            : 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                        }`}
                      >
                        {formatDaysLeft(h.daysLeft)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PHẦN GIỮA: Dự báo thời tiết */}
          <WeatherForecastCard
            location={weatherState.location}
            weather={weatherState.weather}
            loading={weatherState.loading}
            error={weatherState.error}
            locationNotice={weatherState.locationNotice}
            needsLocationSettings={weatherState.needsLocationSettings}
            isOfflineCache={weatherState.isOfflineCache}
            onSelectProvince={(province) => void weatherState.selectProvince(province)}
            onUsePreciseLocation={() => void weatherState.usePreciseLocation()}
            onUseDefaultLocation={() => void weatherState.useWindowsDefaultLocation()}
            onOpenLocationSettings={() => void weatherState.openLocationSettings()}
          />
        </div>

        {/* Footer dính đáy trên Mobile kèm safe-area-inset-bottom */}
        <div className="px-4 md:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:py-3.5 bg-obsidian-elevated border-t border-slate-800 flex justify-center shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full md:w-auto px-10 py-2.5 rounded-xl font-bold text-sm text-[#090b10] bg-amber-400 hover:bg-amber-300 shadow-lg shadow-amber-500/15 transition-all duration-150 active:scale-[0.98] focus-ring inline-flex items-center justify-center"
          >
            Bắt Đầu Ngày Mới
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReminderPopup;
