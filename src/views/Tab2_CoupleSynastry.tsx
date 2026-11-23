import React, { useState, useEffect, useMemo } from 'react';
import { Heart, Sparkles, ArrowRightLeft, Orbit, Info } from 'lucide-react';
import type { SynastryResult, PersonId } from '../core/types';
import { soloPerson } from '../core/people';
import { analyzeSynastry, analyzeSinglePersonSynastry } from '../core/synastry_engine';
import profiles from '../data/profiles.json';

interface Tab2Props {
  selectedPeople: PersonId[];
  embedded?: boolean;
  onBackToChart?: () => void;
  onSelectBothPeople?: () => void;
}

const gradeColor = (score: number): string => {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-sky-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-red-400';
};

const scoreBarColor = (score: number): string => {
  if (score >= 80) return 'bg-emerald-400';
  if (score >= 60) return 'bg-sky-400';
  if (score >= 40) return 'bg-amber-400';
  return 'bg-red-400';
};

const Tab2_CoupleSynastry: React.FC<Tab2Props> = ({
  selectedPeople,
  embedded = false,
  onBackToChart,
  onSelectBothPeople,
}) => {
  const [result, setResult] = useState<SynastryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const solo = soloPerson(selectedPeople);

  const singleView = useMemo(() => {
    if (!solo) return null;
    try {
      return analyzeSinglePersonSynastry(solo);
    } catch (err) {
      console.error('Single synastry error:', err);
      return null;
    }
  }, [solo]);

  useEffect(() => {
    try {
      const synastry = analyzeSynastry();
      setResult(synastry);
    } catch (err) {
      console.error('Synastry error:', err);
      setError(err instanceof Error ? err.message : 'Lỗi phân tích');
    } finally {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin w-6 h-6 border-2 border-rose-400 border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Đang phân tích duyên phận...</p>
        </div>
      </div>
    );
  }

  // Chế độ góc nhìn một phía khi chỉ chọn T hoặc L
  if (solo && singleView) {
    const prof = solo === 'T' ? profiles.T : profiles.L;
    const isT = solo === 'T';
    return (
      <div
        className={`w-full max-w-6xl mx-auto ${
          embedded ? 'px-5 pb-5 pt-3' : 'p-5'
        } space-y-5 min-w-0 animate-fade-in`}
      >
        {/* Title */}
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-400" />
          <h1 className="text-lg font-bold text-white">
            Duyên Phận — Góc Nhìn Tình Duyên Của {prof.name}
          </h1>
        </div>

        {/* Gợi ý chọn cả hai để đối chiếu */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#0e1118]/90 border border-slate-800 text-xs text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              Đang hiển thị góc nhìn riêng của <strong className={isT ? 'text-amber-400' : 'text-rose-400'}>{prof.name}</strong>.
              Chọn cả <strong className="text-amber-400">{profiles.T.name}</strong> và <strong className="text-rose-400">{profiles.L.name}</strong> để xem đối chiếu cặp đôi.
            </span>
          </div>
          {onSelectBothPeople && (
            <button
              type="button"
              onClick={onSelectBothPeople}
              className="shrink-0 px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold transition-colors focus-ring"
            >
              Bật cả 2 người để đối chiếu
            </button>
          )}
        </div>

        {/* Overview Card 1 người */}
        <div className={`card ${isT ? 'glow-gold border-amber-500/20' : 'glow-rose border-rose-500/20'}`}>
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="text-4xl mb-2">{prof.avatar}</div>
            <p className={`text-lg font-bold ${isT ? 'text-amber-400' : 'text-rose-400'}`}>
              {prof.name}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
              <span className="badge-gold">Mệnh chủ: {singleView.soul}</span>
              <span className="badge-slate">Thân chủ: {singleView.body}</span>
              <span className="badge-sky">{singleView.fiveElement}</span>
            </div>
          </div>
        </div>

        {/* 3 thẻ phân tích một phía */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
          {/* Ngũ hành bản mệnh */}
          <div className="card">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h3 className="text-base font-bold text-white">Ngũ Hành Cục</h3>
            </div>
            <div className="flex items-center justify-center gap-2 mb-3">
              <span className={isT ? 'badge-gold' : 'badge-rose'}>
                {singleView.fiveElement}
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Bản mệnh của {prof.name} thuộc hành <strong>{singleView.element}</strong> ({singleView.fiveElement}),
              Mệnh chủ <strong>{singleView.soul}</strong>, Thân chủ <strong>{singleView.body}</strong>.
            </p>
          </div>

          {/* Cung Phu Thê */}
          <div className="card">
            <div className="flex items-center gap-2 mb-3">
              <ArrowRightLeft className="w-4 h-4 text-rose-400" />
              <h3 className="text-base font-bold text-white">
                Cung {singleView.phuThePalaceName} {singleView.phuTheGanZhi && `(${singleView.phuTheGanZhi})`}
              </h3>
            </div>
            <ul className="space-y-1.5">
              {singleView.phuTheHighlights.map((h, i) => (
                <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
                  <span className="text-rose-400 mt-0.5">•</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tứ Hóa tiên thiên */}
          <div className="card">
            <div className="flex items-center gap-2 mb-3">
              <Orbit className="w-4 h-4 text-sky-400" />
              <h3 className="text-base font-bold text-white">Tứ Hóa Bản Mệnh</h3>
            </div>
            <ul className="space-y-1.5">
              {singleView.mutagenHighlights.map((h, i) => (
                <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
                  <span className="text-sky-400 mt-0.5">•</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Luận giải tình cảm */}
        {singleView.loveSummary.length > 0 && (
          <div className="card border-rose-500/20">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
              Luận Giải Tình Cảm Của {prof.name}
            </h3>
            <div className="space-y-1.5">
              {singleView.loveSummary.map((line, i) => (
                <p key={i} className="text-sm text-slate-300 leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="card text-center py-8">
          <p className="text-red-400 text-sm">❌ {error || 'Không thể phân tích duyên phận'}</p>
          <p className="text-slate-500 text-sm mt-2">
            Vui lòng kiểm tra engine synastry_engine
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-6xl mx-auto ${
        embedded ? 'px-5 pb-5 pt-3' : 'p-5'
      } space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Title */}
      <div className="flex items-center gap-2">
        <Heart className="w-5 h-5 text-rose-400" />
        <h1 className="text-lg font-bold text-white">Duyên Phận — Đối Chiếu Lá Số</h1>
      </div>

      {/* Overview Card dạng Hero ngang cân đối cho màn hình PC */}
      <div className="card glow-rose">
        <div className="flex items-center justify-center gap-8 sm:gap-12 py-3">
          {/* T */}
          {onBackToChart ? (
            <button
              type="button"
              onClick={onBackToChart}
              title="Mở Tinh Bàn kiểm chứng lá số"
              className="text-center rounded-xl px-3 py-1.5 hover:bg-slate-800/60 transition-colors focus-ring"
            >
              <div className="text-4xl mb-1">{profiles.T.avatar}</div>
              <p className="text-base font-bold text-amber-400">{profiles.T.name}</p>
            </button>
          ) : (
            <div className="text-center">
              <div className="text-4xl mb-1">{profiles.T.avatar}</div>
              <p className="text-base font-bold text-amber-400">{profiles.T.name}</p>
            </div>
          )}

          {/* Heart + Score */}
          <div className="text-center px-6">
            <div className="text-2xl text-rose-400 mb-1">♥</div>
            <div
              className={`text-4xl font-bold num-tabular ${gradeColor(result.overallScore)}`}
            >
              {result.overallScore}
            </div>
            <p className="text-xs text-slate-400 mt-1">trên 100</p>
            <div className="mt-2">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${
                  result.overallScore >= 80
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : result.overallScore >= 60
                    ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                    : result.overallScore >= 40
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-red-500/15 text-red-400 border-red-500/30'
                }`}
              >
                {result.overallGrade}
              </span>
            </div>
          </div>

          {/* L */}
          {onBackToChart ? (
            <button
              type="button"
              onClick={onBackToChart}
              title="Mở Tinh Bàn kiểm chứng lá số"
              className="text-center rounded-xl px-3 py-1.5 hover:bg-slate-800/60 transition-colors focus-ring"
            >
              <div className="text-4xl mb-1">{profiles.L.avatar}</div>
              <p className="text-base font-bold text-rose-400">{profiles.L.name}</p>
            </button>
          ) : (
            <div className="text-center">
              <div className="text-4xl mb-1">{profiles.L.avatar}</div>
              <p className="text-base font-bold text-rose-400">{profiles.L.name}</p>
            </div>
          )}
        </div>
      </div>

      {/* 3 Analysis Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
        {/* Ngũ Hành */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-white">Ngũ Hành Tương Hợp</h3>
          </div>

          <div className="flex items-center justify-center gap-3 mb-3">
            <span className="badge-gold">{result.wuxingCompatibility.elementT}</span>
            <span className="text-xs text-slate-500">↔</span>
            <span className="badge-rose">{result.wuxingCompatibility.elementL}</span>
          </div>

          <p className="text-sm text-center text-slate-300 mb-3 leading-relaxed">
            {result.wuxingCompatibility.relationship}
          </p>

          {/* Score Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span className={`num-tabular font-semibold ${gradeColor(result.wuxingCompatibility.score)}`}>
                {result.wuxingCompatibility.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(result.wuxingCompatibility.score)}`}
                style={{ width: `${result.wuxingCompatibility.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed">
            {result.wuxingCompatibility.description}
          </p>
        </div>

        {/* Mệnh - Thê */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <ArrowRightLeft className="w-4 h-4 text-rose-400" />
            <h3 className="text-base font-bold text-white">Mệnh - Thê Tương Tác</h3>
          </div>

          {/* Score Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span className={`num-tabular font-semibold ${gradeColor(result.palaceInteraction.score)}`}>
                {result.palaceInteraction.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(result.palaceInteraction.score)}`}
                style={{ width: `${result.palaceInteraction.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            {result.palaceInteraction.description}
          </p>

          {result.palaceInteraction.highlights.length > 0 && (
            <ul className="space-y-1">
              {result.palaceInteraction.highlights.map((h, i) => (
                <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
                  <span className="text-rose-400 mt-0.5">•</span>
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Phi Tinh Tứ Hóa */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Orbit className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">Phi Tinh Tứ Hóa</h3>
          </div>

          {/* Score Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span className={`num-tabular font-semibold ${gradeColor(result.phiTinhAnalysis.score)}`}>
                {result.phiTinhAnalysis.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(result.phiTinhAnalysis.score)}`}
                style={{ width: `${result.phiTinhAnalysis.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            {result.phiTinhAnalysis.description}
          </p>

          {result.phiTinhAnalysis.highlights.length > 0 && (
            <ul className="space-y-1">
              {result.phiTinhAnalysis.highlights.map((h, i) => (
                <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
                  <span className="text-sky-400 mt-0.5">•</span>
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="card border-rose-500/20">
        <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
          Tổng Kết
        </h3>
        <p className="text-base text-slate-300 leading-relaxed">
          {result.overallDescription}
        </p>
      </div>
    </div>
  );
};

export default Tab2_CoupleSynastry;
