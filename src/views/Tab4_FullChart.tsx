import React, { useState, useMemo, useEffect } from 'react';
import { X, Sparkles, Heart } from 'lucide-react';
import type {
  PersonId,
  NatalChart,
  DailyHoroscope,
  StarData,
  PersonProfile,
} from '../core/types';
import { getNatalChart, getDailyHoroscope } from '../core/tuvi_engine';
import PalaceCard from '../components/PalaceCard';
import MasterTuViChatModal from '../components/MasterTuViChatModal';
import profiles from '../data/profiles.json';
import rules from '../data/rules_dictionary.json';

interface Tab4Props {
  selectedPeople: PersonId[];
  selectedDate: Date;
  onOpenSynastry?: () => void;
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

const formatDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

type OverlayMode = 'natal' | 'daily';

// Get star description from rules
const getStarDesc = (name: string): string | null => {
  const starDescs = (rules as any).starDescriptions;
  if (starDescs && starDescs[name]) {
    return starDescs[name].shortDesc;
  }
  return null;
};

interface SingleChartSectionProps {
  person: PersonId;
  overlayMode: OverlayMode;
  overlayDate: Date;
  selectedDate: Date;
  onOpenSynastry?: () => void;
}

/** Một lá số hoàn chỉnh (thanh thông tin + nút Luận lá số ở giữa + lưới 12 cung + popup). */
const SingleChartSection: React.FC<SingleChartSectionProps> = ({
  person,
  overlayMode,
  overlayDate,
  selectedDate,
  onOpenSynastry,
}) => {
  const [selectedPalaceIdx, setSelectedPalaceIdx] = useState<number | null>(null);
  const [showReading, setShowReading] = useState(false);

  const profile = (person === 'T' ? profiles.T : profiles.L) as PersonProfile;
  const isT = person === 'T';

  // Tính lá số tiên thiên
  const { chart, error } = useMemo<{ chart: NatalChart | null; error: string | null }>(() => {
    try {
      return { chart: getNatalChart(profile as any), error: null };
    } catch (err) {
      console.error('Chart error:', err);
      return {
        chart: null,
        error: err instanceof Error ? err.message : 'Lỗi tải lá số',
      };
    }
  }, [profile]);

  // Tính sao Lưu Nhật của ngày đang chọn (phục vụ cả chế độ Lưu Nhật và Chuyên Gia Tử Vi AI tự động bấm độn)
  const fullDailyHoroscope = useMemo<DailyHoroscope | null>(() => {
    try {
      const y = overlayDate.getFullYear();
      const m = overlayDate.getMonth() + 1;
      const d = overlayDate.getDate();
      return getDailyHoroscope(profile as any, `${y}-${m}-${d}`);
    } catch (err) {
      console.error('Horoscope overlay error:', err);
      return null;
    }
  }, [profile, overlayDate]);

  const horoscope = overlayMode === 'daily' ? fullDailyHoroscope : null;

  // Map sao lưu theo từng cung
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

  if (error || !chart) {
    return (
      <div className="card text-center py-8">
        <p className="text-red-400 text-sm">❌ {error || 'Không thể tải lá số'}</p>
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
          onOpenSynastry={onOpenSynastry}
          overlay={overlay}
        />
      );
    });

    const centerContent = (
      <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-[#0e1118]/70 border border-slate-700/40 rounded-xl p-5 flex flex-col items-center justify-center text-center leading-relaxed shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="text-3xl mb-1.5">{profile.avatar}</div>
        <h3 className={`text-xl font-bold ${isT ? 'text-amber-400' : 'text-rose-400'}`}>
          {profile.name}
        </h3>
        <p className="text-sm text-slate-400 mt-1 num-tabular">
          Sinh: {chart.solarDate}
        </p>
        <p className="text-sm text-slate-400">
          Âm: {chart.lunarDate}
        </p>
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
            <p className="text-xs text-sky-400 num-tabular">Lưu Nhật: {formatDate(overlayDate)}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowReading(true)}
          className="mt-3 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-all flex items-center gap-1.5 focus-ring"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Hỏi Đại Sư Tử Vi</span>
        </button>
      </div>
    );

