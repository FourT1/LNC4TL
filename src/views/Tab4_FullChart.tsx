import React, { useState, useMemo, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import type {
  PersonId,
  NatalChart,
  DailyHoroscope,
  StarData,
} from '../core/types';
import { getNatalChart, getDailyHoroscope } from '../core/tuvi_engine';
import { getNatalAiReadingFromDb } from '../data/db';
import {
  buildNatalMonthlyReading,
  type NatalAiReadingPayload,
} from '../data/natal_ai_readings';
import PalaceCard from '../components/PalaceCard';
import profiles from '../data/profiles.json';
import rules from '../data/rules_dictionary.json';

interface Tab4Props {
  selectedPeople: PersonId[];
  selectedDate: Date;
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
}

/** Một lá số hoàn chỉnh (thanh thông tin + nút Luận lá số ở giữa + lưới 12 cung + popup). */
const SingleChartSection: React.FC<SingleChartSectionProps> = ({
  person,
  overlayMode,
  overlayDate,
  selectedDate,
}) => {
  const [selectedPalaceIdx, setSelectedPalaceIdx] = useState<number | null>(null);
  const [showReading, setShowReading] = useState(false);

  const curYear = selectedDate.getFullYear();
  const curMonth = selectedDate.getMonth() + 1;
  const [aiReading, setAiReading] = useState<NatalAiReadingPayload>(() =>
    buildNatalMonthlyReading(person, curYear, curMonth)
  );

  useEffect(() => {
    let cancelled = false;
    getNatalAiReadingFromDb(person, curYear, curMonth)
      .then((res) => {
        if (!cancelled) setAiReading(res);
      })
      .catch(() => {
        if (!cancelled) setAiReading(buildNatalMonthlyReading(person, curYear, curMonth));
      });
    return () => {
      cancelled = true;
    };
  }, [person, curYear, curMonth]);

  const profile = person === 'T' ? profiles.T : profiles.L;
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

  // Tính Lưu Nhật khi bật chế độ daily
  const horoscope = useMemo<DailyHoroscope | null>(() => {
    if (overlayMode !== 'daily') return null;
    try {
      const y = overlayDate.getFullYear();
      const m = overlayDate.getMonth() + 1;
      const d = overlayDate.getDate();
      return getDailyHoroscope(profile as any, `${y}-${m}-${d}`);
    } catch (err) {
      console.error('Horoscope overlay error:', err);
      return null;
    }
  }, [profile, overlayMode, overlayDate]);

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
          overlay={overlay}
        />
      );
    });

    const centerContent = (
      <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-slate-900/40 border border-slate-700/30 rounded-xl p-5 flex flex-col items-center justify-center text-center leading-relaxed">
        <div className="text-3xl mb-2">{profile.avatar}</div>
        <h3 className={`text-xl font-bold ${isT ? 'text-amber-400' : 'text-rose-400'}`}>
          {profile.name}
        </h3>
        <p className="text-base text-slate-400 mt-1">
          Sinh: {chart.solarDate}
        </p>
        <p className="text-base text-slate-400">
          Âm: {chart.lunarDate}
        </p>
        <div className="mt-3 space-y-1 text-center">
          <p className="text-sm">
            <span className="text-slate-500">Mệnh:</span>{' '}
            <span className="text-amber-400 font-medium">{chart.soul}</span>
          </p>
          <p className="text-sm">
            <span className="text-slate-500">Thân:</span>{' '}
            <span className="text-slate-300">{chart.body}</span>
          </p>
          <p className="text-sm">
            <span className="text-slate-500">Ngũ hành cục:</span>{' '}
            <span className="text-sky-400">{chart.fiveElement}</span>
          </p>
        </div>
        {overlayMode === 'daily' && horoscope && (
          <div className="mt-3 pt-2 border-t border-slate-700/30 text-center">
            <p className="text-sm text-sky-400">Lưu Nhật: {formatDate(overlayDate)}</p>
          </div>
        )}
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

  const renderReading = () => {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/65 backdrop-blur-sm"
        onClick={() => setShowReading(false)}
      >
        <div
          className="w-full max-w-3xl bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden leading-relaxed"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-700/60 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-amber-400">
                  {aiReading.title}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {aiReading.subtitle}
              </p>
            </div>
            <button
              onClick={() => setShowReading(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: 5 đầu mục chuẩn hóa */}
          <div className="p-6 space-y-4 overflow-y-auto">
            {aiReading.sections.map((sec, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/40 space-y-2"
              >
                <h4
                  className={`text-sm font-bold ${
                    isT ? 'text-amber-300' : 'text-rose-300'
                  }`}
                >
                  {sec.heading}
                </h4>
                <div className="space-y-1.5">
                  {sec.paragraphs.map((p, i) => (
                    <p
                      key={i}
                      className="text-sm text-slate-200 leading-relaxed break-words"
                    >
                      {p}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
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
              onClick={() => setSelectedPalaceIdx(null)}
              className="p-1 text-slate-400 hover:text-slate-200"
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
    <div className="space-y-4 min-w-0">
      {/* Chart Info Bar */}
      <div className={`card py-3 px-5 ${isT ? 'border-amber-500/30' : 'border-rose-500/30'}`}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className="text-lg">{profile.avatar}</span>
            <span className={`text-base font-bold ${isT ? 'text-amber-400' : 'text-rose-400'}`}>
              Lá số của {profile.name}
            </span>
            <span className="text-sm text-slate-400">{chart.solarDate}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="badge-gold">{chart.soul}</span>
            <span className="badge-sky">{chart.fiveElement}</span>
          </div>
        </div>
      </div>

      {/* Nút Luận Giải Lá Số AI căn giữa */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setShowReading(true)}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 text-sm font-bold hover:from-amber-300 hover:to-yellow-300 shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Luận Giải Lá Số AI — {profile.name}
        </button>
      </div>

      {/* Chart Grid */}
      {renderGrid()}

      {/* Palace Detail Modal */}
      {selectedPalaceIdx !== null && renderPalaceDetail()}

      {/* Reading Modal */}
      {showReading && renderReading()}
    </div>
  );
};

const Tab4_FullChart: React.FC<Tab4Props> = ({
  selectedPeople,
  selectedDate,
}) => {
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natal');
  const [overlayDate, setOverlayDate] = useState<Date>(selectedDate);

  return (
    <div className="w-full max-w-7xl mx-auto p-6 space-y-6 min-w-0">
      {/* Controls: chỉ giữ chế độ Tiên Thiên / Lưu Nhật (bỏ công tắc T/L riêng) */}
      <div className="flex items-center justify-end flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <button
              onClick={() => setOverlayMode('natal')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                overlayMode === 'natal'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-slate-800 text-slate-400 border border-slate-700/50 hover:text-slate-200'
              }`}
            >
              Tiên Thiên
            </button>
            <button
              onClick={() => setOverlayMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                overlayMode === 'daily'
                  ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40'
                  : 'bg-slate-800 text-slate-400 border border-slate-700/50 hover:text-slate-200'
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
              className="input-field w-auto text-sm py-1.5 px-2"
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
          />
        ))}
      </div>
    </div>
  );
};

export default Tab4_FullChart;
