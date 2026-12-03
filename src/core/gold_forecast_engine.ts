// ============================================================================
// gold_forecast_engine.ts — Mô hình dự báo giá vàng định lượng kết hợp:
// 1. Khung WGC GRAM (World Gold Council — 4 trụ cột động lực giá vàng)
// 2. Kitco-style News Sentiment Consensus (có trọng số uy tín & độ mới)
// 3. Động lượng kỹ thuật thực tế XAU/USD (EMA-7, RSI-14, Độ biến động σ)
// Engine thuần TypeScript, không import React.
// ============================================================================

import type { GoldImpact, RankedGoldArticle } from './news_engine';

export type ForecastTrendCode = 'strong_bull' | 'bull' | 'neutral' | 'bear' | 'strong_bear';

export interface PriceForecastRange {
  low: number;
  mid: number;
  high: number;
  /** % chênh lệch so với giá hiện tại */
  deltaLowPct: number;
  deltaMidPct: number;
  deltaHighPct: number;
}

export interface GoldForecastInputMarket {
  /** Giá vàng thế giới hiện tại (USD/oz) */
  xauUsd: number;
  /** Giá bán ra Vàng Nhẫn 9999 VN (VND/lượng) */
  vnSell: number;
  /** Giá mua vào Vàng Nhẫn 9999 VN (VND/lượng) */
  vnBuy: number;
  /** Chuỗi lịch sử XAU/USD theo ngày (tăng dần theo thời gian) */
  historyXauPrices: number[];
  updatedAt: string | null;
}

export interface GoldForecastResult {
  current: {
    xauUsd: number | null;
    vnSell: number | null;
    vnBuy: number | null;
    updatedAt: string | null;
  };
  /** Điểm định lượng tổng hợp S trong khoảng [-100, +100] */
  score: number;
  trendCode: ForecastTrendCode;
  trendLabel: string;
  /** Độ tin cậy (%) dựa trên độ phủ tin & mức đồng thuận */
  confidence: number;
  sentiment: {
    bullPct: number;
    neuPct: number;
    bearPct: number;
  };
  pillars: {
    opportunityCost: number;
    riskUncertainty: number;
    structuralFlows: number;
    momentum: number;
  };
  metrics: {
    ema7: number | null;
    rsi14: number | null;
    sigma1dPct: number;
  };
  ranges: {
    xau24h: PriceForecastRange | null;
    xau7d: PriceForecastRange | null;
    vn24h: PriceForecastRange | null;
    vn7d: PriceForecastRange | null;
  };
  takeaways: string[];
}

type GramPillar = 'opportunityCost' | 'riskUncertainty' | 'structuralFlows' | 'momentum';

const NEGATION_RE =
  /\b(no|not|never|unlikely|delays?|postpones?|eases?|cools?|fades?|fails?\s+to|reduces?|drops?|avoids?|halts?|reverses?|lessens?|subdued)\b/i;

