import React, { useState, useMemo, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { hasFullNatalProfile } from '../core/auth';
import type {
  NatalChart,
  DailyHoroscope,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import { getNatalChart, getDailyHoroscope } from '../core/tuvi_engine';
import { formatIsoDate } from '../core/date_utils';
import { getNatalAiReadingFromDb } from '../data/db';
import type { NatalAiReadingPayload } from '../data/natal_ai_readings';
import { getProfileFingerprint } from '../data/profile_store';
import { isMenhCung } from '../components/PalaceCard';
import ChartModeBar from '../components/chart/ChartModeBar';
import MobilePalaceDetailCard from '../components/chart/MobilePalaceDetailCard';
import NatalReadingSection from '../components/chart/NatalReadingSection';
import PalaceDetailModal from '../components/chart/PalaceDetailModal';
import PalaceGrid from '../components/chart/PalaceGrid';
import ThienBanCard from '../components/chart/ThienBanCard';
import {
  getStarDesc,
  type OverlayMode,
  type PalaceOverlayMap,
} from '../components/chart/chart_helpers';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';
import { useIsMobileViewport } from '../components/theme/useThemeAssets';
import { emitPalacePulse } from '../components/theme/palacePulse';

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
  // Hiệu ứng Trống đồng: highlight trượt, vụn vàng khi chọn cung, gợn sáng trên nền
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
  const overlayData = useMemo<PalaceOverlayMap | null>(() => {
    if (!horoscope || overlayMode !== 'daily') return null;
    const map: PalaceOverlayMap = new Map();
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
        <div className="card max-md:rounded-[18px] text-center py-10 md:py-12 space-y-3 border-accent/30">
          <p className="text-base font-semibold text-ink">
            Cần đầy đủ Ngày sinh &amp; Giờ sinh Âm lịch để lập Tinh Bàn 12 Cung
          </p>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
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
          <p className="text-red-700 text-sm">{error || 'Không thể tải lá số Tử Vi'}</p>
        </div>
      </div>
    );
  }

  const handlePalaceClick = (idx: number) => {
    setMobileSelectedIdx(idx);
    emitPalacePulse();
    setBurst((b) => ({ idx, n: b.n + 1 }));
    if (!isMobile) {
      setSelectedPalaceIdx((prev) => (prev === idx ? null : idx));
    }
  };

  const activeIdx = isMobile ? mobileSelectedIdx : selectedPalaceIdx;

  const selectedPalace = selectedPalaceIdx !== null ? chart.palaces[selectedPalaceIdx] : undefined;
  const mobileSelectedPalace = chart.palaces[mobileSelectedIdx] ?? chart.palaces[0];

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${containerPadding} space-y-3 md:space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Thanh chế độ Tiên Thiên / Lưu Nhật */}
      <ChartModeBar
        overlayMode={overlayMode}
        overlayDate={overlayDate}
        onModeChange={setOverlayMode}
        onDateChange={setOverlayDate}
      />

      {/* Lá số cá nhân duy nhất */}
      <div className="space-y-3.5 md:space-y-4 min-w-0">
        {/* Mobile ẩn: tên, ngày sinh, Mệnh, Cục và nút Hỏi Đại Sư đã có ở ô Thiên Bàn giữa lưới */}
        <div className="max-md:hidden card py-3 px-4 border-accent/30">
          <div className="flex items-center justify-between flex-wrap gap-2.5 md:gap-3">
            <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
              <span className="text-lg shrink-0">{profile.avatar}</span>
              <span className="ds-display text-sm md:text-base font-bold text-accent-fg truncate py-[0.08em]">
                Lá số của {profile.name}
              </span>
              <span className="text-xs md:text-sm text-ink-soft num-tabular shrink-0">
                {chart.solarDate}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="badge-gold">{chart.soul}</span>
              <span className="badge-sky">{chart.fiveElement}</span>
              <button
                type="button"
                onClick={handleOpenMasterChat}
                className="min-h-[44px] md:min-h-0 px-3 md:px-2.5 py-2 md:py-1 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/40 text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Hỏi Đại Sư Tử Vi AI</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lưới Tinh Bàn 12 Cung vuông 4×4 + Thiên Bàn 2×2 */}
        <PalaceGrid
          palaces={chart.palaces}
          activeIdx={activeIdx}
          overlayData={overlayData}
          burst={burst}
          onPalaceClick={handlePalaceClick}
          center={
            <ThienBanCard
              profile={profile}
              chart={chart}
              overlayDateLabel={horoscope ? formatIsoDate(overlayDate) : undefined}
              onOpenMasterChat={handleOpenMasterChat}
            />
          }
        />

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
          <NatalReadingSection
            natalReading={natalReading}
            readingExpanded={readingExpanded}
            onToggleExpanded={() => setReadingExpanded((v) => !v)}
          />
        )}
      </div>

      {/* Chi tiết 1 cung dạng Popup Modal trên Desktop */}
      {selectedPalace && selectedPalaceIdx !== null && (
        <PalaceDetailModal
          palace={selectedPalace}
          profileName={profile.name}
          overlayStars={overlayData?.get(selectedPalaceIdx)?.stars}
          onClose={() => setSelectedPalaceIdx(null)}
        />
      )}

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