    return (
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] auto-rows-[minmax(160px,auto)] gap-2 w-full min-w-0">
        {grid[0].map((cell, col) => (
          <div key={`0-${col}`} className="min-w-0 h-full">{cell}</div>
        ))}
        <div className="min-w-0 h-full">{grid[1][0]}</div>
        {centerContent}
        <div className="min-w-0 h-full">{grid[1][3]}</div>
        <div className="min-w-0 h-full">{grid[2][0]}</div>
        <div className="min-w-0 h-full">{grid[2][3]}</div>
        {grid[3].map((cell, col) => (
          <div key={`3-${col}`} className="min-w-0 h-full">{cell}</div>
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

    const isPhuThe =
      palace.name === 'Phu Thê' ||
      palace.name.includes('Phu Thê') ||
      palace.name.includes('夫妻');

    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm"
        onClick={() => setSelectedPalaceIdx(null)}
      >
        <div
          className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-[85vh] overflow-y-auto leading-relaxed"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 px-6 py-4 border-b border-slate-700/50 sticky top-0 bg-slate-900">
            <div>
              <h3 className="text-base font-bold text-white">
                {palace.name} — {profile.name}
              </h3>
              <p className="text-sm text-slate-400">{palace.ganZhi}</p>
            </div>
            <div className="flex items-center gap-2">
              {isPhuThe && onOpenSynastry && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPalaceIdx(null);
                    onOpenSynastry();
                  }}
                  title="So sánh nhân duyên tiền định với người thương"
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-ring"
                >
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/40" />
                  <span>Nhân duyên</span>
                </button>
              )}
              <button
                onClick={() => setSelectedPalaceIdx(null)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
                        <span className="text-base text-white font-medium">
                          {star.name}
                        </span>
                        <span className="text-sm text-slate-500">
                          {star.category}
                        </span>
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

            {/* Overlay stars */}
            {overlayData && overlayData.has(selectedPalaceIdx) && (
              <div className="pt-2 border-t border-sky-500/20">
                <h4 className="text-sm font-bold text-sky-400 mb-2">
                  Sao Lưu Nhật
                </h4>
                {overlayData.get(selectedPalaceIdx)!.stars.map((star, i) => {
                  const desc = getStarDesc(star.name);
                  return (
                    <div
                      key={`ov-${i}`}
                      className="bg-sky-500/5 rounded-lg px-3 py-2 border border-sky-500/20 mb-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-sky-300 font-medium">
                          {star.name}
                        </span>
                        {star.brightness && (
                          <span className="text-sm text-slate-400">
                            {star.brightness}
                          </span>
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
    <div className="space-y-3 min-w-0">
      {/* Chart Info Bar gộp trực tiếp nút Luận Giải Lá Số AI giúp tiết kiệm chiều dọc màn hình PC */}
      <div className={`card py-3 px-4 ${isT ? 'border-amber-500/30' : 'border-rose-500/30'}`}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-lg">{profile.avatar}</span>
            <span className={`text-base font-bold ${isT ? 'text-amber-400' : 'text-rose-400'}`}>
              Lá số của {profile.name}
            </span>
            <span className="text-sm text-slate-400 num-tabular">{chart.solarDate}</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="badge-gold">{chart.soul}</span>
            <span className="badge-sky">{chart.fiveElement}</span>
            <button
              type="button"
              onClick={() => setShowReading(true)}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 text-xs font-bold hover:from-amber-300 hover:to-yellow-300 shadow-md shadow-amber-500/20 transition-all flex items-center gap-1.5 focus-ring"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Luận Giải Lá Số AI
            </button>
          </div>
        </div>
      </div>

      {/* Chart Grid */}
      {renderGrid()}

      {/* Palace Detail Modal */}
      {selectedPalaceIdx !== null && renderPalaceDetail()}

      {/* Chuyên Gia Tử Vi AI Modal (Thay thế bản 5 mục tĩnh cũ, tự động luận ngay khi mở) */}
      <MasterTuViChatModal
        isOpen={showReading}
        onClose={() => setShowReading(false)}
        profile={profile}
        chart={chart}
        horoscope={fullDailyHoroscope}
        selectedDate={overlayDate}
        isT={isT}
      />
    </div>
  );
};

const Tab4_FullChart: React.FC<Tab4Props> = ({
  selectedPeople,
  selectedDate,
  onOpenSynastry,
  embedded = false,
}) => {
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natal');
  const [overlayDate, setOverlayDate] = useState<Date>(selectedDate);

  // Đồng bộ ngày Lưu Nhật khi thay đổi từ TopWorkspaceBar
  useEffect(() => {
    setOverlayDate(selectedDate);
  }, [selectedDate]);

  return (
    <div
      className={`w-full max-w-7xl mx-auto ${
        embedded ? 'px-5 pb-5 pt-3' : 'p-5'
      } space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Thanh chế độ Tiên Thiên / Lưu Nhật gọn sát phải */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-xs text-slate-400">
          Bấm vào bất kỳ cung nào trên Tinh Bàn 12 cung để xem chi tiết chính tinh, phụ tinh &amp; Tứ Hóa.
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
              value={formatDate(overlayDate)}
              onChange={(e) => setOverlayDate(new Date(e.target.value + 'T00:00:00'))}
              className="input-field w-auto text-xs py-1.5 px-2.5 num-tabular"
            />
          )}
        </div>
      </div>

      {/* Xếp dọc các lá số của người đang chọn (phương án 1.b) */}
      <div className="space-y-10 min-w-0">
        {selectedPeople.map((person) => (
          <SingleChartSection
            key={person}
            person={person}
            overlayMode={overlayMode}
            overlayDate={overlayDate}
            selectedDate={selectedDate}
            onOpenSynastry={onOpenSynastry}
          />
        ))}
      </div>
    </div>
  );
};

export default Tab4_FullChart;