const GRAM_RULES: Array<{ pillar: GramPillar; re: RegExp; dir: 1 | -1; w: number }> = [
  // Trụ cột 1: Chi phí cơ hội (35%) — Lãi suất Fed, lợi suất thực 10Y, đồng USD/DXY
  {
    pillar: 'opportunityCost',
    re: /\b(rate cut|dovish|cut rates|easing|lower yields?|falling yields?|yields? fall|yields? drop|weaker dollar|dollar falls|dollar drops|dollar slides|usd weakens|dxy falls|dxy drops|soft inflation|cooling inflation)\b/gi,
    dir: 1,
    w: 14,
  },
  {
    pillar: 'opportunityCost',
    re: /\b(rate hike|hawkish|higher for longer|hold rates|pause cuts|rising yields?|yields? surge|yields? jump|stronger dollar|dollar rallies|dollar surges|usd strengthens|dxy rises|dxy surges)\b/gi,
    dir: -1,
    w: 14,
  },
  // Trụ cột 2: Rủi ro & Địa chính trị (30%) — Xung đột, thuế quan, suy thoái, trú ẩn
  {
    pillar: 'riskUncertainty',
    re: /\b(safe[- ]haven|geopolitical|escalat|conflict|war|attack|strike|missile|tariff|trade war|sanction|uncertainty|crisis|recession|stagflation|default|debt ceiling|turmoil|fear|flight to safety)\b/gi,
    dir: 1,
    w: 13,
  },
  {
    pillar: 'riskUncertainty',
    re: /\b(ceasefire|peace deal|truce|de-escalat|trade deal|risk[- ]on|optimism|soft landing|calms? markets?)\b/gi,
    dir: -1,
    w: 12,
  },
  // Trụ cột 3: Dòng vốn & Cầu cấu trúc (20%) — NHTW mua ròng, ETF SPDR, cầu vật chất
  {
    pillar: 'structuralFlows',
    re: /\b(central bank buy|pboc|buying gold|gold reserves?|etf inflows?|spdr|gold demand|asian demand|physical demand|accumulation)\b/gi,
    dir: 1,
    w: 13,
  },
  {
    pillar: 'structuralFlows',
    re: /\b(etf outflows?|selling gold|profit[- ]taking|liquidation|weak demand|slump in demand)\b/gi,
    dir: -1,
    w: 12,
  },
  // Trụ cột 4: Động lượng & Kỹ thuật (15%)
  {
    pillar: 'momentum',
    re: /\b(gold rises|gold jumps|gold surges|gold rallies|gold climbs|gold gains|gold hits|record high|all-time high|bullish|breakout|rebounds?|recovers?|xau\/usd rises|support holds)\b/gi,
    dir: 1,
    w: 12,
  },
  {
    pillar: 'momentum',
    re: /\b(gold falls|gold drops|gold slides|gold tumbles|gold slips|gold retreats|gold declines|bearish|sell-?off|breakdown|correction|pulls? back|xau\/usd falls)\b/gi,
    dir: -1,
    w: 12,
  },
];

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function computeEma(values: number[], period: number): number {
  if (!values.length) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function computeRsi(values: number[], period = 14): number {
  if (values.length < 2) return 50;
  let gains = 0;
  let losses = 0;
  const n = Math.min(period, values.length - 1);
  for (let i = values.length - n; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return gains > 0 ? 75 : 50;
  return 100 - 100 / (1 + gains / losses);
}

/** Tính độ lệch chuẩn lợi suất log hàng ngày (kẹp trong [0.5%, 2.5%] để tránh biên độ ảo) */
function computeDailyVolatility(values: number[]): number {
  if (values.length < 4) return 0.011;
  const rets: number[] = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i - 1] > 0 && values[i] > 0) rets.push(Math.log(values[i] / values[i - 1]));
  }
  if (rets.length < 2) return 0.011;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  return clamp(Math.sqrt(variance), 0.005, 0.025);
}

function scoreSingleArticleGram(textEn: string): Record<GramPillar, number> {
  const pillars: Record<GramPillar, number> = {
    opportunityCost: 0,
    riskUncertainty: 0,
    structuralFlows: 0,
    momentum: 0,
  };
  for (const rule of GRAM_RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(textEn)) !== null) {
      const prefix = textEn.slice(Math.max(0, m.index - 32), m.index);
      const negated = NEGATION_RE.test(prefix);
      pillars[rule.pillar] += (negated ? -rule.dir : rule.dir) * rule.w;
    }
  }
  return pillars;
}

/**
 * Chạy mô hình dự báo giá vàng WGC GRAM + Kitco Sentiment + Kỹ thuật XAU/USD.
 * Chấm điểm trực tiếp trên tiêu đề/tóm tắt tiếng Anh gốc để giữ chính xác thuật ngữ tài chính.
 */
