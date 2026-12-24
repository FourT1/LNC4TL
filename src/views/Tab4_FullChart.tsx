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
import { formatDMY } from '../core/date_utils';
import { getNatalAiReadingFromDb } from '../data/db';
import type { NatalAiReadingPayload } from '../data/natal_ai_readings';
import { getProfileFingerprint } from '../data/profile_store';
import { isMenhCung } from '../components/PalaceCard';
import ChartModeBar from '../components/chart/ChartModeBar';
import MobilePalaceDetailCard from '../components/chart/MobilePalaceDetailCard';
import NatalReadingSection from '../components/chart/NatalReadingSection';
import PalaceGrid from '../components/chart/PalaceGrid';
import ThienBanCard from '../components/chart/ThienBanCard';
import {
  getStarDesc,
  type OverlayMode,
  type PalaceOverlayMap,
} from '../components/chart/chart_helpers';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import { useMasterChatLauncher } from '../components/chat/useMasterChatLauncher';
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
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natal');
  const [overlayDate, setOverlayDate] = useState<Date>(selectedDate);
  /** Index cung hiển thị ở Thẻ Chi Tiết bên dưới lưới 4×4 (mặc định cung Mệnh) */
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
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
    setSelectedIdx(defaultMenhIdx);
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
    ? 'px-3 max-[359px]:px-2 py-3'
    : 'px-3 py-3';

  if (!canRenderFullChart) {
    return (
      <div className={`w-full max-w-7xl mx-auto ${containerPadding} min-w-0 animate-fade-in`}>
        <div className="card text-center py-10 space-y-3 border-accent/30 rounded-[18px]">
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
        <div className="card text-center py-8 rounded-[18px]">
          <p className="text-red-700 text-sm">{error || 'Không thể tải lá số Tử Vi'}</p>
        </div>
      </div>
    );
  }

  const handlePalaceClick = (idx: number) => {
    setSelectedIdx(idx);
    emitPalacePulse();
    setBurst((b) => ({ idx, n: b.n + 1 }));
  };

  const selectedPalace = chart.palaces[selectedIdx] ?? chart.palaces[0];

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${containerPadding} space-y-3 min-w-0 animate-fade-in`}
    >
      {/* Thanh chế độ Tiên Thiên / Lưu Nhật */}
      <ChartModeBar
        overlayMode={overlayMode}
        overlayDate={overlayDate}
        onModeChange={setOverlayMode}
        onDateChange={setOverlayDate}
      />

      {/* Lá số cá nhân duy nhất */}
      <div className="space-y-3.5 !mt-3.5 min-w-0">
        {/* Lưới Tinh Bàn 12 Cung vuông 4×4 + Thiên Bàn 2×2 */}
        <PalaceGrid
          palaces={chart.palaces}
          activeIdx={selectedIdx}
          overlayData={overlayData}
          burst={burst}
          onPalaceClick={handlePalaceClick}
          center={
            <ThienBanCard
              profile={profile}
              chart={chart}
              overlayDateLabel={horoscope ? formatDMY(overlayDate) : undefined}
              onOpenMasterChat={handleOpenMasterChat}
            />
          }
        />

        {/* Thẻ Chi Tiết Cung Đang Chọn ngay dưới lưới 4×4 trên Mobile (Màn 4B, M-CH5) */}
        {selectedPalace && (
          <MobilePalaceDetailCard
            palace={selectedPalace}
            profileName={profile.name}
            overlay={overlayData?.get(selectedIdx)}
            overlayDateLabel={
              overlayMode === 'daily' ? formatDMY(overlayDate) : undefined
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
