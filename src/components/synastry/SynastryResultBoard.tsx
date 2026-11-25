import React from 'react';
import { ArrowRightLeft, Heart, Orbit, Sparkles } from 'lucide-react';
import type { SynastryPersonInput, SynastryResult } from '../../core/types';

export const gradeColor = (score: number): string => {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-sky-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-red-400';
};

export const scoreBarColor = (score: number): string => {
  if (score >= 80) return 'bg-emerald-400';
  if (score >= 60) return 'bg-sky-400';
  if (score >= 40) return 'bg-amber-400';
  return 'bg-red-400';
};

interface SynastryResultBoardProps {
  personA: SynastryPersonInput;
  personB: SynastryPersonInput;
  result: SynastryResult;
  onBackToChart?: () => void;
  extraAction?: React.ReactNode;
}

/** Khối hiển thị kết quả đối chiếu & chấm điểm Duyên Phận dùng chung cho cả 2 chế độ */
const SynastryResultBoard: React.FC<SynastryResultBoardProps> = ({
  personA,
  personB,
  result,
  onBackToChart,
  extraAction,
}) => {
  const renderPersonBadge = (person: SynastryPersonInput, colorClass: string) =>
    onBackToChart ? (
      <button
        type="button"
        onClick={onBackToChart}
        title="Mở Tinh Bàn kiểm chứng lá số"
        className="text-center rounded-xl px-4 py-2 hover:bg-slate-800/60 transition-colors focus-ring min-w-[120px]"
      >
        <div className="text-4xl mb-1">{person.avatar}</div>
        <p className={`text-base font-bold ${colorClass}`}>{person.name}</p>
        <p className="text-[11px] text-slate-400 num-tabular mt-0.5">{person.solarBirthDate}</p>
      </button>
    ) : (
      <div className="text-center min-w-[120px]">
        <div className="text-4xl mb-1">{person.avatar}</div>
        <p className={`text-base font-bold ${colorClass}`}>{person.name}</p>
        <p className="text-[11px] text-slate-400 num-tabular mt-0.5">{person.solarBirthDate}</p>
      </div>
    );

  return (
    <div className="space-y-5">
      {/* Overview Card dạng Hero */}
      <div className="card glow-rose space-y-3">
        <div className="flex items-center justify-center gap-6 sm:gap-12 py-3 flex-wrap">
          {renderPersonBadge(personA, 'text-amber-400')}

          <div className="text-center px-6">
            <div className="text-2xl text-rose-400 mb-1">♥</div>
            <div className={`text-4xl font-bold num-tabular ${gradeColor(result.overallScore)}`}>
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

          {renderPersonBadge(personB, 'text-rose-400')}
        </div>

        {extraAction && (
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center flex-wrap gap-2">
            {extraAction}
          </div>
        )}
      </div>

      {/* 3 cột phân tích: Ngũ Hành - Mệnh Thê - Phi Tinh */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-white">Ngũ Hành Tương Hợp</h3>
          </div>

          <div className="flex items-center justify-center gap-3 mb-3">
            <span className="badge-gold">
              {personA.name}: {result.wuxingCompatibility.elementT}
            </span>
            <span className="text-xs text-slate-500">↔</span>
            <span className="badge-rose">
              {personB.name}: {result.wuxingCompatibility.elementL}
            </span>
          </div>

          <p className="text-sm text-center text-slate-300 mb-3 leading-relaxed">
            {result.wuxingCompatibility.relationship}
          </p>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(result.wuxingCompatibility.score)}`}
              >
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

        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <ArrowRightLeft className="w-4 h-4 text-rose-400" />
            <h3 className="text-base font-bold text-white">Mệnh - Thê Tương Tác</h3>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(result.palaceInteraction.score)}`}
              >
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
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Orbit className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">Phi Tinh Tứ Hóa</h3>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(result.phiTinhAnalysis.score)}`}
              >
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
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Tổng kết */}
      <div className="card border-rose-500/20">
        <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
          <span>Tổng Kết</span>
        </h3>
        <p className="text-base text-slate-300 leading-relaxed">{result.overallDescription}</p>
      </div>
    </div>
  );
};

export default SynastryResultBoard;