export function buildGoldForecast(
  articles: Array<
    Pick<RankedGoldArticle, 'originalTitle' | 'originalSummary' | 'hoursAgo' | 'coverageCount' | 'impact'> & {
      trust?: number;
    }
  >,
  market: GoldForecastInputMarket
): GoldForecastResult {
  const rawSums: Record<GramPillar, number> = {
    opportunityCost: 0,
    riskUncertainty: 0,
    structuralFlows: 0,
    momentum: 0,
  };
  const weightSums: Record<GramPillar, number> = {
    opportunityCost: 0,
    riskUncertainty: 0,
    structuralFlows: 0,
    momentum: 0,
  };

  let bullW = 0;
  let bearW = 0;
  let neuW = 0;

  for (const art of articles) {
    const trust = art.trust ?? 1.0;
    // Suy giảm trọng số theo thời gian: w_t = exp(-0.03 * giờ) và tăng nhẹ theo độ phủ đa nguồn
    const timeDecay = Math.exp(-0.03 * Math.max(0, art.hoursAgo));
    const w = trust * timeDecay * (1 + Math.log2(1 + (art.coverageCount || 1)) * 0.2);

    const pScores = scoreSingleArticleGram(`${art.originalTitle}. ${art.originalSummary}`);
    (Object.keys(rawSums) as GramPillar[]).forEach((p) => {
      rawSums[p] += pScores[p] * w;
      weightSums[p] += w;
    });

    const imp: GoldImpact = art.impact;
    if (imp === 'bullish') bullW += w;
    else if (imp === 'bearish') bearW += w;
    else neuW += w;
  }

  const normalizePillar = (sum: number, wSum: number): number =>
    !wSum ? 0 : clamp(Math.tanh(sum / wSum / 6.5) * 100, -100, 100);

  const sOpp = normalizePillar(rawSums.opportunityCost, weightSums.opportunityCost);
  const sRisk = normalizePillar(rawSums.riskUncertainty, weightSums.riskUncertainty);
  const sFlow = normalizePillar(rawSums.structuralFlows, weightSums.structuralFlows);
  const sMomNews = normalizePillar(rawSums.momentum, weightSums.momentum);

  // Tích hợp EMA-7 và RSI-14 từ chuỗi lịch sử 14 ngày XAU/USD
  const closes = market.historyXauPrices.filter((v) => Number.isFinite(v) && v > 0);
  const spotXau = market.xauUsd > 0 ? market.xauUsd : closes[closes.length - 1] ?? 0;
  let ema7 = 0;
  let rsi14 = 50;
  let sTech = 0;

  if (closes.length >= 4 && spotXau > 0) {
    ema7 = computeEma(closes, 7);
    rsi14 = computeRsi(closes, 14);
    const emaDiffPct = ((spotXau - ema7) / ema7) * 100;
    sTech = clamp(clamp(emaDiffPct * 25, -55, 55) + clamp((rsi14 - 50) * 1.4, -45, 45), -100, 100);
  }

  const sMom = closes.length >= 4 ? sMomNews * 0.5 + sTech * 0.5 : sMomNews;

  // Công thức tổng hợp WGC GRAM: S = 0.35·Opp + 0.30·Risk + 0.20·Flow + 0.15·Mom
  const score = Math.round(clamp(0.35 * sOpp + 0.3 * sRisk + 0.2 * sFlow + 0.15 * sMom, -100, 100));

  let trendCode: ForecastTrendCode = 'neutral';
  let trendLabel = 'Đi ngang / Giằng co';
  if (score >= 35) {
    trendCode = 'strong_bull';
    trendLabel = 'Tăng mạnh';
  } else if (score >= 12) {
    trendCode = 'bull';
    trendLabel = 'Nghiêng tăng';
  } else if (score <= -35) {
    trendCode = 'strong_bear';
    trendLabel = 'Áp lực giảm mạnh';
  } else if (score <= -12) {
    trendCode = 'bear';
    trendLabel = 'Nghiêng giảm';
  }

  const totalSentW = bullW + bearW + neuW || 1;
  const bullPct = Math.round((bullW / totalSentW) * 100);
  const bearPct = Math.round((bearW / totalSentW) * 100);
  const neuPct = Math.max(0, 100 - bullPct - bearPct);
  const confidence = Math.round(
    clamp(45 + Math.min(1, articles.length / 15) * 25 + (Math.abs(bullW - bearW) / totalSentW) * 30, 40, 92)
  );

  // Vùng giá mục tiêu 24h & 7 ngày (5 phiên giao dịch) theo độ biến động σ
  const sigma1d = computeDailyVolatility(closes);
  const sigma7d = sigma1d * Math.sqrt(5);
  const drift1d = (score / 100) * sigma1d * 0.9;
  const drift7d = (score / 100) * sigma7d * 0.9;

  const buildRange = (spot: number, drift: number, sigma: number, toMillions: boolean): PriceForecastRange | null => {
    if (!spot || spot <= 0) return null;
    const midRaw = spot * (1 + drift);
    const lowRaw = midRaw * (1 - sigma);
    const highRaw = midRaw * (1 + sigma);
    const roundFn = toMillions
      ? (v: number) => Math.round((v / 1_000_000) * 100) / 100
      : (v: number) => Math.round(v * 10) / 10;
    const spotRef = toMillions ? spot / 1_000_000 : spot;
    const low = roundFn(lowRaw);
    const mid = roundFn(midRaw);
    const high = roundFn(highRaw);
    const pct = (v: number) => Math.round(((v - spotRef) / spotRef) * 1000) / 10;
    return {
      low,
      mid,
      high,
      deltaLowPct: pct(low),
      deltaMidPct: pct(mid),
      deltaHighPct: pct(high),
    };
  };

  const pillarsRounded = {
    opportunityCost: Math.round(sOpp),
    riskUncertainty: Math.round(sRisk),
    structuralFlows: Math.round(sFlow),
    momentum: Math.round(sMom),
  };

  const takeaways: string[] = [];
  if (pillarsRounded.opportunityCost >= 10) {
    takeaways.push(
      `Chi phí cơ hội (+${pillarsRounded.opportunityCost}): Kỳ vọng Fed nới lỏng/hạ lãi suất hoặc USD suy yếu đang hỗ trợ giá vàng.`
    );
  } else if (pillarsRounded.opportunityCost <= -10) {
    takeaways.push(
      `Chi phí cơ hội (${pillarsRounded.opportunityCost}): Lợi suất Mỹ hoặc đồng USD giữ sức mạnh đang gây áp lực lên vàng.`
    );
  } else {
    takeaways.push(
      `Chi phí cơ hội (${pillarsRounded.opportunityCost >= 0 ? '+' : ''}${pillarsRounded.opportunityCost}): Tín hiệu lãi suất Fed và USD hiện khá cân bằng.`
    );
  }

  if (pillarsRounded.riskUncertainty >= 10) {
    takeaways.push(
      `Rủi ro & Địa chính trị (+${pillarsRounded.riskUncertainty}): Căng thẳng địa chính trị/thuế quan kích hoạt lực cầu trú ẩn an toàn.`
    );
  } else if (pillarsRounded.riskUncertainty <= -10) {
    takeaways.push(
      `Rủi ro & Địa chính trị (${pillarsRounded.riskUncertainty}): Tâm lý thị trường ổn định làm dịu nhu cầu trú ẩn.`
    );
  }

  if (closes.length >= 4 && spotXau > 0) {
    const pos = spotXau >= ema7 ? 'trên' : 'dưới';
    takeaways.push(
      `Kỹ thuật & Đồng thuận: XAU/USD đang giao dịch ${pos} EMA-7 (${ema7.toFixed(1)} $/oz), RSI-14 = ${rsi14.toFixed(1)}; ${bullPct}% tin nghiêng tăng vs ${bearPct}% nghiêng giảm.`
    );
  } else {
    takeaways.push(`Đồng thuận tin tức (Kitco-style): ${bullPct}% hỗ trợ tăng, ${neuPct}% trung lập, ${bearPct}% áp lực giảm.`);
  }

  return {
    current: {
      xauUsd: spotXau > 0 ? Math.round(spotXau * 10) / 10 : null,
      vnSell: market.vnSell > 0 ? Math.round((market.vnSell / 1_000_000) * 100) / 100 : null,
      vnBuy: market.vnBuy > 0 ? Math.round((market.vnBuy / 1_000_000) * 100) / 100 : null,
      updatedAt: market.updatedAt,
    },
    score,
    trendCode,
    trendLabel,
    confidence,
    sentiment: { bullPct, neuPct, bearPct },
    pillars: pillarsRounded,
    metrics: {
      ema7: ema7 > 0 ? Math.round(ema7 * 10) / 10 : null,
      rsi14: closes.length >= 4 ? Math.round(rsi14 * 10) / 10 : null,
      sigma1dPct: Math.round(sigma1d * 10000) / 100,
    },
    ranges: {
      xau24h: buildRange(spotXau, drift1d, sigma1d, false),
      xau7d: buildRange(spotXau, drift7d, sigma7d, false),
      // Vàng nhẫn 9999 VN thường truyền dẫn ~85% biên độ biến động XAU ngắn hạn
      vn24h: buildRange(market.vnSell, drift1d * 0.85, sigma1d * 0.85, true),
      vn7d: buildRange(market.vnSell, drift7d * 0.85, sigma7d * 0.85, true),
    },
    takeaways,
  };
}
