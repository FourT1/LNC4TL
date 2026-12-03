// ============================================================================
// GoldNewsForecastCard.tsx — Thẻ Dự Báo Giá Vàng (WGC GRAM + Kitco Sentiment)
// hiển thị ở cuối cột tin Vàng & Thế giới trong Popup Thông báo.
// ============================================================================

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { GoldForecastResult, PriceForecastRange } from '../../core/gold_forecast_engine';

interface GoldNewsForecastCardProps {
  forecast: GoldForecastResult;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function fmtPct(pct: number): string {
  if (pct > 0) return `▲ +${pct.toFixed(1).replace('.', ',')}%`;
  if (pct < 0) return `▼ −${Math.abs(pct).toFixed(1).replace('.', ',')}%`;
  return '• 0,0%';
}

function deltaCls(pct: number): string {
  if (pct > 0.05) return 'text-emerald-400';
  if (pct < -0.05) return 'text-rose-400';
  return 'text-slate-400';
}

function fmtXauNum(v: number): string {
  return v.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtVnMil(v: number): string {
  return v.toFixed(2).replace('.', ',');
}

/** Thanh mini thể hiện vùng dự báo [low..high] kèm vạch giá hiện tại và chấm trung tâm */
const MiniRangeBar: React.FC<{ range: PriceForecastRange; spot: number | null }> = ({ range, spot }) => {
  if (!spot || range.high <= range.low) return null;
  const span = range.high - range.low;
  const spotPos = clamp(((spot - range.low) / span) * 100, 3, 97);
  const midPos = clamp(((range.mid - range.low) / span) * 100, 5, 95);
  const midColor =
    range.deltaMidPct > 0.05 ? 'bg-emerald-400' : range.deltaMidPct < -0.05 ? 'bg-rose-400' : 'bg-slate-400';

  return (
    <div
      className="py-1"
      title={`Vạch vàng: Giá hiện tại (${spot}) • Chấm tròn: Trung tâm dự báo (${range.mid})`}
    >
      <div className="relative h-1.5 rounded-full bg-slate-700/60">
        <div
          className="absolute -top-[3px] w-[2.5px] h-3 rounded-sm bg-amber-400 -translate-x-1/2 z-10"
          style={{ left: `${spotPos}%` }}
        />
        <div
          className={`absolute -top-[2px] w-2.5 h-2.5 rounded-full border border-[#090b10] -translate-x-1/2 z-20 ${midColor}`}
          style={{ left: `${midPos}%` }}
        />
      </div>
    </div>
  );
};

/** Thanh điểm cho từng trụ cột WGC GRAM trong vùng mở rộng */
const PillarBar: React.FC<{ label: string; weightPct: number; score: number }> = ({
  label,
  weightPct,
  score,
}) => {
  const widthPct = Math.min(50, Math.abs(score) / 2);
  const pos = score > 5;
  const neg = score < -5;
  const valCls = pos ? 'text-emerald-400' : neg ? 'text-rose-400' : 'text-slate-400';
  const fillCls = pos ? 'bg-emerald-400 rounded-r-full' : neg ? 'bg-rose-400 rounded-l-full' : 'bg-slate-500';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span>
          {label} <span className="text-slate-500">({weightPct}%)</span>
        </span>
        <span className={`font-bold num-tabular ${valCls}`}>{score > 0 ? `+${score}` : score}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-[#0e1118] overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-600/70" />
        <div
          className={`absolute top-0 bottom-0 ${fillCls}`}
          style={score >= 0 ? { left: '50%', width: `${widthPct}%` } : { right: '50%', width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
};

const GoldNewsForecastCard: React.FC<GoldNewsForecastCardProps> = ({ forecast }) => {
  const [showDetails, setShowDetails] = useState(false);

  const isBull = forecast.trendCode === 'strong_bull' || forecast.trendCode === 'bull';
  const isBear = forecast.trendCode === 'strong_bear' || forecast.trendCode === 'bear';

  const trendBadgeCls = isBull
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
    : isBear
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
      : 'bg-amber-500/15 text-amber-300 border-amber-500/40';

  const TrendIcon = isBull ? TrendingUp : isBear ? TrendingDown : Minus;
  const markerLeftPct = Math.round(((forecast.score + 100) / 200) * 100);

  const updatedClock = forecast.current.updatedAt
    ? new Date(forecast.current.updatedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="rounded-xl p-4 bg-[#191f2e] border border-amber-400/35 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Dự Báo Giá Vàng (WGC GRAM + Kitco)
          </h4>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border num-tabular ${trendBadgeCls}`}
          >
            <TrendIcon className="w-3 h-3" />
            {forecast.trendLabel} ({forecast.score >= 0 ? '+' : ''}
            {forecast.score})
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] text-slate-300 bg-[#131722] border border-slate-700/60 num-tabular">
            Tin cậy {forecast.confidence}%
          </span>
        </div>
      </div>

      {/* Hàng Giá hiện tại để so sánh trực quan */}
      {(forecast.current.xauUsd || forecast.current.vnSell) && (
        <div className="rounded-lg px-3 py-2 bg-[#131722] border border-amber-400/25 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="font-bold text-amber-300 uppercase text-[11px] tracking-wide">
              📍 Giá hiện tại:
            </span>
            {forecast.current.xauUsd && (
              <span className="font-semibold text-white num-tabular">
                XAU/USD {fmtXauNum(forecast.current.xauUsd)} $/oz
              </span>
            )}
            {forecast.current.xauUsd && forecast.current.vnSell && (
              <span className="text-slate-600">•</span>
            )}
            {forecast.current.vnSell && (
              <span className="font-semibold text-slate-200 num-tabular">
                Nhẫn 9999: bán {fmtVnMil(forecast.current.vnSell)} tr
                {forecast.current.vnBuy ? ` / mua ${fmtVnMil(forecast.current.vnBuy)} tr` : ''}
              </span>
            )}
          </div>
          {updatedClock && (
            <span className="text-[11px] text-slate-500 num-tabular">Cập nhật {updatedClock}</span>
          )}
        </div>
      )}

      {/* Thanh đo tổng hợp S [-100..+100] */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-slate-400 num-tabular">
          <span>Áp lực giảm (-100)</span>
          <span>Đi ngang (0)</span>
          <span>Tăng mạnh (+100)</span>
        </div>
        <div className="relative h-2 rounded-full bg-gradient-to-r from-rose-500/55 via-slate-600/35 to-emerald-500/55">
          <div
            className="absolute -top-[3px] w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-[#090b10] -translate-x-1/2 shadow"
            style={{ left: `${markerLeftPct}%` }}
          />
        </div>
      </div>

      {/* 2 Ô Vùng giá dự báo 24h & 7 ngày */}
      {(forecast.ranges.xau24h || forecast.ranges.xau7d || forecast.ranges.vn24h || forecast.ranges.vn7d) && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                { label: 'Vùng dự báo 24 giờ', xau: forecast.ranges.xau24h, vn: forecast.ranges.vn24h },
                { label: 'Vùng dự báo 7 ngày', xau: forecast.ranges.xau7d, vn: forecast.ranges.vn7d },
              ] as const
            ).map((box) => (
              <div
                key={box.label}
                className="p-2.5 rounded-lg bg-[#131722] border border-slate-800 space-y-1.5"
              >
                <p className="text-[11px] font-semibold text-slate-400">{box.label}</p>
                {box.xau ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-white num-tabular">
                      {fmtXauNum(box.xau.low)} – {fmtXauNum(box.xau.high)} $/oz
                    </p>
                    <div className="flex items-center justify-between gap-1 text-[11px] num-tabular">
                      <span className="text-slate-400">Trung tâm: {fmtXauNum(box.xau.mid)}</span>
                      <span className={`font-bold ${deltaCls(box.xau.deltaMidPct)}`}>
                        {fmtPct(box.xau.deltaMidPct)} so với hiện tại
                      </span>
                    </div>
                    <MiniRangeBar range={box.xau} spot={forecast.current.xauUsd} />
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Chờ dữ liệu XAU/USD</p>
                )}

                {box.vn && (
                  <div className="pt-1.5 border-t border-dashed border-slate-800 space-y-1">
                    <p className="text-[11px] font-semibold text-amber-300 num-tabular">
                      Nhẫn 9999 (bán ra): ~{fmtVnMil(box.vn.low)} – {fmtVnMil(box.vn.high)} tr
                    </p>
                    <p className="text-[11px] text-slate-400 num-tabular">
                      Trung tâm: {fmtVnMil(box.vn.mid)} tr (
                      <span className={`font-semibold ${deltaCls(box.vn.deltaMidPct)}`}>
                        {fmtPct(box.vn.deltaMidPct)}
                      </span>
                      )
                    </p>
                    <MiniRangeBar range={box.vn} spot={forecast.current.vnSell} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="text-[10.5px] text-slate-500">
            Thanh so sánh: Vạch vàng = Giá hiện tại • Chấm tròn = Trung tâm dự báo (Vùng VN tính theo giá BÁN ra)
          </p>
        </div>
      )}

      {/* Thanh đồng thuận kiểu Kitco */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 num-tabular">
          <span>Đồng thuận tin tức (Kitco-style)</span>
          <span>
            🟢 {forecast.sentiment.bullPct}% Tăng • ⚪ {forecast.sentiment.neuPct}% Trung lập • 🔴{' '}
            {forecast.sentiment.bearPct}% Giảm
          </span>
        </div>
        <div className="h-2 rounded-full overflow-hidden flex bg-[#131722]">
          <div className="bg-emerald-400" style={{ width: `${forecast.sentiment.bullPct}%` }} />
          <div className="bg-slate-500" style={{ width: `${forecast.sentiment.neuPct}%` }} />
          <div className="bg-rose-400" style={{ width: `${forecast.sentiment.bearPct}%` }} />
        </div>
      </div>

      {/* Luận điểm tổng hợp */}
      <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4 leading-relaxed">
        {forecast.takeaways.map((t, idx) => (
          <li key={idx}>{t}</li>
        ))}
      </ul>

      {/* Progressive Disclosure: Chi tiết 4 trụ cột WGC GRAM */}
      <div className="rounded-lg bg-[#131722] border border-slate-800">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors"
        >
          <span>Chi tiết 4 trụ cột WGC GRAM &amp; cách tính</span>
          {showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDetails && (
          <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-800/80">
            <PillarBar
              label="Chi phí cơ hội (Fed, Lãi suất thực, USD/DXY)"
              weightPct={35}
              score={forecast.pillars.opportunityCost}
            />
            <PillarBar
              label="Rủi ro & Địa chính trị (Thuế quan, Xung đột, Trú ẩn)"
              weightPct={30}
              score={forecast.pillars.riskUncertainty}
            />
            <PillarBar
              label="Dòng vốn & Cầu cấu trúc (NHTW, ETF, Vật chất)"
              weightPct={20}
              score={forecast.pillars.structuralFlows}
            />
            <PillarBar
              label="Động lượng & Kỹ thuật (Tin + EMA-7 / RSI-14)"
              weightPct={15}
              score={forecast.pillars.momentum}
            />
            <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1 num-tabular leading-relaxed">
              <p>
                <strong>Công thức:</strong> S = 0.35·Opp + 0.30·Risk + 0.20·Flow + 0.15·Mom (chấm điểm trên văn bản
                tiếng Anh gốc có xử lý phủ định, nhân trọng số uy tín nguồn &amp; suy giảm thời gian e
                <sup>-0.03·h</sup>).
              </p>
              {forecast.metrics.ema7 && (
                <p>
                  <strong>Kỹ thuật XAU/USD 14 ngày:</strong> EMA-7 = {forecast.metrics.ema7} $/oz • RSI-14 ={' '}
                  {forecast.metrics.rsi14} • Biến động ngày σ = {forecast.metrics.sigma1dPct}%.
                </p>
              )}
              <p className="text-slate-500 italic">
                Lưu ý: Kết quả mang tính tham khảo định lượng từ tin tức công khai, không phải khuyến nghị đầu tư tài
                chính.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GoldNewsForecastCard;
