// ============================================================================
// gold_expert_engine.ts — Trích xuất & xếp hạng 3–5 nhận định giá vàng mới nhất
// của các chuyên gia, chiến lược gia và tổ chức uy tín trên thế giới.
// Engine thuần TypeScript, không import React.
// ============================================================================

import type { FeedSourceConfig, RawFeedItem } from './news_engine';

export type ExpertStance = 'bullish' | 'bearish' | 'neutral';

export interface GoldExpertOutlook {
  id: string;
  expertName: string;
  stance: ExpertStance;
  priceTarget: string | null;
  title: string;
  summary: string;
  originalTitle: string;
  originalSummary: string;
  source: string;
  url: string;
  publishedAt: string | null;
  hoursAgo: number;
  translated: boolean;
}

/** 2 truy vấn Google News RSS chuyên biệt cho nhận định chuyên gia & ngân hàng (nằm sẵn trong allowlist Rust) */
export const EXPERT_GOLD_FEED_SOURCES: FeedSourceConfig[] = [
  {
    name: 'Google News (Banks/Institutions)',
    url: 'https://news.google.com/rss/search?q=gold+(%22Goldman+Sachs%22+OR+%22JPMorgan%22+OR+%22JP+Morgan%22+OR+%22UBS%22+OR+%22Citigroup%22+OR+%22Citi%22+OR+%22Bank+of+America%22+OR+%22Morgan+Stanley%22+OR+%22BCA+Research%22+OR+%22World+Gold+Council%22+OR+%22Saxo+Bank%22+OR+%22TD+Securities%22+OR+%22StoneX%22+OR+%22ING%22+OR+%22ANZ%22+OR+%22HSBC%22+OR+%22Commerzbank%22)+when:7d&hl=en-US&gl=US&ceid=US:en',
    authority: 90,
    isGoogleNews: true,
  },
  {
    name: 'Google News (Gold Strategists)',
    url: 'https://news.google.com/rss/search?q=(gold+price+OR+XAU/USD)+(strategist+OR+analyst+OR+%22price+target%22+OR+outlook+OR+forecast)+(Kitco+OR+Reuters+OR+Bloomberg+OR+CNBC+OR+FXStreet)+when:3d&hl=en-US&gl=US&ceid=US:en',
    authority: 88,
    isGoogleNews: true,
  },
];

interface KnownExpertDef {
  key: string;
  label: string;
  re: RegExp;
  authority: number;
}

