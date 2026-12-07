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
import PalaceCard from '../components/PalaceCard';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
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
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natal');
  const [overlayDate, setOverlayDate] = useState<Date>(selectedDate);
  const [selectedPalaceIdx, setSelectedPalaceIdx] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [natalReading, setNatalReading] = useState<NatalAiReadingPayload | null>(null);
  const [readingExpanded, setReadingExpanded] = useState(true);

  const canRenderFullChart = hasFullNatalProfile(profile);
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

  /** Chốt bảo vệ kép trước khi mở Hỏi Đại Sư Tử Vi AI */
  const handleOpenMasterChat = () => {
    if (onRequireProfile) {
      onRequireProfile('Hỏi Đại Sư Tử Vi AI', 'full_chart', () => setChatOpen(true));
    } else if (canRenderFullChart) {
      setChatOpen(true);
    }
  };

  if (!canRenderFullChart) {
    return (
      <div
        className={`w-full max-w-7xl mx-auto ${
          embedded ? 'px-5 pb-5 pt-3' : 'p-5'
        } min-w-0 animate-fade-in`}
      >
        <div className="card text-center py-12 space-y-3 border-amber-500/30">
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
              className="btn-primary inline-flex items-center gap-1.5 mx-auto"
            >
              <Sparkles className="w-4 h-4" />
              <span>Hoàn thiện hồ sơ lá số</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (error || !chart || chart.palaces.length === 0) {
    return (
      <div
        className={`w-full max-w-7xl mx-auto ${
          embedded ? 'px-5 pb-5 pt-3' : 'p-5'
        } min-w-0 animate-fade-in`}
      >
        <div className="card text-center py-8">
          <p className="text-red-400 text-sm">❌ {error || 'Không thể tải lá số Tử Vi'}</p>
        </div>
      </div>
    );
  }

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
      grid[pos.row][pos.col] = (
        <PalaceCard
          key={idx}
          palace={palace}
          isActive={selectedPalaceIdx === idx}
          onClick={() => setSelectedPalaceIdx(selectedPalaceIdx === idx ? null : idx)}
          overlay={overlay}
        />
      );
    });

    const centerContent = (
      <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-[#0e1118]/70 border border-slate-700/40 rounded-xl p-5 flex flex-col items-center justify-center text-center leading-relaxed shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="text-3xl mb-1.5">{profile.avatar}</div>
        <h3 className="text-xl font-bold text-amber-400">{profile.name}</h3>
        <p className="text-sm text-slate-400 mt-1 num-tabular">Sinh: {chart.solarDate}</p>
        <p className="text-sm text-slate-400">Âm: {chart.lunarDate}</p>
        <div className="mt-3 space-y-1 text-center">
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
          <div className="mt-2.5 pt-2 border-t border-slate-700/40 text-center">
            <p className="text-xs text-sky-400 num-tabular">
              Lưu Nhật: {formatIsoDate(overlayDate)}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={handleOpenMasterChat}
          className="mt-3 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-all flex items-center gap-1.5 focus-ring"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Hỏi Đại Sư Tử Vi AI</span>
        </button>
      </div>
    );

    return (
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] auto-rows-[minmax(160px,auto)] gap-2 w-full min-w-0">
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
        className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm"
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
              className="p-1 text-slate-400 hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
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

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-5 pb-5 pt-3' : 'p-5'
      } space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Thanh chế độ Tiên Thiên / Lưu Nhật */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-xs text-slate-400">
          Bấm vào bất kỳ cung nào trên Tinh Bàn 12 cung để xem chi tiết chính tinh, phụ tinh &amp;
          Tứ Hóa.
        </p>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 p-1 rounded-lg bg-[#0e1118] border border-slate-800">
            <button
              type="button"
              onClick={() => setOverlayMode('natal')}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
                overlayMode === 'natal'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Tiên Thiên
            </button>
            <button
              type="button"
              onClick={() => setOverlayMode('daily')}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
                overlayMode === 'daily'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Lưu Nhật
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
              className="input-field w-auto text-xs py-1.5 px-2.5 num-tabular"
            />
          )}
        </div>
      </div>

      {/* Lá số cá nhân duy nhất */}
      <div className="space-y-4 min-w-0">
        <div className="card py-3 px-4 border-amber-500/30">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-lg">{profile.avatar}</span>
              <span className="text-base font-bold text-amber-400">
                Lá số của {profile.name}
              </span>
              <span className="text-sm text-slate-400 num-tabular">{chart.solarDate}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="badge-gold">{chart.soul}</span>
              <span className="badge-sky">{chart.fiveElement}</span>
              <button
                type="button"
                onClick={handleOpenMasterChat}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Hỏi Đại Sư Tử Vi AI</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lưới Tinh Bàn 12 Cung */}
        {renderGrid()}

        {/* Luận giải Lá số Tiên Thiên & Vận hạn tháng từ CSDL cá nhân */}
        {natalReading && natalReading.sections.length > 0 && (
          <div className="card border-amber-500/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <h3 className="text-base font-bold text-amber-300">{natalReading.title}</h3>
                </div>
                {natalReading.subtitle && (
                  <p className="text-xs text-slate-400 mt-0.5">{natalReading.subtitle}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="badge-gold num-tabular">Kỳ {natalReading.periodKey}</span>
                <button
                  type="button"
                  onClick={() => setReadingExpanded((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                >
                  {readingExpanded ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Thu gọn</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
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
                    className="rounded-xl bg-[#0e1118]/80 border border-slate-800 p-4 space-y-2"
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

      {/* Chi tiết 1 cung khi bấm */}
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
