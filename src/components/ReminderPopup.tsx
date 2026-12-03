import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  BellRing,
  Sparkles,
  Cpu,
  TrendingUp,
  TrendingDown,
  ExternalLink,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import type { UpcomingSpecialEvent } from '../data/db';
import { openExternalUrl } from '../data/db';
import type { AccountSpaceMode } from '../core/types';
import type { UpcomingHoliday } from '../core/calendar_engine';
import { getLunarDateInfo } from '../core/calendar_engine';
import { formatDMY, formatDaysLeft } from '../core/date_utils';
import type { TechCategory } from '../core/news_engine';
import { buildGoldForecast } from '../core/gold_forecast_engine';
import {
  getMorningBriefing,
  fetchLiveNews,
  getCachedLiveNews,
  translateMoreNewsItems,
  type LiveNewsData,
} from '../data/morning_news';
import {
  fetchGoldHistory,
  fetchGoldSnapshot,
  getCachedHistory,
  getCachedSnapshot,
  type GoldPoint,
  type GoldSnapshot,
} from '../data/gold_price';
import profilesData from '../data/profiles.json';
import WeatherForecastCard from './reminder/WeatherForecastCard';
import GoldNewsForecastCard from './reminder/GoldNewsForecastCard';
import GoldExpertOutlooksCard from './reminder/GoldExpertOutlooksCard';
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

type TechFilter = 'all' | 'mobile' | 'hardware' | 'ai';

const TECH_FILTERS: { id: TechFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'mobile', label: '📱 Điện thoại' },
  { id: 'hardware', label: '🖥️ Phần cứng PC' },
  { id: 'ai', label: '🤖 AI' },
];

const TECH_CAT_BADGE: Record<TechCategory, string> = {
  mobile: '📱 Điện thoại',
  hardware: '🖥️ Phần cứng PC',
  ai: '🤖 AI',
  tech: '⚙️ Công nghệ',
};

function fmtHoursAgo(hoursAgo: number | undefined): string {
  if (hoursAgo === undefined || Number.isNaN(hoursAgo)) return 'Hôm nay';
  if (hoursAgo < 1) return 'Vừa xong';
  if (hoursAgo < 24) return `${Math.round(hoursAgo)} giờ trước`;
  return `${Math.round(hoursAgo / 24)} ngày trước`;
}

function fmtVndMillions(val: number): string {
  return `${(val / 1_000_000).toLocaleString('vi-VN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} tr/lượng`;
}

