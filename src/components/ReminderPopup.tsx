import React, { useMemo, useCallback } from 'react';
import { BellRing, Sparkles, RefreshCw } from 'lucide-react';
import type { UpcomingSpecialEvent } from '../data/db';
import type { AccountSpaceMode } from '../core/types';
import type { UpcomingHoliday } from '../core/calendar_engine';
import { getLunarDateInfo } from '../core/calendar_engine';
import { formatDMY, formatDaysLeft } from '../core/date_utils';
import profilesData from '../data/profiles.json';
import WeatherForecastCard from './reminder/WeatherForecastCard';
import { useWeatherForecast } from './reminder/useWeatherForecast';

interface ReminderPopupProps {
  isOpen: boolean;
  onClose: () => void;
  specialEvents: UpcomingSpecialEvent[];
  holidays: UpcomingHoliday[];
  onSelectDate?: (dateStr: string) => void;
  accountMode?: AccountSpaceMode;
  selfName?: string;
  selfAvatar?: string;
}

const ReminderPopup: React.FC<ReminderPopupProps> = ({
  isOpen,
  onClose,
  specialEvents,
  holidays,
  onSelectDate,
  accountMode = 'family',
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

  const isSolo = accountMode === 'solo';
  const soloName = selfName || profilesData.T.name;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      {/* Khung Pop-up Chào Ngày Mới (Obsidian & Warm Gold) */}
      <div className="w-[90vw] max-w-6xl max-h-[86vh] bg-[#0e1118] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-3.5 bg-[#191f2e] border-b border-slate-700/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-normal">
                Lưu Nhật Các — Chào Ngày Mới 🌅
              </h2>
              <p className="text-xs text-slate-400">
                {isSolo
                  ? `Nhắc nhở sự kiện, ngày lễ & dự báo thời tiết cho ${soloName}`
                  : 'Nhắc nhở sự kiện, ngày lễ & dự báo thời tiết hôm nay'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold text-amber-300 num-tabular">
                {todayLunar.dayOfWeek}, {String(todayLunar.solarDay).padStart(2, '0')}/
                {String(todayLunar.solarMonth).padStart(2, '0')}/{todayLunar.solarYear}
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
              className="p-2 rounded-lg bg-[#131722] border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${weatherState.loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Trạng thái thời tiết */}
        {hasWeatherStatus && (
          <div className="px-6 py-1.5 text-[11px] border-b border-slate-800 bg-[#090b10] shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1">
            {weatherState.loading ? (
              <span className="text-sky-300">⏳ Đang cập nhật thời tiết {weatherState.location.label}…</span>
            ) : weatherState.isOfflineCache && weatherFetchedLabel ? (
              <span className="text-amber-400/80">
                ○ Thời tiết {weatherState.location.label} ngoại tuyến (lưu lúc {weatherFetchedLabel})
              </span>
            ) : weatherState.weather && weatherFetchedLabel ? (
              <span className="text-sky-300 num-tabular">
                🌤 Thời tiết {weatherState.location.label} • {weatherFetchedLabel} (tự động 30p)
              </span>
            ) : weatherState.error ? (
              <span className="text-amber-400/80">⚠ Chưa tải được dự báo thời tiết</span>
            ) : null}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 bg-[#090b10]">
          {/* PHẦN TRÊN: Nhắc nhở Sự kiện đặc biệt & Ngày lễ */}
          {hasReminders && (
            <div className="rounded-xl p-4 bg-[#131722] border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  🔔 Nhắc Nhở Sắp Tới (Trong 7 Ngày)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {specialEvents.map((item, idx) => (
                  <div
                    key={`evt-${idx}`}
                    onClick={() => onSelectDate?.(item.date)}
                    className={`p-3 rounded-xl bg-gradient-to-br from-rose-950/75 via-amber-950/40 to-rose-900/60 border border-rose-400/60 ring-1 ring-amber-400/30 transition-all ${
                      onSelectDate ? 'cursor-pointer hover:border-amber-300' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-rose-100 break-words">💖 {item.event.title}</p>
                        <p className="text-xs text-amber-300/90 mt-0.5 num-tabular">
                          📅 {formatDMY(item.date)}
                          {item.event.isRecurring ? ' • 🔁 Hằng năm' : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border num-tabular ${
                          item.daysLeft === 0
                            ? 'bg-rose-500/30 text-rose-200 border-rose-400 animate-pulse'
                            : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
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
                    className={`p-3 rounded-xl bg-purple-950/60 border border-purple-400/50 transition-all ${
                      onSelectDate ? 'cursor-pointer hover:border-purple-300' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-purple-100 break-words">🪷 {h.name}</p>
                        <p className="text-xs text-purple-300/80 mt-0.5 num-tabular">
                          📅 {formatDMY(h.date)} ({h.lunarLabel})
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border num-tabular ${
                          h.daysLeft === 0
                            ? 'bg-purple-500/35 text-purple-100 border-purple-300 animate-pulse'
                            : 'bg-purple-500/20 text-purple-200 border-purple-400/40'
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

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#191f2e] border-t border-slate-800 flex justify-center shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-10 py-2.5 rounded-xl font-bold text-sm text-[#090b10] bg-amber-400 hover:bg-amber-300 shadow-lg shadow-amber-500/15 transition-all duration-150 active:scale-[0.98]"
          >
            Âu cơ nun 💖
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReminderPopup;