const KNOWN_EXPERTS: KnownExpertDef[] = [
  { key: 'goldman_sachs', label: 'Goldman Sachs', re: /\bGoldman\s*Sachs\b/i, authority: 98 },
  { key: 'jpmorgan', label: 'J.P. Morgan', re: /\bJ\.?P\.?\s*Morgan\b/i, authority: 98 },
  { key: 'ubs', label: 'UBS', re: /\bUBS\b/, authority: 96 },
  {
    key: 'citi',
    label: 'Citigroup (Citi)',
    re: /\bCitigroup\b|\bCiti\b(?=\s+(?:analyst|strategist|bank|sees|cuts|raises|forecast|outlook|gold|research))/i,
    authority: 96,
  },
  { key: 'bofa', label: 'Bank of America', re: /\bBank\s+of\s+America\b|\bBofA\b/i, authority: 96 },
  { key: 'morgan_stanley', label: 'Morgan Stanley', re: /\bMorgan\s+Stanley\b/i, authority: 96 },
  { key: 'wgc', label: 'World Gold Council', re: /\bWorld\s+Gold\s+Council\b|\bWGC\b/i, authority: 97 },
  { key: 'bca_research', label: 'BCA Research', re: /\bBCA\s+Research\b/i, authority: 94 },
  { key: 'saxo_bank', label: 'Saxo Bank (Ole Hansen)', re: /\bSaxo\s+Bank\b|\bOle\s+Hansen\b/i, authority: 93 },
  {
    key: 'td_securities',
    label: 'TD Securities',
    re: /\bTD\s+Securities\b|\bBart\s+Melek\b|\bDaniel\s+Ghali\b/i,
    authority: 93,
  },
  { key: 'stonex', label: 'StoneX', re: /\bStoneX\b|\bRhona\s+O['’]Connell\b/i, authority: 92 },
  { key: 'hsbc', label: 'HSBC', re: /\bHSBC\b/, authority: 93 },
  { key: 'anz', label: 'ANZ Research', re: /\bANZ\b/, authority: 91 },
  {
    key: 'ing',
    label: 'ING Think',
    re: /\bING\b(?:\s+(?:Think|Group|analyst|strategist|commodity|sees|says))?/i,
    authority: 90,
  },
  { key: 'commerzbank', label: 'Commerzbank', re: /\bCommerzbank\b/i, authority: 91 },
  {
    key: 'standard_chartered',
    label: 'Standard Chartered',
    re: /\bStandard\s+Chartered\b|\bSuki\s+Cooper\b/i,
    authority: 92,
  },
  { key: 'wells_fargo', label: 'Wells Fargo', re: /\bWells\s+Fargo\b/i, authority: 90 },
  { key: 'deutsche_bank', label: 'Deutsche Bank', re: /\bDeutsche\s+Bank\b/i, authority: 91 },
  { key: 'societe_generale', label: 'Société Générale', re: /\bSoci[eé]t[eé]\s+G[eé]n[eé]rale\b/i, authority: 90 },
  { key: 'bmo', label: 'BMO Capital Markets', re: /\bBMO\b/, authority: 89 },
  { key: 'heraeus', label: 'Heraeus Precious Metals', re: /\bHeraeus\b/i, authority: 89 },
  { key: 'jim_wyckoff', label: 'Jim Wyckoff (Kitco)', re: /\bJim\s+Wyckoff\b/i, authority: 86 },
  { key: 'neils_christensen', label: 'Neils Christensen (Kitco)', re: /\bNeils\s+Christensen\b/i, authority: 85 },
  { key: 'fxstreet_analyst', label: 'Chuyên gia FXStreet', re: /\bFXStreet\b/i, authority: 83 },
  { key: 'fxempire_analyst', label: 'Chuyên gia FXEmpire', re: /\bFXEmpire\b/i, authority: 82 },
];

const GOLD_TOPIC_RE = /\b(gold|xau|bullion|precious metal)\b/i;
const PRICE_FOCUS_RE =
  /\b(outlook|forecast|target|rally|selloff|sell-?off|support|resistance|bullish|bearish|rebound|slide|slump|surge|climb|fed|dollar|yield|pce|cpi|cut|hike|trade)\b/i;
const INFRA_NOISE_RE = /\b(pooled gold interests|pgi|settlement model|digital gold trading|mine development)\b/i;

const NEG_RE =
  /\b(no|not|never|unlikely|delays?|ends?|abandons?|cuts?|lowers?|slashes?|moves?\s+to\s+the\s+sidelines|cools?|fades?)\b/i;
const BULL_RE =
  /\b(bullish|rally|rallies|surge|surges|soar|soars|upside|raises?\s+(?:gold\s+)?target|higher\s+gold|rebound|rebounds|sees\s+gold\s+(?:at|reaching|hitting)|top\s+pick|buy\s+gold)\b/gi;
const BEAR_RE =
  /\b(bearish|selloff|sell-?off|slump|drop|drops|falls|tumbles|slips|cuts?\s+(?:gold\s+)?(?:target|forecast)|downside|headwinds|hawkish|rate\s+hike|sidelines|ends?\s+four-year\s+bullish)\b/gi;

function detectExpert(item: RawFeedItem): { expertKey: string; expertName: string; authority: number } | null {
  const txt = `${item.originalTitle} ${item.originalSummary} ${item.source}`;
  for (const exp of KNOWN_EXPERTS) {
    if (exp.re.test(txt)) {
      return { expertKey: exp.key, expertName: exp.label, authority: exp.authority };
    }
  }
  // Bóc tên chuyên gia ở đuôi phỏng vấn Kitco ("... – Tên chuyên gia / Tổ chức")
  const m = item.originalTitle.match(/\s[–—-]\s([A-Z][A-Za-z0-9.'’\s-]{3,45})$/);
  if (m) {
    const cand = m[1].trim();
    if (!/Kitco\s*(AM|PM)?\s*Report|Video|Podcast|Exclusive/i.test(cand)) {
      return {
        expertKey: cand.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        expertName: cand,
        authority: 84,
      };
    }
  }
  return null;
}

function extractPriceTarget(txt: string, currentXauUsd: number): { priceTarget: string | null; stalePenalty: number } {
  const matches = Array.from(txt.matchAll(/\$([2-6],?[0-9]{3}(?:\.[0-9]+)?)/g));
  const candidates: number[] = [];
  for (const m of matches) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 2000 && val <= 6500) candidates.push(val);
  }
  if (!candidates.length) return { priceTarget: null, stalePenalty: 0 };

  if (currentXauUsd > 0) {
    candidates.sort((a, b) => Math.abs(a - currentXauUsd) - Math.abs(b - currentXauUsd));
  }
  const best = candidates[0];
  const dev = currentXauUsd > 0 ? Math.abs(best - currentXauUsd) / currentXauUsd : 0;
  const isLongTerm = /\b(2027|2028|long[- ]term|year[- ]end|next year)\b/i.test(txt);
  // Hạ điểm nếu mốc giá lệch quá 35% so với giá spot hiện tại mà không ghi rõ khung dài hạn
  const stalePenalty = dev > 0.35 && !isLongTerm ? 35 : 0;
  return { priceTarget: `$${best.toLocaleString('en-US')}`, stalePenalty };
}

function detectStance(txt: string): ExpertStance {
  let score = 0;
  BULL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = BULL_RE.exec(txt)) !== null) {
    const pre = txt.slice(Math.max(0, m.index - 28), m.index);
    score += NEG_RE.test(pre) ? -1 : 1;
  }
  BEAR_RE.lastIndex = 0;
  while ((m = BEAR_RE.exec(txt)) !== null) {
    const pre = txt.slice(Math.max(0, m.index - 28), m.index);
    score += NEG_RE.test(pre) ? 1 : -1;
  }
  if (score >= 1) return 'bullish';
  if (score <= -1) return 'bearish';
  return 'neutral';
}

/**
 * Lọc và chọn Top 3–5 nhận định giá vàng mới nhất từ các chuyên gia & tổ chức uy tín.
 * - Freshness Gate: ưu tiên <= 72 giờ; tối đa 7 ngày để không lệch với giá XAU/USD hiện tại.
 * - Mỗi chuyên gia/tổ chức chỉ giữ tối đa 1 nhận định.
 */
export function extractExpertOutlooks(
  rawItems: RawFeedItem[],
  currentXauUsd: number,
  nowMs = Date.now()
): GoldExpertOutlook[] {
  const h72 = 72 * 3600 * 1000;
  const d7 = 7 * 24 * 3600 * 1000;

  interface Candidate {
    item: RawFeedItem;
    expertKey: string;
    expertName: string;
    hoursAgo: number;
    within72h: boolean;
    priceTarget: string | null;
    stance: ExpertStance;
    score: number;
  }

  let candidates: Candidate[] = [];
  for (const it of rawItems) {
    if (!it.timestamp) continue;
    const ageMs = nowMs - it.timestamp;
    if (ageMs < -6 * 3600 * 1000 || ageMs > d7) continue;

    const fullTxt = `${it.originalTitle}. ${it.originalSummary}`;
    if (!GOLD_TOPIC_RE.test(fullTxt)) continue;

    const exp = detectExpert(it);
    if (!exp) continue;

    const hoursAgo = Math.max(0, Math.round((ageMs / 3600000) * 10) / 10);
    const { priceTarget, stalePenalty } = extractPriceTarget(fullTxt, currentXauUsd);
    const stance = detectStance(fullTxt);

    // Điểm độ mới suy giảm theo hằng số 36 giờ + điểm uy tín + mức độ tập trung vào xu hướng giá
    const freshnessW = 100 * Math.exp(-hoursAgo / 36);
    const specificityW = (priceTarget ? 85 : 55) + (it.originalSummary !== it.originalTitle ? 15 : 0);
    const focusBonus = (PRICE_FOCUS_RE.test(fullTxt) ? 18 : 0) - (INFRA_NOISE_RE.test(fullTxt) ? 25 : 0);
    const score = Math.round(0.45 * freshnessW + 0.3 * exp.authority + 0.25 * specificityW + focusBonus - stalePenalty);

    candidates.push({
      item: it,
      expertKey: exp.expertKey,
      expertName: exp.expertName,
      hoursAgo,
      within72h: ageMs <= h72,
      priceTarget,
      stance,
      score,
    });
  }

  const recent72 = candidates.filter((c) => c.within72h);
  if (recent72.length >= 3) {
    candidates = recent72;
  }

  candidates.sort((a, b) => b.score - a.score || a.hoursAgo - b.hoursAgo);

  const picked: GoldExpertOutlook[] = [];
  const seenExperts = new Set<string>();
  const seenTitles = new Set<string>();

  for (const c of candidates) {
    if (seenExperts.has(c.expertKey)) continue;
    const normTitle = c.item.originalTitle.toLowerCase().slice(0, 45);
    if (seenTitles.has(normTitle)) continue;

    seenExperts.add(c.expertKey);
    seenTitles.add(normTitle);
    picked.push({
      id: `expert-${picked.length + 1}`,
      expertName: c.expertName,
      stance: c.stance,
      priceTarget: c.priceTarget,
      title: c.item.originalTitle,
      summary: c.item.originalSummary,
      originalTitle: c.item.originalTitle,
      originalSummary: c.item.originalSummary,
      source: c.item.source,
      url: c.item.url,
      publishedAt: c.item.publishedAt,
      hoursAgo: c.hoursAgo,
      translated: false,
    });
    if (picked.length >= 5) break;
  }

  return picked;
}
