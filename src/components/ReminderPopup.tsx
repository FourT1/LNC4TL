import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { BellRing, Sparkles, Cpu, TrendingUp, TrendingDown, ExternalLink, RefreshCw } from 'lucide-react';
import type { UpcomingSpecialEvent } from '../data/db';
import { openExternalUrl } from '../data/db';
import type { AccountSpaceMode } from '../core/types';
import type { UpcomingHoliday } from '../core/calendar_engine';
import { getLunarDateInfo } from '../core/calendar_engine';
import { formatDMY, formatDaysLeft } from '../core/date_utils';
import { getMorningBriefing, fetchLiveNews, getCachedLiveNews, type LiveNewsData } from '../data/morning_news';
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
  selfAvatar,
}) => {
  // Tính lại "hôm nay" mỗi lần mở pop-up (app có thể chạy qua nhiều ngày)
  const now = useMemo(() => new Date(), [isOpen]);
  const todayLunar = useMemo(
    () => getLunarDateInfo(now.getFullYear(), now.getMonth() + 1, now.getDate()),
    [now]
  );
  const briefing = useMemo(() => getMorningBriefing(now), [now]);

  // Tin trực tuyến (RSS VnExpress); null = đang dùng dữ liệu dự phòng
  const [liveNews, setLiveNews] = useState<LiveNewsData | null>(() => getCachedLiveNews());
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const loadNews = useCallback(async (force: boolean) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      setLiveNews(await fetchLiveNews(force));
    } catch (err) {
      console.error('Tải tin tức trực tuyến thất bại:', err);
      setNewsError('Không tải được tin trực tuyến — đang hiển thị tin dự phòng.');
    } finally {
      setNewsLoading(false);
    }
  }, []);

  // Mỗi lần mở pop-up: tải tin của chu kỳ 07:00 hiện tại (dùng cache nếu đã có)
  useEffect(() => {
    if (isOpen) void loadNews(false);
  }, [isOpen, loadNews]);

  // Thời tiết: mở lại là cập nhật ngay, đang mở tự cập nhật mỗi 30 phút, tắt pop-up là dừng
  const weatherState = useWeatherForecast(isOpen);
  const { refreshNow: refreshWeather } = weatherState;

  const handleRefreshAll = useCallback(() => {
    void loadNews(true);
    void refreshWeather();
  }, [loadNews, refreshWeather]);

  if (!isOpen) {
    return null;
  }

  const hasReminders = specialEvents.length > 0 || holidays.length > 0;
  const { gold9999 } = briefing;
  const isLive = !!liveNews && liveNews.cycleKey === briefing.cycleKey;
  const techNews = isLive && liveNews.techNews.length > 0 ? liveNews.techNews : briefing.techNews;
  const goldNews = isLive && liveNews.goldNews.length > 0 ? liveNews.goldNews : briefing.goldNews;
  const fetchedLabel = isLive
    ? new Date(liveNews.fetchedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : null;
  const weatherFetchedLabel = weatherState.weather?.fetchedAt
    ? new Date(weatherState.weather.fetchedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;
  const anyLoading = newsLoading || weatherState.loading;
  // Tài khoản cá nhân (chưa có gia đình) hiển thị cả điểm tin công nghệ & giá vàng cho chính người dùng hiện tại
  const isSolo = accountMode === 'solo';
  const soloName = selfName || profilesData.T.name;
  const soloAvatar = selfAvatar || profilesData.T.avatar;
  const techTargetName = isSolo ? soloName : profilesData.T.name;
  const techTargetAvatar = isSolo ? soloAvatar : profilesData.T.avatar;
  const goldTargetName = isSolo ? soloName : profilesData.L.name;
  const goldTargetAvatar = isSolo ? soloAvatar : profilesData.L.avatar;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      {/* Khung Pop-up chiếm khoảng 3/4 màn hình */}
      <div className="w-[78vw] max-w-6xl h-[78vh] min-h-[540px] bg-slate-900/95 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-3.5 bg-gradient-to-r from-sky-950/60 via-slate-900 to-rose-950/60 border-b border-slate-700/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Lưu Nhật Các — Chào Ngày Mới 🌅
              </h2>
              <p className="text-xs text-slate-400">
                {isSolo
                  ? `Tổng hợp nhắc nhở, dự báo thời tiết, điểm tin công nghệ & giá vàng 9999 cho ${soloName}`
                  : `Tổng hợp nhắc nhở, dự báo thời tiết, điểm tin công nghệ cho ${profilesData.T.name} & giá vàng 9999 cho ${profilesData.L.name}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold text-amber-300">
                {todayLunar.dayOfWeek}, {String(todayLunar.solarDay).padStart(2, '0')}/
                {String(todayLunar.solarMonth).padStart(2, '0')}/{todayLunar.solarYear}
              </p>
              <p className="text-xs text-slate-400">
                Âm lịch: {todayLunar.lunarDayName} {todayLunar.lunarMonthName} • Ngày {todayLunar.dayCanChi}
              </p>
            </div>
            {/* Nút làm mới chung cho cả tin tức và dự báo thời tiết */}
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={anyLoading}
              title="Làm mới tin tức & thời tiết"
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${anyLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Trạng thái nguồn tin & thời tiết */}
        <div className="px-6 py-1.5 text-[11px] border-b border-slate-800 bg-slate-950/60 shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          {newsLoading ? (
            <span className="text-slate-400">⏳ Đang tải tin tức mới nhất…</span>
          ) : isLive ? (
            <span className="text-emerald-400">● Tin trực tuyến từ VnExpress • cập nhật lúc {fetchedLabel}</span>
          ) : (
            <span className="text-amber-400/80">{newsError ?? '○ Đang hiển thị tin dự phòng'}</span>
          )}
          <span className="text-slate-700">•</span>
          {weatherState.loading ? (
            <span className="text-sky-300">⏳ Đang cập nhật thời tiết {weatherState.location.label}…</span>
          ) : weatherState.isOfflineCache && weatherFetchedLabel ? (
            <span className="text-amber-400/80">
              ○ Thời tiết {weatherState.location.label} ngoại tuyến (lưu lúc {weatherFetchedLabel})
            </span>
          ) : weatherState.weather && weatherFetchedLabel ? (
            <span className="text-sky-300">
              🌤 Thời tiết {weatherState.location.label} • {weatherFetchedLabel} (tự động 30p)
            </span>
          ) : weatherState.error ? (
            <span className="text-amber-400/80">⚠ Chưa tải được dự báo thời tiết</span>
          ) : null}
        </div>

        {/* Body (cuộn mượt nếu nội dung dài) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
          {/* PHẦN TRÊN: Nhắc nhở Sự kiện đặc biệt & Ngày lễ (Nếu có trong 7 ngày tới) */}
          {hasReminders && (
            <div className="rounded-xl p-4 bg-slate-950/70 border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  🔔 Nhắc Nhở Sắp Tới (Trong 7 Ngày)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Sự kiện đặc biệt (Hồng Golden) */}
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
                        <p className="text-sm font-bold text-rose-100 break-words">
                          💖 {item.event.title}
                        </p>
                        <p className="text-xs text-amber-300/90 mt-0.5">
                          📅 {formatDMY(item.date)}
                          {item.event.isRecurring ? ' • 🔁 Hằng năm' : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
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

                {/* Ngày lễ Việt Nam (Tím Hoa Sen) */}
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
                        <p className="text-sm font-bold text-purple-100 break-words">
                          🪷 {h.name}
                        </p>
                        <p className="text-xs text-purple-300/80 mt-0.5">
                          📅 {formatDMY(h.date)} ({h.lunarLabel})
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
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

          {/* PHẦN GIỮA: Dự báo thời tiết theo vị trí chính xác (mặc định) hoặc 63 tỉnh/thành */}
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

          {/* PHẦN DƯỚI: 2 Cột Tin Tức (solo: cả 2 cột cho tài khoản hiện tại; family: Cột Trái cho T — Cột Phải cho L) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* CỘT TRÁI: 1-5 Tin tức Công nghệ & AI */}
            <div className="rounded-xl p-4 bg-slate-950/60 border border-sky-500/30 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{techTargetAvatar}</span>
                    <Cpu className="w-4 h-4 text-sky-400" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">
                      Điểm Tin Công Nghệ &amp; AI — Dành cho {techTargetName}
                    </h3>
                  </div>
                  <span className="badge-sky">{techNews.length} tin mới</span>
                </div>

                <div className="space-y-2.5">
                  {techNews.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-sky-500/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          {item.tag}
                        </span>
                      </div>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {item.summary} —{' '}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openExternalUrl(item.url);
                          }}
                          className="text-amber-400 hover:text-amber-300 underline underline-offset-2 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          {item.linkText}
                          <ExternalLink className="w-3 h-3 inline" />
                        </a>
                        .
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-500 pt-1">
                💡 Tin mới nhất từ VnExpress Khoa học Công nghệ, tự làm mới mỗi ngày sau 07:00.
              </p>
            </div>

            {/* CỘT PHẢI: Giá Vàng Nhẫn 9999 Việt Nam & Tin thế giới tác động giá vàng */}
            <div className="rounded-xl p-4 bg-slate-950/60 border border-rose-500/30 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{goldTargetAvatar}</span>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300">
                      Giá Vàng 9999 &amp; Thị Trường — Dành cho {goldTargetName}
                    </h3>
                  </div>
                  <span className="badge-gold">Cập nhật 07:00</span>
                </div>

                {/* Khung Giá Vàng Nhẫn 9999 Việt Nam */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-amber-950/50 via-slate-900 to-rose-950/40 border border-amber-400/40 shadow-inner">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <p className="text-sm font-bold text-amber-300">
                        🟡 {gold9999.label}
                      </p>
                      <p className="text-xs text-slate-400">{gold9999.brandNote}</p>
                    </div>

                    {/* Badge Tăng (+ xanh lá) / Giảm (- đỏ) so với hôm qua */}
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${
                        gold9999.isIncrease
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : 'bg-red-500/20 text-red-400 border-red-500/40'
                      }`}
                    >
                      {gold9999.isIncrease ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {gold9999.isIncrease
                        ? `+ ${gold9999.changeAmount}`
                        : `- ${gold9999.changeAmount}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-amber-500/20">
                    <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                      <p className="text-xs text-slate-400">Giá Mua Vào</p>
                      <p className="text-base font-bold text-white mt-0.5">
                        {gold9999.buyPrice}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                      <p className="text-xs text-slate-400">Giá Bán Ra</p>
                      <p className="text-base font-bold text-amber-300 mt-0.5">
                        {gold9999.sellPrice}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 1-3 Tin tức thế giới ảnh hưởng đến giá vàng */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    📰 Tin Tức Thế Giới Ảnh Hưởng Giá Vàng
                  </p>
                  {goldNews.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-rose-500/40 transition-colors"
                    >
                      <p className="text-sm text-slate-200 leading-relaxed">
                        • {item.summary} —{' '}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openExternalUrl(item.url);
                          }}
                          className="text-rose-300 hover:text-rose-200 underline underline-offset-2 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          {item.linkText}
                          <ExternalLink className="w-3 h-3 inline" />
                        </a>
                        .
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-500 pt-1">
                💡 Giá vàng 9999 tham chiếu theo chu kỳ 07:00 sáng; tin thị trường lấy trực tuyến từ VnExpress Kinh doanh (bấm ⟳ để làm mới).
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-900 border-t border-slate-800 flex justify-center shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-10 py-2.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 hover:from-rose-400 hover:via-pink-400 hover:to-amber-400 shadow-lg shadow-rose-500/25 transition-all duration-200 active:scale-[0.98]"
          >
            Âu cơ nun 💖
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReminderPopup;
