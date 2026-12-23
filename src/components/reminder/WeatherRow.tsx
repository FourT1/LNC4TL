// ============================================================================
// reminder/WeatherRow.tsx — Một dòng thời tiết trên Hôm Nay; bấm để mở dự báo đầy đủ
// ============================================================================
import React, { useState } from 'react';
import { ChevronRight, CloudSun, X } from 'lucide-react';
import { describeWmoCode } from '../../data/weather_service';
import ModalShell from '../shared/ModalShell';
import { useWeatherForecast } from './useWeatherForecast';
import { renderWeatherIcon } from './weather_icon';
import WeatherForecastCard from './WeatherForecastCard';

const WeatherRow: React.FC = () => {
  // Màn Hôm Nay đang mở thì tự cập nhật mỗi 30 phút, rời màn là dừng
  const state = useWeatherForecast(true);
  const [open, setOpen] = useState(false);
  const { location, weather, loading } = state;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full min-h-[56px] px-4 py-2 rounded-[16px] border border-line bg-paper-card/80 flex items-center gap-3 text-left focus-ring"
      >
        {weather ? (
          <>
            {renderWeatherIcon(weather.current.weatherCode, weather.current.isDay, 'w-6 h-6 shrink-0')}
            <span className="text-2xl leading-none font-bold text-ink num-tabular">
              {weather.current.temperature}°
            </span>
          </>
        ) : (
          <CloudSun className="w-6 h-6 shrink-0 text-accent-fg" strokeWidth={1.5} aria-hidden="true" />
        )}
        <span className="min-w-0 flex-1 text-sm text-ink">
          {weather
            ? `${describeWmoCode(weather.current.weatherCode, weather.current.isDay).label} · mưa ${weather.current.rainChanceToday}%`
            : !location
              ? 'Bật thời tiết'
              : loading
                ? 'Đang tải thời tiết…'
                : 'Chưa tải được thời tiết'}
          {location && <span className="block text-xs text-ink-soft truncate py-[0.08em]">{location.label}</span>}
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden="true" />
      </button>

      <ModalShell
        isOpen={open}
        onClose={() => setOpen(false)}
        mobileVariant="sheet"
        panelClassName="sheet-slide-up bg-paper-rail border border-line/80 rounded-2xl shadow-2xl overflow-y-auto"
      >
        <div role="dialog" aria-modal="true" aria-label="Dự báo thời tiết" className="px-3 pb-4">
          <div className="flex items-center justify-between gap-2 pl-1">
            <h3 className="text-base font-bold text-ink">Dự báo thời tiết</h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng"
              className="min-w-[44px] min-h-[48px] inline-flex items-center justify-center rounded-lg text-ink-soft focus-ring"
            >
              <X className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <WeatherForecastCard state={state} />
        </div>
      </ModalShell>
    </>
  );
};

export default WeatherRow;