function fmtVndDelta(val: number): string {
  if (!val) return '0 đ';
  const sign = val > 0 ? '+' : '−';
  return `${sign}${Math.abs(val).toLocaleString('vi-VN')} đ`;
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

  // Tin trực tuyến quốc tế đã dịch; null = đang dùng dữ liệu dự phòng
  const [liveNews, setLiveNews] = useState<LiveNewsData | null>(() => getCachedLiveNews());
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  // Lọc nhanh cột T & trạng thái Xem thêm / Thu gọn
  const [techFilter, setTechFilter] = useState<TechFilter>('all');
  const [techExpanded, setTechExpanded] = useState(false);
  const [goldExpanded, setGoldExpanded] = useState(false);
  const [translatingMore, setTranslatingMore] = useState<'tech' | 'gold' | null>(null);

  // Giá vàng trực tuyến thực tế (Vang Today API) + lịch sử 14 ngày XAU/USD
  const [goldSnapshot, setGoldSnapshot] = useState<GoldSnapshot | null>(() => getCachedSnapshot());
  const [xauHistory, setXauHistory] = useState<GoldPoint[]>(() => getCachedHistory('XAUUSD', 14) ?? []);

  const loadNews = useCallback(async (force: boolean) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      setLiveNews(await fetchLiveNews(force));
    } catch (err) {
      console.error('Tải tin tức trực tuyến thất bại:', err);
      setNewsError('Không tải được tin quốc tế — đang hiển thị bản tin dự phòng.');
    } finally {
      setNewsLoading(false);
    }
  }, []);

  const loadGoldMarket = useCallback(async (force: boolean) => {
    try {
      const [snap, hist] = await Promise.all([
        fetchGoldSnapshot(),
        fetchGoldHistory('XAUUSD', 14, force),
      ]);
      setGoldSnapshot(snap);
      setXauHistory(hist);
    } catch (err) {
      console.warn('Không tải được giá vàng trực tuyến (dùng cache/dự phòng):', err);
    }
  }, []);

  // Mỗi lần mở pop-up: tải tin của chu kỳ 07:00 hiện tại + cập nhật giá vàng
  useEffect(() => {
    if (isOpen) {
      void loadNews(false);
      void loadGoldMarket(false);
    }
  }, [isOpen, loadNews, loadGoldMarket]);

  // Thời tiết: mở lại là cập nhật ngay, đang mở tự cập nhật mỗi 30 phút, tắt pop-up là dừng
  const weatherState = useWeatherForecast(isOpen);
  const { refreshNow: refreshWeather } = weatherState;

  const handleRefreshAll = useCallback(() => {
    void loadNews(true);
    void loadGoldMarket(true);
    void refreshWeather();
  }, [loadNews, loadGoldMarket, refreshWeather]);

  const isLive = !!liveNews && liveNews.cycleKey === briefing.cycleKey;
  const techNews = isLive && liveNews.techNews.length > 0 ? liveNews.techNews : briefing.techNews;
  const goldNews = isLive && liveNews.goldNews.length > 0 ? liveNews.goldNews : briefing.goldNews;
  const expertOutlooks =
    isLive && liveNews.goldExpertOutlooks?.length > 0
      ? liveNews.goldExpertOutlooks
      : briefing.goldExpertOutlooks;

  // Khi bấm Xem thêm ở cột T (từ tin 11) hoặc cột L (từ tin 6): dịch lười các tin tiếp theo nếu chưa dịch
  const handleToggleTechExpand = useCallback(async () => {
    if (techExpanded) {
      setTechExpanded(false);
      return;
    }
    setTechExpanded(true);
    if (isLive && liveNews && liveNews.techNews.slice(10).some((it) => !it.translated)) {
      setTranslatingMore('tech');
      try {
        setLiveNews(await translateMoreNewsItems('tech', liveNews));
      } finally {
        setTranslatingMore(null);
      }
    }
  }, [techExpanded, isLive, liveNews]);

  const handleToggleGoldExpand = useCallback(async () => {
    if (goldExpanded) {
      setGoldExpanded(false);
      return;
    }
    setGoldExpanded(true);
    if (isLive && liveNews && liveNews.goldNews.slice(5).some((it) => !it.translated)) {
      setTranslatingMore('gold');
      try {
        setLiveNews(await translateMoreNewsItems('gold', liveNews));
      } finally {
        setTranslatingMore(null);
      }
    }
  }, [goldExpanded, isLive, liveNews]);

  // Giá vàng hiện tại: ưu tiên dữ liệu thật từ Vang Today API (Nhẫn SJC 9999 hoặc Bảo Tín 9999 + XAU/USD)
  const liveRingQuote =
    goldSnapshot?.quotes?.SJ9999 ?? goldSnapshot?.quotes?.BT9999NTT ?? null;
  const liveXauQuote = goldSnapshot?.quotes?.XAUUSD ?? null;

  // Chạy mô hình dự báo giá vàng WGC GRAM + Kitco Sentiment + EMA-7/RSI-14
  const goldForecast = useMemo(() => {
    const historyPrices = xauHistory.map((p) => p.buy).filter((v) => v > 0);
    return buildGoldForecast(goldNews, {
      xauUsd: liveXauQuote?.buy ?? 0,
      vnSell: liveRingQuote?.sell ?? 0,
      vnBuy: liveRingQuote?.buy ?? 0,
      historyXauPrices: historyPrices,
      updatedAt: goldSnapshot?.updatedAt ? new Date(goldSnapshot.updatedAt).toISOString() : null,
    });
  }, [goldNews, xauHistory, liveXauQuote, liveRingQuote, goldSnapshot]);

  if (!isOpen) {
    return null;
  }

  const hasReminders = specialEvents.length > 0 || holidays.length > 0;
  const { gold9999 } = briefing;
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

  const isSolo = accountMode === 'solo';
  const soloName = selfName || profilesData.T.name;
  const soloAvatar = selfAvatar || profilesData.T.avatar;
  const techTargetName = isSolo ? soloName : profilesData.T.name;
  const techTargetAvatar = isSolo ? soloAvatar : profilesData.T.avatar;
  const goldTargetName = isSolo ? soloName : profilesData.L.name;
  const goldTargetAvatar = isSolo ? soloAvatar : profilesData.L.avatar;

  const filteredTech =
    techFilter === 'all' ? techNews : techNews.filter((it) => it.category === techFilter);
  const shownTech = techExpanded ? filteredTech : filteredTech.slice(0, 10);
  const shownGold = goldExpanded ? goldNews : goldNews.slice(0, 5);

  const techSrcCount = liveNews?.sourcesUsed?.tech?.length ?? 0;
  const goldSrcCount = liveNews?.sourcesUsed?.gold?.length ?? 0;
  const totalSrcCount = techSrcCount + goldSrcCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      {/* Khung Pop-up chiếm 90% chiều rộng màn hình (Obsidian & Warm Gold) */}
      <div className="w-[90vw] max-w-[1680px] h-[84vh] min-h-[540px] bg-[#0e1118] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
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
                  ? `Nhắc nhở, thời tiết, tin quốc tế xếp hạng độ Hot & dự báo giá vàng cho ${soloName}`
                  : `Nhắc nhở, thời tiết, tin công nghệ quốc tế cho ${profilesData.T.name} & giá vàng + dự báo cho ${profilesData.L.name}`}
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
              onClick={handleRefreshAll}
              disabled={anyLoading}
              title="Làm mới tin tức, giá vàng & thời tiết"
              className="p-2 rounded-lg bg-[#131722] border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${anyLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Trạng thái nguồn tin & thời tiết */}
        <div className="px-6 py-1.5 text-[11px] border-b border-slate-800 bg-[#090b10] shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          {newsLoading ? (
            <span className="text-slate-400">⏳ Đang tải &amp; dịch tin quốc tế mới nhất…</span>
          ) : isLive ? (
            <span className="text-emerald-400 num-tabular">
              ● Tin quốc tế đã dịch tiếng Việt • {totalSrcCount} nguồn uy tín ({techSrcCount} công nghệ, {goldSrcCount}{' '}
              vàng/vĩ mô) • cập nhật lúc {fetchedLabel}
            </span>
          ) : (
            <span className="text-amber-400/80">{newsError ?? '○ Đang hiển thị bản tin dự phòng'}</span>
          )}
          <span className="text-slate-700">•</span>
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

          {/* PHẦN DƯỚI: 2 Cột Tin Tức Quốc Tế Xếp Hạng Độ Hot */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* CỘT TRÁI: Công nghệ & AI cho T */}
            <div className="rounded-xl p-4 bg-[#131722] border border-sky-500/30 space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-lg leading-none mt-0.5">{techTargetAvatar}</span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
                      <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300 leading-normal">
                        Điểm Tin Công Nghệ &amp; AI — Dành cho {techTargetName}
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-500">Sắp xếp theo độ quan tâm toàn cầu</p>
                  </div>
                </div>
                <span className="badge-sky num-tabular shrink-0">
                  {shownTech.length} / {filteredTech.length} tin
                </span>
              </div>

              {/* Bộ lọc nhanh theo 3 mảng ưu tiên */}
              <div className="flex flex-wrap gap-1.5">
                {TECH_FILTERS.map((f) => {
                  const active = techFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setTechFilter(f.id);
                        setTechExpanded(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                          : 'bg-[#0e1118] text-slate-400 border-slate-800 hover:border-sky-500/40 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* Danh sách thẻ tin Công nghệ */}
              <div className="space-y-2.5">
                {shownTech.map((item, idx) => {
                  const isTop1 = idx === 0 && techFilter === 'all';
                  const relatedList = [item.source, ...(item.relatedSources ?? []).map((r) => r.name)].join(', ');
                  return (
                    <article
                      key={item.id}
                      className={`p-3 rounded-lg bg-[#0e1118] border transition-colors hover:bg-[#191f2e] ${
                        isTop1
                          ? 'border-amber-400/55 ring-1 ring-amber-400/15'
                          : 'border-slate-800 hover:border-sky-500/45'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35 num-tabular">
                            🔥 Hot {item.hotScore}
                          </span>
                          {item.coverageCount >= 2 && (
                            <span
                              title={`Các trang cùng đưa tin: ${relatedList}`}
                              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-violet-500/15 text-violet-200 border border-violet-400/30 num-tabular cursor-help"
                            >
                              📰 {item.coverageCount} nguồn đưa tin
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            {TECH_CAT_BADGE[item.category] ?? item.tag}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 num-tabular">
                          {fmtHoursAgo(item.hoursAgo)}
                        </span>
                      </div>

                      <h4 className="text-[13.5px] font-bold text-slate-100 leading-snug mb-1">
                        {item.title}
                      </h4>
                      {item.summary && item.summary !== item.title && (
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 mb-2">
                          {item.summary}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="text-slate-500 font-semibold truncate">{item.source}</span>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openExternalUrl(item.url);
                          }}
                          className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          Đọc bản gốc
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>

              {filteredTech.length > 10 && (
                <button
                  type="button"
                  onClick={() => void handleToggleTechExpand()}
                  disabled={translatingMore === 'tech'}
                  className="w-full py-2 px-3 rounded-lg bg-[#191f2e] border border-slate-700/60 hover:border-amber-400/45 text-xs font-semibold text-slate-200 hover:text-amber-300 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {translatingMore === 'tech' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang dịch thêm các tin tiếp theo…
                    </>
                  ) : techExpanded ? (
                    'Thu gọn về 10 tin nổi bật ▲'
                  ) : (
                    `Xem thêm (+${filteredTech.length - 10} tin khác) ▼`
                  )}
                </button>
              )}
            </div>

            {/* CỘT PHẢI: Giá Vàng, Tin Thế Giới & Dự Báo Giá Vàng cho L */}
            <div className="rounded-xl p-4 bg-[#131722] border border-rose-500/30 space-y-3.5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-lg leading-none mt-0.5">{goldTargetAvatar}</span>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-rose-300 leading-normal">
                      Giá Vàng &amp; Tin Thế Giới — Dành cho {goldTargetName}
                    </h3>
                    <p className="text-[11px] text-slate-500">Sắp xếp theo độ quan tâm toàn cầu</p>
                  </div>
                </div>
                <span className="badge-gold num-tabular shrink-0">
                  {shownGold.length} / {goldNews.length} tin
                </span>
              </div>

              {/* Khung Giá Vàng Trực Tuyến (Vàng Nhẫn 9999 VN + XAU/USD) */}
              <div className="p-3.5 rounded-xl bg-[#191f2e] border border-amber-400/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-amber-300">
                      🟡 {liveRingQuote ? 'Vàng Nhẫn 9999 (Việt Nam)' : gold9999.label}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {liveRingQuote
                        ? 'Nguồn trực tuyến Vang Today (VND/lượng & XAU/USD)'
                        : gold9999.brandNote}
                    </p>
                  </div>
                  <span className="badge-gold">
                    {liveRingQuote ? '● Trực tuyến' : '○ Dự phòng'}
                  </span>
                </div>

                {liveRingQuote ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 rounded-lg bg-[#131722] border border-slate-800">
                      <p className="text-[11px] text-slate-400">Nhẫn 9999 Mua</p>
                      <p className="text-xs sm:text-sm font-bold text-white mt-0.5 num-tabular">
                        {fmtVndMillions(liveRingQuote.buy)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold mt-0.5 num-tabular ${
                          liveRingQuote.changeBuy >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {fmtVndDelta(liveRingQuote.changeBuy)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-[#131722] border border-slate-800">
                      <p className="text-[11px] text-slate-400">Nhẫn 9999 Bán</p>
                      <p className="text-xs sm:text-sm font-bold text-amber-300 mt-0.5 num-tabular">
                        {fmtVndMillions(liveRingQuote.sell)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold mt-0.5 num-tabular ${
                          liveRingQuote.changeSell >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {fmtVndDelta(liveRingQuote.changeSell)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-[#131722] border border-slate-800">
                      <p className="text-[11px] text-slate-400">Thế giới (XAU)</p>
                      <p className="text-xs sm:text-sm font-bold text-white mt-0.5 num-tabular">
                        {liveXauQuote
                          ? `${liveXauQuote.buy.toLocaleString('vi-VN', {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })} $/oz`
                          : '—'}
                      </p>
                      {liveXauQuote && (
                        <p
                          className={`text-[11px] font-semibold mt-0.5 num-tabular ${
                            liveXauQuote.changeBuy >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {liveXauQuote.changeBuy >= 0 ? '+' : '−'}
                          {Math.abs(liveXauQuote.changeBuy).toFixed(1)} $
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-lg bg-[#131722] border border-slate-800">
                      <p className="text-xs text-slate-400">Giá Mua Vào</p>
                      <p className="text-sm font-bold text-white mt-0.5 num-tabular">{gold9999.buyPrice}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#131722] border border-slate-800">
                      <p className="text-xs text-slate-400">Giá Bán Ra</p>
                      <p className="text-sm font-bold text-amber-300 mt-0.5 num-tabular">{gold9999.sellPrice}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Dự báo giá vàng (dưới bảng giá vàng, trên tin tức vàng) */}
              <GoldNewsForecastCard forecast={goldForecast} />

              {/* 3. Tin tức vàng & thế giới (mặc định 5 tin nổi bật + Xem thêm) */}
              <div className="flex items-center justify-between pt-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                  📰 Tin Tức Vàng &amp; Thế Giới (5 tin nổi bật nhất)
                </h4>
              </div>
              <div className="space-y-2.5">
                {shownGold.map((item, idx) => {
                  const isTop1 = idx === 0;
                  const relatedList = [item.source, ...(item.relatedSources ?? []).map((r) => r.name)].join(', ');
                  const impactBadge =
                    item.impact === 'bullish'
                      ? {
                          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                          text: '↑ Hỗ trợ tăng',
                        }
                      : item.impact === 'bearish'
                        ? {
                            cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
                            text: '↓ Áp lực giảm',
                          }
                        : {
                            cls: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
                            text: '• Trung lập',
                          };

                  return (
                    <article
                      key={item.id}
                      className={`p-3 rounded-lg bg-[#0e1118] border transition-colors hover:bg-[#191f2e] ${
                        isTop1
                          ? 'border-amber-400/55 ring-1 ring-amber-400/15'
                          : 'border-slate-800 hover:border-rose-500/45'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35 num-tabular">
                            🔥 Hot {item.hotScore}
                          </span>
                          {item.coverageCount >= 2 && (
                            <span
                              title={`Các trang cùng đưa tin: ${relatedList}`}
                              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-violet-500/15 text-violet-200 border border-violet-400/30 num-tabular cursor-help"
                            >
                              📰 {item.coverageCount} nguồn đưa tin
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-200 border border-amber-500/25">
                            {item.category}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${impactBadge.cls}`}>
                            {impactBadge.text}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 num-tabular">
                          {fmtHoursAgo(item.hoursAgo)}
                        </span>
                      </div>

                      <h4 className="text-[13.5px] font-bold text-slate-100 leading-snug mb-1">
                        {item.title}
                      </h4>
                      {item.summary && item.summary !== item.title && (
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 mb-2">
                          {item.summary}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="text-slate-500 font-semibold truncate">{item.source}</span>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openExternalUrl(item.url);
                          }}
                          className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          Đọc bản gốc
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>

              {goldNews.length > 5 && (
                <button
                  type="button"
                  onClick={() => void handleToggleGoldExpand()}
                  disabled={translatingMore === 'gold'}
                  className="w-full py-2 px-3 rounded-lg bg-[#191f2e] border border-slate-700/60 hover:border-amber-400/45 text-xs font-semibold text-slate-200 hover:text-amber-300 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {translatingMore === 'gold' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang dịch thêm các tin tiếp theo…
                    </>
                  ) : goldExpanded ? (
                    'Thu gọn về 5 tin nổi bật ▲'
                  ) : (
                    `Xem thêm (+${goldNews.length - 5} tin khác) ▼`
                  )}
                </button>
              )}

              {/* 4. Nhận định giá vàng từ các chuyên gia & tổ chức quốc tế uy tín */}
              <GoldExpertOutlooksCard outlooks={expertOutlooks} />
            </div>
          </div>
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
