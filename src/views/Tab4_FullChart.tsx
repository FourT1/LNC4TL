import React, { useState, useMemo, useEffect } from 'react';
import { X, Sparkles, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { hasFullNatalProfile } from '../core/auth';
import type {
  NatalChart,
  DailyHoroscope,
  StarData,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import { getNatalChart, getDailyHoroscope } from '../core/tuvi_engine';
import { formatIsoDate } from '../core/date_utils';
import { getNatalAiReadingFromDb } from '../data/db';
import type { NatalAiReadingPayload } from '../data/natal_ai_readings';
import { getProfileFingerprint } from '../data/profile_store';
import PalaceCard, { isMenhCung } from '../components/PalaceCard';
import MobilePalaceDetailCard from '../components/chart/MobilePalaceDetailCard';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';
import { useIsMobileViewport } from '../components/theme/useThemeAssets';
import { emitPalacePulse, useChartBackdrop } from '../components/theme/chartBackdrop';
import { HighlightPill } from '../components/vendor/animate-ui/HighlightPill';
import { Particles, ParticlesEffect } from '../components/vendor/animate-ui/Particles';
import rules from '../data/rules_dictionary.json';

export interface Tab4Props {
  profile: PersonProfile;
  selectedDate: Date;
  onRequireProfile?: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
  embedded?: boolean;
}

/**
 * Bố cục Tinh Bàn 4x4 truyền thống: 12 cung ở viền ngoài, 2x2 ở giữa là Thiên Bàn.
 *
 *   Hàng 0: [P4]  [P5]  [P6]  [P7]
 *   Hàng 1: [P3]  [---CENTER--]  [P8]
 *   Hàng 2: [P2]  [---CENTER--]  [P9]
 *   Hàng 3: [P1]  [P12] [P11] [P10]
 */
const palaceGridPositions: { row: number; col: number }[] = [
  { row: 3, col: 0 }, // P1 = index 0 → dưới-trái
  { row: 2, col: 0 }, // P2
  { row: 1, col: 0 }, // P3
  { row: 0, col: 0 }, // P4 → trên-trái
  { row: 0, col: 1 }, // P5
  { row: 0, col: 2 }, // P6
  { row: 0, col: 3 }, // P7 → trên-phải
  { row: 1, col: 3 }, // P8
  { row: 2, col: 3 }, // P9
  { row: 3, col: 3 }, // P10 → dưới-phải
  { row: 3, col: 2 }, // P11
  { row: 3, col: 1 }, // P12
];

type OverlayMode = 'natal' | 'daily';

/** Tra cứu mô tả ngắn của sao từ từ điển Tử Vi */
const getStarDesc = (name: string): string | null => {
  const starDescs = rules.starDescriptions as Record<string, { shortDesc?: string }>;
  if (starDescs && starDescs[name]) {
    return starDescs[name].shortDesc ?? null;
  }
  return null;
};

const Tab4_FullChart: React.FC<Tab4Props> = ({
  profile,
  selectedDate,
  onRequireProfile,
  embedded = false,
}) => {
  const canRenderFullChart = hasFullNatalProfile(profile);
  const isMobile = useIsMobileViewport();
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natal');
  const [overlayDate, setOverlayDate] = useState<Date>(selectedDate);
  /** Index cung mở popup trên Desktop (null = đóng, không tự bật che màn hình) */
  const [selectedPalaceIdx, setSelectedPalaceIdx] = useState<number | null>(null);
  /** Index cung hiển thị ở Thẻ Chi Tiết bên dưới lưới 4×4 trên Mobile (M-CH5: mặc định cung Mệnh) */
  const [mobileSelectedIdx, setMobileSelectedIdx] = useState<number>(0);
  /** Chốt bảo vệ kép trước khi mở Hỏi Đại Sư Tử Vi AI */
  const { chatOpen, setChatOpen, openMasterChat: handleOpenMasterChat } =
    useMasterChatLauncher(onRequireProfile, canRenderFullChart);
  const [natalReading, setNatalReading] = useState<NatalAiReadingPayload | null>(null);
  // Mặc định thu gọn luận giải AI để UI gọn; người dùng bấm "Mở rộng" khi muốn đọc
  const [readingExpanded, setReadingExpanded] = useState(false);
  // DEMO Trống đồng: highlight trượt, vụn vàng khi chọn cung, gợn sáng trên nền
  const [chartBackdrop] = useChartBackdrop();
  const dongSon = chartBackdrop === 'drum';
  /** Lần bung vụn vàng gần nhất: cung nào và đếm số lần (đổi key để chạy lại hiệu ứng). */
  const [burst, setBurst] = useState<{ idx: number; n: number }>({ idx: -1, n: 0 });

  const profileFp = getProfileFingerprint(profile);
  const readingYear = overlayDate.getFullYear();
  const readingMonth = overlayDate.getMonth() + 1;

  // Đồng bộ ngày Lưu Nhật khi thay đổi từ TopWorkspaceBar
  useEffect(() => {
    setOverlayDate(selectedDate);
  }, [selectedDate]);

  // Nạp bản Luận giải Lá số & Vận hạn tháng từ SQLite (tự làm mới khi đổi hồ sơ hoặc tháng)
  useEffect(() => {
    if (!canRenderFullChart) {
      setNatalReading(null);
      return;
    }
    let cancelled = false;
    getNatalAiReadingFromDb(profile, readingYear, readingMonth)
      .then((payload) => {
        if (!cancelled) setNatalReading(payload);
      })
      .catch((err) => {
        console.error('[Tab4] Load natal AI reading error:', err);
        if (!cancelled) setNatalReading(null);
      });
    return () => {
      cancelled = true;
    };
  }, [profile, profileFp, readingYear, readingMonth, canRenderFullChart]);

  // Tính lá số tiên thiên của chủ tài khoản
  const { chart, error } = useMemo<{ chart: NatalChart | null; error: string | null }>(() => {
    if (!canRenderFullChart) {
      return { chart: null, error: null };
    }
    try {
      return { chart: getNatalChart(profile), error: null };
    } catch (err) {
      console.error('Chart error:', err);
      return {
        chart: null,
        error: err instanceof Error ? err.message : 'Lỗi tải lá số',
      };
    }
  }, [profile, canRenderFullChart]);

  // Tìm index cung Mệnh làm cung mặc định cho thẻ chi tiết trên Mobile (M-CH5)
  const defaultMenhIdx = useMemo<number>(() => {
    if (!chart || chart.palaces.length === 0) return 0;
    const idx = chart.palaces.findIndex((p) => isMenhCung(p.name));
    return idx >= 0 ? idx : 0;
  }, [chart]);

  useEffect(() => {
    setMobileSelectedIdx(defaultMenhIdx);
    setSelectedPalaceIdx(null);
  }, [profileFp, defaultMenhIdx]);

  // Tính sao Lưu Nhật của ngày đang chọn
  const fullDailyHoroscope = useMemo<DailyHoroscope | null>(() => {
    if (!canRenderFullChart) return null;
    try {
      const y = overlayDate.getFullYear();
      const m = overlayDate.getMonth() + 1;
      const d = overlayDate.getDate();
      return getDailyHoroscope(profile, `${y}-${m}-${d}`);
    } catch (err) {
      console.error('Horoscope overlay error:', err);
      return null;
    }
  }, [profile, overlayDate, canRenderFullChart]);

  const horoscope = overlayMode === 'daily' ? fullDailyHoroscope : null;

  // Ánh xạ sao lưu theo từng cung
  const overlayData = useMemo(() => {
    if (!horoscope || overlayMode !== 'daily') return null;
    const map = new Map<number, { stars: StarData[]; mutagens: string[] }>();
    for (const overlay of horoscope.daily.palaceOverlays) {
      map.set(overlay.palaceIndex, {
        stars: overlay.stars,
        mutagens: overlay.mutagens,
      });
    }
    return map;
  }, [horoscope, overlayMode]);

  const containerPadding = embedded
    ? 'px-3 py-3 md:px-5 md:pb-5 md:pt-3'
    : 'px-3 py-3 md:p-5';

  if (!canRenderFullChart) {
    return (
      <div className={`w-full max-w-7xl mx-auto ${containerPadding} min-w-0 animate-fade-in`}>
        <div className="card max-md:rounded-[18px] text-center py-10 md:py-12 space-y-3 border-amber-500/30">
          <p className="text-base font-semibold text-white">
            Cần đầy đủ Ngày sinh &amp; Giờ sinh Âm lịch để lập Tinh Bàn 12 Cung
          </p>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Vui lòng bổ sung ngày giờ sinh vào hồ sơ cá nhân để hệ thống an sao chính xác 12 cung
            và kích hoạt Đại Sư Tử Vi AI.
          </p>
          {onRequireProfile && (
            <button
              type="button"
              onClick={() => onRequireProfile('Tinh Bàn 12 Cung', 'full_chart', () => {})}
              className="btn-primary min-h-[44px] inline-flex items-center justify-center gap-1.5 mx-auto focus-ring"
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Hoàn thiện hồ sơ lá số</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (error || !chart || chart.palaces.length === 0) {
    return (
      <div className={`w-full max-w-7xl mx-auto ${containerPadding} min-w-0 animate-fade-in`}>
        <div className="card max-md:rounded-[18px] text-center py-8">
          <p className="text-red-400 text-sm">{error || 'Không thể tải lá số Tử Vi'}</p>
        </div>
      </div>
    );
  }

  const handlePalaceClick = (idx: number) => {
    setMobileSelectedIdx(idx);
    if (dongSon) {
      emitPalacePulse();
      setBurst((b) => ({ idx, n: b.n + 1 }));
    }
    if (!isMobile) {
      setSelectedPalaceIdx((prev) => (prev === idx ? null : idx));
    }
  };

  const activeIdx = isMobile ? mobileSelectedIdx : selectedPalaceIdx;

  const renderGrid = () => {
    const grid: (React.ReactNode | null)[][] = [
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];

    chart.palaces.forEach((palace, idx) => {
      if (idx >= 12) return;
      const pos = palaceGridPositions[idx];
      const overlay = overlayData?.get(idx);
      const card = (
        <PalaceCard
          key={idx}
          palace={palace}
          isActive={activeIdx === idx}
          onClick={() => handlePalaceClick(idx)}
          overlay={overlay}
        />
      );
      grid[pos.row][pos.col] = dongSon ? (
        // Vụn vàng bung từ giữa cung vừa chạm (Animate UI · particles)
        <Particles key={idx} className="h-full min-w-0" animate={burst.idx === idx}>
          {card}
          <ParticlesEffect
            key={burst.n}
            count={10}
            radius={46}
            duration={0.9}
            holdDelay={0.02}
            style={{ top: '50%' }}
            className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(253,230,138,0.9)] z-20"
          />
        </Particles>
      ) : (
        card
      );
    });

    const centerContent = (
      <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-obsidian-rail/60 md:bg-[#0e1118]/50 backdrop-blur-md border border-accent/45 md:border-slate-700/40 rounded-xl p-2 md:p-5 flex flex-col items-center justify-center text-center leading-snug md:leading-relaxed shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="hidden md:block text-3xl mb-1.5">{profile.avatar}</div>
        <h3 className="ds-display text-xs md:text-xl font-bold text-amber-400 truncate py-[0.08em] max-w-full">
          {profile.name}
        </h3>
        <p className="text-[11px] md:text-sm text-slate-300 md:text-slate-400 mt-0.5 md:mt-1 num-tabular truncate py-[0.08em] max-w-full">
          <span className="hidden md:inline">Sinh: </span>
          {chart.solarDate}
        </p>
        <p className="hidden md:block text-sm text-slate-400">Âm: {chart.lunarDate}</p>

        {/* Tóm tắt Mệnh / Thân / Cục gọn cho Mobile 320px–390px, đầy đủ trên Desktop */}
        <div className="md:hidden mt-1 space-y-0.5 text-center max-w-full">
          <p className="text-[11px] truncate py-[0.08em]">
            <span className="text-slate-400">Mệnh:</span>{' '}
            <span className="text-amber-300 font-medium">{chart.soul}</span>
          </p>
          <p className="text-[11px] text-sky-300 truncate py-[0.08em]">{chart.fiveElement}</p>
        </div>

        <div className="hidden md:block mt-3 space-y-1 text-center">
          <p className="text-sm">
            <span className="text-slate-400">Mệnh:</span>{' '}
            <span className="text-amber-400 font-medium">{chart.soul}</span>
          </p>
          <p className="text-sm">
            <span className="text-slate-400">Thân:</span>{' '}
            <span className="text-slate-200">{chart.body}</span>
          </p>
          <p className="text-sm">
            <span className="text-slate-400">Ngũ hành cục:</span>{' '}
            <span className="text-sky-400">{chart.fiveElement}</span>
          </p>
        </div>

        {overlayMode === 'daily' && horoscope && (
          <div className="mt-1 md:mt-2.5 pt-1 md:pt-2 border-t border-slate-700/40 text-center max-w-full">
            <p className="text-[11px] md:text-xs text-sky-400 num-tabular truncate py-[0.08em]">
              <span className="hidden md:inline">Lưu Nhật: </span>
              {formatIsoDate(overlayDate)}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleOpenMasterChat}
          className="mt-1.5 md:mt-3 min-h-[36px] md:min-h-0 px-2.5 md:px-3 py-1 md:py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] md:text-xs font-semibold transition-all inline-flex items-center justify-center gap-1 md:gap-1.5 max-w-full focus-ring"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="md:hidden truncate py-[0.08em]">Hỏi Đại Sư AI</span>
          <span className="hidden md:inline">Hỏi Đại Sư Tử Vi AI</span>
        </button>
      </div>
    );

    return (
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-1 md:gap-2 auto-rows-[minmax(88px,auto)] md:auto-rows-[minmax(160px,auto)] w-full min-w-0">
        {grid[0].map((cell, col) => (
          <div key={`0-${col}`} className="min-w-0 h-full">
            {cell}
          </div>
        ))}
        <div className="min-w-0 h-full">{grid[1][0]}</div>
        {centerContent}
        <div className="min-w-0 h-full">{grid[1][3]}</div>
        <div className="min-w-0 h-full">{grid[2][0]}</div>
        <div className="min-w-0 h-full">{grid[2][3]}</div>
        {grid[3].map((cell, col) => (
          <div key={`3-${col}`} className="min-w-0 h-full">
            {cell}
          </div>
        ))}
      </div>
    );
  };

  const renderPalaceDetail = () => {
    if (selectedPalaceIdx === null) return null;
    const palace = chart.palaces[selectedPalaceIdx];
    if (!palace) return null;

    const allStars = [
      ...palace.majorStars.map((s) => ({ ...s, category: 'Chính tinh' })),
      ...palace.minorStars.map((s) => ({ ...s, category: 'Phụ tinh' })),
      ...palace.adjectiveStars.map((s) => ({ ...s, category: 'Tạp diệu' })),
    ];

    return (
      <div
        className="hidden md:flex fixed inset-0 z-40 items-center justify-center p-6 bg-black/50 backdrop-blur-sm"
        onClick={() => setSelectedPalaceIdx(null)}
      >
        <div
          className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-[85vh] overflow-y-auto leading-relaxed"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50 sticky top-0 bg-slate-900">
            <div>
              <h3 className="text-base font-bold text-white">
                {palace.name} — {profile.name}
              </h3>
              <p className="text-sm text-slate-400">{palace.ganZhi}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPalaceIdx(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 focus-ring"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="p-6 space-y-3">
            {allStars.length === 0 ? (
              <p className="text-sm text-slate-500">Không có sao trong cung này</p>
            ) : (
              allStars.map((star, i) => {
                const desc = getStarDesc(star.name);
                return (
                  <div
                    key={i}
                    className="bg-slate-800/50 rounded-lg px-4 py-3 border border-slate-700/30"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base text-white font-medium">{star.name}</span>
                        <span className="text-sm text-slate-500">{star.category}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {star.brightness && (
                          <span
                            className={`text-sm ${
                              star.brightness === 'Miếu' || star.brightness === '廟'
                                ? 'text-emerald-400'
                                : star.brightness === 'Vượng' || star.brightness === '旺'
                                ? 'text-sky-400'
                                : star.brightness === 'Đắc' || star.brightness === '得'
                                ? 'text-amber-400'
                                : star.brightness === 'Hãm' || star.brightness === '陷'
                                ? 'text-red-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {star.brightness}
                          </span>
                        )}
                        {star.mutagen && (
                          <span
                            className={`text-sm font-bold ${
                              star.mutagen === 'Lộc' || star.mutagen === '禄'
                                ? 'text-emerald-400'
                                : star.mutagen === 'Quyền' || star.mutagen === '权'
                                ? 'text-red-400'
                                : star.mutagen === 'Khoa' || star.mutagen === '科'
                                ? 'text-sky-400'
                                : 'text-orange-400'
                            }`}
                          >
                            Hóa {star.mutagen}
                          </span>
                        )}
                      </div>
                    </div>
                    {desc && (
                      <p className="text-base text-slate-400 mt-1 leading-relaxed">{desc}</p>
                    )}
                  </div>
                );
              })
            )}

            {/* Sao Lưu Nhật */}
            {overlayData && overlayData.has(selectedPalaceIdx) && (
              <div className="pt-2 border-t border-sky-500/20">
                <h4 className="text-sm font-bold text-sky-400 mb-2">Sao Lưu Nhật</h4>
                {overlayData.get(selectedPalaceIdx)!.stars.map((star, i) => {
                  const desc = getStarDesc(star.name);
                  return (
                    <div
                      key={`ov-${i}`}
                      className="bg-sky-500/5 rounded-lg px-3 py-2 border border-sky-500/20 mb-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-sky-300 font-medium">{star.name}</span>
                        {star.brightness && (
                          <span className="text-sm text-slate-400">{star.brightness}</span>
                        )}
                      </div>
                      {desc && (
                        <p className="text-base text-slate-400 mt-1 leading-relaxed">{desc}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const mobileSelectedPalace = chart.palaces[mobileSelectedIdx] ?? chart.palaces[0];

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${containerPadding} space-y-3 md:space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Thanh chế độ Tiên Thiên / Lưu Nhật */}
      <div className="flex items-center justify-between flex-wrap gap-2.5 md:gap-3">
        <p className="hidden md:block text-xs text-slate-400">
          Chạm vào cung bất kỳ trên Tinh Bàn 12 cung để xem chi tiết chính tinh, phụ tinh &amp; Tứ
          Hóa.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex gap-1 p-1 rounded-lg bg-obsidian-rail border border-slate-800">
            <button
              type="button"
              onClick={() => setOverlayMode('natal')}
              className={`relative min-h-[34px] md:min-h-0 px-3.5 md:px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
                overlayMode === 'natal'
                  ? dongSon
                    ? 'text-amber-300 border border-transparent'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {dongSon && overlayMode === 'natal' && (
                <HighlightPill
                  group="overlay-mode"
                  className="rounded-md bg-amber-500/20 border border-amber-500/40"
                />
              )}
              <span className="relative z-10">Tiên Thiên</span>
            </button>
            <button
              type="button"
              onClick={() => setOverlayMode('daily')}
              className={`relative min-h-[34px] md:min-h-0 px-3.5 md:px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
                overlayMode === 'daily'
                  ? dongSon
                    ? 'text-sky-300 border border-transparent'
                    : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {dongSon && overlayMode === 'daily' && (
                <HighlightPill
                  group="overlay-mode"
                  className="rounded-md bg-sky-500/20 border border-sky-500/40"
                />
              )}
              <span className="relative z-10">Lưu Nhật</span>
            </button>
          </div>

          {overlayMode === 'daily' && (
            <input
              type="date"
              value={formatIsoDate(overlayDate)}
              onChange={(e) => {
                if (e.target.value) {
                  setOverlayDate(new Date(`${e.target.value}T00:00:00`));
                }
              }}
              className="input-field w-auto min-h-[40px] md:min-h-0 text-base md:text-xs py-1.5 px-2.5 num-tabular"
            />
          )}
        </div>
      </div>

      {/* Lá số cá nhân duy nhất */}
      <div className="space-y-3.5 md:space-y-4 min-w-0">
        {/* Mobile ẩn: tên, ngày sinh, Mệnh, Cục và nút Hỏi Đại Sư đã có ở ô Thiên Bàn giữa lưới */}
        <div className="max-md:hidden card py-3 px-4 border-amber-500/30">
          <div className="flex items-center justify-between flex-wrap gap-2.5 md:gap-3">
            <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
              <span className="text-lg shrink-0">{profile.avatar}</span>
              <span className="ds-display text-sm md:text-base font-bold text-amber-400 truncate py-[0.08em]">
                Lá số của {profile.name}
              </span>
              <span className="text-xs md:text-sm text-slate-400 num-tabular shrink-0">
                {chart.solarDate}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="badge-gold">{chart.soul}</span>
              <span className="badge-sky">{chart.fiveElement}</span>
              <button
                type="button"
                onClick={handleOpenMasterChat}
                className="min-h-[44px] md:min-h-0 px-3 md:px-2.5 py-2 md:py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Hỏi Đại Sư Tử Vi AI</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lưới Tinh Bàn 12 Cung vuông 4×4 + Thiên Bàn 2×2 */}
        {renderGrid()}

        {/* Thẻ Chi Tiết Cung Đang Chọn ngay dưới lưới 4×4 trên Mobile (Màn 4B, M-CH5) */}
        {mobileSelectedPalace && (
          <MobilePalaceDetailCard
            palace={mobileSelectedPalace}
            profileName={profile.name}
            overlay={overlayData?.get(mobileSelectedIdx)}
            overlayDateLabel={
              overlayMode === 'daily' ? formatIsoDate(overlayDate) : undefined
            }
            getStarDesc={getStarDesc}
          />
        )}

        {/* Luận giải Lá số Tiên Thiên & Vận hạn tháng từ CSDL cá nhân */}
        {natalReading && natalReading.sections.length > 0 && (
          <div className="card max-md:rounded-[16px] max-md:p-3.5 border-amber-500/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BookOpen
                    className="w-4 h-4 text-amber-400 shrink-0"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm md:text-base font-bold text-amber-300">
                    {natalReading.title}
                  </h3>
                </div>
                {natalReading.subtitle && (
                  <p className={`text-xs text-slate-400 mt-0.5 ${readingExpanded ? '' : 'max-md:hidden'}`}>
                    {natalReading.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="badge-gold num-tabular">Kỳ {natalReading.periodKey}</span>
                <button
                  type="button"
                  onClick={() => setReadingExpanded((v) => !v)}
                  className="min-h-[36px] md:min-h-0 px-3 md:px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-1 transition-colors focus-ring"
                >
                  {readingExpanded ? (
                    <>
                      <ChevronUp className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
                      <span>Thu gọn</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
                      <span>Mở rộng</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {readingExpanded && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                {natalReading.sections.map((sec, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-xl bg-obsidian-rail/80 border border-slate-800 p-3.5 md:p-4 space-y-2"
                  >
                    <h4 className="text-sm font-bold text-amber-300">{sec.heading}</h4>
                    <div className="space-y-1.5">
                      {sec.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="text-sm text-slate-300 leading-relaxed">
                          {p}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chi tiết 1 cung dạng Popup Modal trên Desktop */}
      {selectedPalaceIdx !== null && renderPalaceDetail()}

      {/* Hỏi Đại Sư Tử Vi AI Modal */}
      <MasterTuViChatModal
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        profile={profile}
        chart={chart}
        horoscope={fullDailyHoroscope}
        selectedDate={overlayDate}
      />
    </div>
  );
};

export default Tab4_FullChart;
