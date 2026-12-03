// ============================================================================
// news_engine.ts — Phân tích RSS/Atom quốc tế, gom cụm sự kiện,
// chấm điểm độ Hot toàn cầu và gắn nhãn tin Công nghệ (T) / Vàng & Vĩ mô (L).
// Engine thuần TypeScript, không import React.
// ============================================================================

export type TechCategory = 'mobile' | 'hardware' | 'ai' | 'tech';

export type GoldNewsCategory =
  | 'Phân tích Vàng'
  | 'Fed & Lãi suất'
  | 'USD & Lạm phát'
  | 'Địa chính trị'
  | 'NHTW & ETF'
  | 'Kinh tế vĩ mô';

export type GoldImpact = 'bullish' | 'bearish' | 'neutral';

export interface RelatedSource {
  name: string;
  url: string;
}

export interface FeedSourceConfig {
  name: string;
  url: string;
  /** Điểm uy tín nguồn trên thang 0..100 */
  authority: number;
  /** Hệ số tin cậy dùng cho mô hình dự báo vàng */
  trust?: number;
  isGoogleNews?: boolean;
}

export interface RawFeedItem {
  source: string;
  feedSource: string;
  feedRank: number | null;
  authority: number;
  trust: number;
  originalTitle: string;
  originalSummary: string;
  url: string;
  publishedAt: string | null;
  timestamp: number | null;
}

export interface HnHit {
  title: string;
  url: string;
  points: number;
  tokens: Set<string>;
}

export interface RankedTechArticle {
  id: string;
  category: TechCategory;
  tag: string;
  title: string;
  summary: string;
  originalTitle: string;
  originalSummary: string;
  source: string;
  url: string;
  publishedAt: string | null;
  hoursAgo: number;
  hotScore: number;
  coverageCount: number;
  relatedSources: RelatedSource[];
  translated: boolean;
}

export interface RankedGoldArticle {
  id: string;
  category: GoldNewsCategory;
  impact: GoldImpact;
  title: string;
  summary: string;
  originalTitle: string;
  originalSummary: string;
  source: string;
  url: string;
  publishedAt: string | null;
  hoursAgo: number;
  hotScore: number;
  coverageCount: number;
  relatedSources: RelatedSource[];
  translated: boolean;
  /** Lưu giữ trọng số nguồn & độ mới phục vụ engine dự báo giá vàng */
  trust: number;
  topicFit: number;
}

export const TECH_FEED_SOURCES: FeedSourceConfig[] = [
  { name: 'GSMArena', url: 'https://www.gsmarena.com/rss-news-reviews.php3', authority: 90 },
  { name: '9to5Mac', url: 'https://9to5mac.com/feed/', authority: 85 },
  { name: '9to5Google', url: 'https://9to5google.com/feed/', authority: 85 },
  { name: "Tom's Hardware", url: 'https://www.tomshardware.com/feeds.xml', authority: 92 },
  { name: 'VideoCardz', url: 'https://videocardz.com/rss-feed', authority: 88 },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', authority: 92 },
  { name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', authority: 94 },
  { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/technology-lab', authority: 90 },
];

export const GOLD_FEED_SOURCES: FeedSourceConfig[] = [
  { name: 'Kitco News', url: 'https://www.kitco.com/news/rss/kitconewsfeedextended.xml', authority: 95, trust: 1.25 },
  { name: 'FXStreet', url: 'https://www.fxstreet.com/rss/news', authority: 92, trust: 1.25 },
  { name: 'Investing.com', url: 'https://www.investing.com/rss/news_11.rss', authority: 88, trust: 1.15 },
  { name: 'Mining.com', url: 'https://www.mining.com/feed/', authority: 85, trust: 1.1 },
  {
    name: 'CNBC Economy',
    url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258',
    authority: 92,
    trust: 1.15,
  },
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', authority: 90, trust: 1.05 },
  { name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', authority: 90, trust: 1.1 },
  {
    name: 'Google News (Gold/Fed)',
    url: 'https://news.google.com/rss/search?q=gold+price+(Fed+OR+dollar+OR+geopolitical)+when:1d&hl=en-US&gl=US&ceid=US:en',
    authority: 82,
    trust: 1.2,
    isGoogleNews: true,
  },
];

export const HN_FRONT_PAGE_URL = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30';

// ============================================================================
// GIẢI MÃ & PHÂN TÍCH XML (RSS 2.0 + ATOM)
// ============================================================================

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#039;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
  '&hellip;': '…',
};

function decodeEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : _;
    })
    .replace(/&(amp|lt|gt|quot|apos|#039|nbsp|mdash|ndash|rsquo|lsquo|rdquo|ldquo|hellip);/g, (m) => ENTITY_MAP[m] ?? m);
}

function cleanHtmlText(raw: string): string {
  if (!raw) return '';
  let s = decodeEntities(raw);
  s = s.replace(/<[^>]+>/g, ' ');
  s = decodeEntities(s);
  return s.replace(/\s+/g, ' ').trim();
}

function extractTagContent(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
    const m = block.match(re);
    if (m && m[1]) return m[1];
  }
  return '';
}

function cleanTrackingUrl(rawUrl: string): string {
  const s = decodeEntities(rawUrl).trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    const drop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'ocid', 'guccounter'];
    for (const p of drop) parsed.searchParams.delete(p);
    return parsed.toString();
  } catch {
    return s;
  }
}

/** Phân tích cả RSS 2.0 (<item>) lẫn Atom (<entry>) thành danh sách chuẩn hóa */
export function parseFeedXml(xml: string, sourceCfg: FeedSourceConfig): RawFeedItem[] {
  if (!xml || (!xml.includes('<item') && !xml.includes('<entry'))) return [];
  const isAtom = xml.includes('<entry') && !xml.includes('<item>');
  const blocks = isAtom
    ? xml.match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) ?? []
    : xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) ?? [];

  const items: RawFeedItem[] = [];

  for (let idx = 0; idx < blocks.length; idx++) {
    const blk = blocks[idx];
    let title = cleanHtmlText(extractTagContent(blk, ['title']));
    let publisher = sourceCfg.name;

    // Google News RSS gộp nhiều báo khác nhau: tách publisher gốc để tính Coverage chính xác
    if (sourceCfg.isGoogleNews) {
      const gSrc = cleanHtmlText(extractTagContent(blk, ['source']));
      if (gSrc) {
        publisher = gSrc;
      } else {
        const dashIdx = title.lastIndexOf(' - ');
        if (dashIdx > 15) publisher = title.slice(dashIdx + 3).trim();
      }
      const escapedPub = publisher.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      title = title.replace(new RegExp(`\\s*-\\s*${escapedPub}$`, 'i'), '').trim();
    }

    let link = '';
    if (isAtom) {
      const linkMatch =
        blk.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i) ||
        blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["'][^>]*\/?>/i) ||
        blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
      if (linkMatch) link = linkMatch[1];
    } else {
      link = cleanHtmlText(extractTagContent(blk, ['link', 'guid']));
      if (!link.startsWith('http')) {
        const hrefM = blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
        if (hrefM) link = hrefM[1];
      }
    }
    link = cleanTrackingUrl(link);

    const rawDesc = extractTagContent(blk, ['description', 'summary', 'content:encoded', 'content']);
    let summary = cleanHtmlText(rawDesc)
      .replace(/\s*(Read more|Continue reading|The post .*? appeared first on .*?)\.?$/i, '')
      .trim();
    if (summary.length > 220) {
      summary = `${summary.slice(0, 217).replace(/\s+\S*$/, '')}…`;
    }

    const dateStr = cleanHtmlText(extractTagContent(blk, ['pubDate', 'published', 'updated', 'dc:date']));
    const ts = dateStr ? Date.parse(dateStr) : NaN;
    const validTs = Number.isFinite(ts) ? ts : null;

    const authority = sourceCfg.isGoogleNews
      ? /reuters|bloomberg|kitco|fxstreet|cnbc|wsj|ft\.com|mining|world gold/i.test(publisher)
        ? 90
        : 75
      : sourceCfg.authority;

    if (title && link.startsWith('http')) {
      items.push({
        source: publisher,
        feedSource: sourceCfg.name,
        feedRank: sourceCfg.isGoogleNews ? idx : null,
        authority,
        trust: sourceCfg.trust ?? 1.0,
        originalTitle: title,
        originalSummary: summary || title,
        url: link,
        publishedAt: validTs ? new Date(validTs).toISOString() : null,
        timestamp: validTs,
      });
    }
  }
  return items;
}

/** Phân tích JSON trả về từ Hacker News Algolia front_page */
export function parseHnAlgoliaJson(rawJson: string): HnHit[] {
  try {
    const parsed = JSON.parse(rawJson) as { hits?: Array<{ title?: string; url?: string; points?: number }> };
    return (parsed.hits ?? []).map((h) => {
      const title = String(h.title ?? '');
      return {
        title,
        url: String(h.url ?? ''),
        points: Number(h.points ?? 0),
        tokens: tokenizeTitle(title),
      };
    });
  } catch {
    return [];
  }
}

/** Giữ tin trong 36h gần nhất; nếu ít tin tự nới lên 72h */
export function filterRecentItems(items: RawFeedItem[], nowMs: number): RawFeedItem[] {
  const h36 = 36 * 3600 * 1000;
  const h72 = 72 * 3600 * 1000;
  let recent = items.filter(
    (it) => it.timestamp !== null && nowMs - it.timestamp <= h36 && it.timestamp <= nowMs + 6 * 3600 * 1000
  );
  if (recent.length < 20) {
    recent = items.filter(
      (it) => it.timestamp === null || (nowMs - it.timestamp <= h72 && it.timestamp <= nowMs + 6 * 3600 * 1000)
    );
  }
  return recent.length < 12 ? items : recent;
}

// ============================================================================
// GOM CỤM SỰ KIỆN (STORY CLUSTERING) & CHẤM ĐIỂM ĐỘ HOT TOÀN CẦU
// ============================================================================

const TITLE_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'over', 'after',
  'new', 'how', 'why', 'what', 'here', 'amid', 'near', 'ahead', 'says', 'report',
  'news', 'today', 'latest', 'update', 'could', 'will', 'are', 'was', 'has', 'have',
]);

// Loại từ chủ đề chung & hậu tố tên thiết bị phổ biến để tránh gộp nhầm 2 mẫu máy khác nhau
const ENTITY_IGNORE = new Set([
  'The', 'And', 'For', 'With', 'From', 'New', 'How', 'Why', 'What', 'Here',
  'This', 'That', 'Gold', 'Silver', 'Price', 'Prices', 'Today', 'News',
  'Report', 'Market', 'Markets', 'Fed', 'USD', 'US', 'UK', 'AI', 'PC',
  'Tech', 'Global', 'World', 'Rate', 'Rates', 'Data', 'Amid', 'After', 'Next',
  'Pro', 'Max', 'Ultra', 'Plus', 'Lite', 'Mini', 'Samsung', 'Galaxy', 'Apple',
  'Google', 'Windows', 'iPhone', 'Android', 'Watch', 'Fold', 'Pixel',
]);

export function tokenizeTitle(str: string): Set<string> {
  return new Set(
    str
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !TITLE_STOPWORDS.has(w))
  );
}

function extractSpecificEntities(title: string): Set<string> {
  const ents = new Set<string>();
  const matches = title.match(/\b(?:[A-Z][a-zA-Z0-9.+/-]{1,}|[0-9]+(?:[.,][0-9]+)?%?)\b/g) ?? [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,]+$/, '');
    if (cleaned.length < 2 || ENTITY_IGNORE.has(cleaned)) continue;
    ents.add(cleaned.toLowerCase());
  }
  return ents;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

function countSharedEntities(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const e of a) if (b.has(e)) shared++;
  return shared;
}

interface StoryCluster {
  repTok: Set<string>;
  repEnt: Set<string>;
  items: RawFeedItem[];
}

/**
 * Gom cụm các bài đưa tin cùng sự kiện toàn cầu:
 * Khớp khi Jaccard tiêu đề >= 0.30 HOẶC chung >= 2 thực thể đặc thù / số liệu.
 */
export function clusterFeedItems(items: RawFeedItem[]): StoryCluster[] {
  const clusters: StoryCluster[] = [];
  for (const it of items) {
    const tok = tokenizeTitle(it.originalTitle);
    const ent = extractSpecificEntities(it.originalTitle);
    let target: StoryCluster | null = null;
    for (const cl of clusters) {
      if (jaccardSimilarity(tok, cl.repTok) >= 0.3 || countSharedEntities(ent, cl.repEnt) >= 2) {
        target = cl;
        break;
      }
    }
    if (target) {
      target.items.push(it);
    } else {
      clusters.push({ repTok: tok, repEnt: ent, items: [it] });
    }
  }
  return clusters;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ============================================================================
// PHÂN LOẠI & XẾP HẠNG TIN CÔNG NGHỆ (CỘT T)
// ============================================================================

const MOBILE_RE =
  /\b(iphone|ios|android|galaxy|pixel|snapdragon|exynos|dimensity|xiaomi|oppo|vivo|oneplus|foldable|smartphone|phone|mobile|ipad|watchos|airpods|qualcomm|mediatek|samsung mobile|honor|huawei|nothing phone)\b/i;
const HARDWARE_RE =
  /\b(gpu|rtx|geforce|radeon|ryzen|intel|core ultra|cpu|processor|chipset|ssd|nvme|ddr5|ram|motherboard|pcie|tsmc|semiconductor|nvidia|amd|laptop|desktop|monitor|oled|display|cooling|psu|chassis|asus|msi|gigabyte|asrock|benchmarked|overclock|vram|hbm|dram|memory)\b/i;
const AI_RE =
  /\b(ai|artificial intelligence|openai|chatgpt|gpt-?4|gpt-?5|claude|anthropic|gemini|deepmind|llm|agent|agentic|deepseek|llama|mistral|copilot|generative|neural|model|inference|training|npu|perplexity|xai|grok|cursor|sora)\b/i;
const CLICKBAIT_RE =
  /\b(deal|deals|discount|save \$|coupon|promo|black friday|cyber monday|gift guide|best deals|off right now|price drop|price tracking)\b/i;

const TECH_CAT_LABEL: Record<TechCategory, string> = {
  mobile: 'Điện thoại',
  hardware: 'Phần cứng PC',
  ai: 'AI',
  tech: 'Công nghệ',
};

function classifyTechCategory(item: RawFeedItem): TechCategory {
  const txt = `${item.originalTitle} ${item.originalSummary}`;
  const isAI = AI_RE.test(txt);
  const isHW = HARDWARE_RE.test(txt);
  const isMob = MOBILE_RE.test(txt);
  if (isMob && !isHW) return 'mobile';
  if (isHW && !isMob) return 'hardware';
  if (isAI && !isMob && !isHW) return 'ai';
  if (isMob && /iphone|galaxy|pixel|phone|android|ios|smartphone/i.test(item.originalTitle)) return 'mobile';
  if (isHW && /gpu|rtx|cpu|ryzen|intel|amd|ssd|ram|pc|laptop|chip|nvidia/i.test(item.originalTitle)) return 'hardware';
  if (isAI) return 'ai';
  if (isHW) return 'hardware';
  if (isMob) return 'mobile';
  return 'tech';
}

function matchHnSocialScore(members: RawFeedItem[], hnHits: HnHit[]): number {
  if (!hnHits.length) return 0;
  let maxPts = 0;
  for (const it of members) {
    const itTok = tokenizeTitle(it.originalTitle);
    let itHostPath = '';
    try {
      const u = new URL(it.url);
      itHostPath = `${u.hostname.replace(/^www\./, '')}${u.pathname}`;
    } catch {
      /* bỏ qua URL lỗi */
    }
    for (const h of hnHits) {
      let matched = false;
      if (h.url && itHostPath) {
        try {
          const hu = new URL(h.url);
          const hHostPath = `${hu.hostname.replace(/^www\./, '')}${hu.pathname}`;
          if (hHostPath === itHostPath) matched = true;
        } catch {
          /* bỏ qua */
        }
      }
      if (!matched && jaccardSimilarity(itTok, h.tokens) >= 0.4) matched = true;
      if (matched && h.points > maxPts) maxPts = h.points;
    }
  }
  return Math.min(100, maxPts / 5);
}

/**
 * Chấm điểm độ Hot toàn cầu và xếp hạng Top 25 tin Công nghệ cho T:
 * Hot = 0.40·Coverage + 0.25·Recency + 0.15·Authority + 0.10·Social + 0.10·TopicFit - DealPenalty
 */
export function rankTechArticles(rawItems: RawFeedItem[], hnHits: HnHit[], nowMs = Date.now()): RankedTechArticle[] {
  const recent = filterRecentItems(rawItems, nowMs);
  const clusters = clusterFeedItems(recent);

  const scored = clusters.map((cl) => {
    const members = [...cl.items].sort((a, b) => {
      if (b.authority !== a.authority) return b.authority - a.authority;
      return (b.timestamp ?? 0) - (a.timestamp ?? 0);
    });
    const rep = members[0];

    const uniqueSources = new Map<string, RelatedSource>();
    for (const m of members) {
      const key = m.source.toLowerCase();
      if (!uniqueSources.has(key)) uniqueSources.set(key, { name: m.source, url: m.url });
    }
    const coverageCount = uniqueSources.size;
    const relatedSources = Array.from(uniqueSources.values()).filter((s) => s.url !== rep.url);

    // Điểm phủ sóng đa nguồn (thang logarit, 8 nguồn = 100 điểm)
    const coverageScore = Math.min(100, (100 * Math.log2(1 + coverageCount)) / Math.log2(1 + 8));
    const newestTs = Math.max(...members.map((m) => m.timestamp ?? 0));
    const hoursAgo = newestTs > 0 ? Math.max(0, (nowMs - newestTs) / 3600000) : 18;
    // Điểm độ mới suy giảm theo hàm mũ với hằng số 18 giờ
    const recencyScore = 100 * Math.exp(-hoursAgo / 18);
    const authorityScore = rep.authority;
    const socialScore = matchHnSocialScore(members, hnHits);
    const category = classifyTechCategory(rep);
    // Ưu tiên 3 mảng trọng tâm của T: Điện thoại, Phần cứng PC, AI
    const topicFitScore = category === 'mobile' || category === 'hardware' || category === 'ai' ? 100 : 30;
    const dealPenalty = CLICKBAIT_RE.test(rep.originalTitle) ? 40 : 0;

    const hotScore = Math.round(
      clamp(
        0.4 * coverageScore +
          0.25 * recencyScore +
          0.15 * authorityScore +
          0.1 * socialScore +
          0.1 * topicFitScore -
          dealPenalty,
        0,
        100
      )
    );

    return {
      rep,
      category,
      hoursAgo: Math.round(hoursAgo * 10) / 10,
      hotScore,
      coverageCount,
      relatedSources,
    };
  });

  scored.sort((a, b) => b.hotScore - a.hotScore || a.hoursAgo - b.hoursAgo);

  // Bảo đảm Top 10 luôn có ít nhất 1 tin của mỗi mảng trọng tâm (mobile, hardware, ai) nếu kho tin có
  const top10 = scored.slice(0, 10);
  const rest = scored.slice(10);
  for (const reqCat of ['mobile', 'hardware', 'ai'] as const) {
    if (!top10.some((x) => x.category === reqCat)) {
      const idx = rest.findIndex((x) => x.category === reqCat);
      if (idx >= 0) {
        const [promoted] = rest.splice(idx, 1);
        let swapIdx = -1;
        for (let i = top10.length - 1; i >= 0; i--) {
          const c = top10[i].category;
          if (top10.filter((x) => x.category === c).length > 1 || c === 'tech') {
            swapIdx = i;
            break;
          }
        }
        if (swapIdx >= 0) {
          const demoted = top10[swapIdx];
          top10[swapIdx] = promoted;
          rest.unshift(demoted);
        }
      }
    }
  }

  return [...top10, ...rest].slice(0, 25).map((x, idx) => ({
    id: `live-tech-${idx + 1}`,
    category: x.category,
    tag: TECH_CAT_LABEL[x.category],
    title: x.rep.originalTitle,
    summary: x.rep.originalSummary,
    originalTitle: x.rep.originalTitle,
    originalSummary: x.rep.originalSummary,
    source: x.rep.source,
    url: x.rep.url,
    publishedAt: x.rep.publishedAt,
    hoursAgo: x.hoursAgo,
    hotScore: x.hotScore,
    coverageCount: x.coverageCount,
    relatedSources: x.relatedSources,
    translated: false,
  }));
}

// ============================================================================
// LỌC & XẾP HẠNG TIN VÀNG, CHÍNH TRỊ & VĨ MÔ (CỘT L)
// ============================================================================

const GOLD_RELEVANCE_RE =
  /\b(gold|xau|bullion|precious metal|silver|fed|fomc|powell|federal reserve|rate cut|rate hike|interest rate|yield|treasury|dollar|dxy|cpi|pce|inflation|stagflation|tariff|trade war|geopolitic|sanction|middle east|ukraine|russia|iran|israel|china|central bank|pboc|etf|spdr|safe[- ]haven|recession|payrolls|gdp|ecb|boj)\b/i;

const NEGATION_RE =
  /\b(no|not|never|unlikely|delays?|postpones?|eases?|cools?|fades?|fails?\s+to|reduces?|drops?|avoids?|halts?|reverses?|lessens?|subdued)\b/i;

const QUICK_IMPACT_RULES: Array<{ re: RegExp; dir: 1 | -1; w: number }> = [
  { re: /\b(rate cut|dovish|weaker dollar|dxy falls|lower yields?|safe[- ]haven|geopolitical|tariff|trade war|central bank buy|pboc|etf inflows?|gold rises|gold jumps|gold surges|gold rallies|gold rebounds|record high)\b/gi, dir: 1, w: 12 },
  { re: /\b(rate hike|hawkish|stronger dollar|dxy rises|rising yields?|ceasefire|peace deal|etf outflows?|profit[- ]taking|gold falls|gold drops|gold slides|gold slips|gold plunges|gold declines|sell-?off)\b/gi, dir: -1, w: 12 },
];

function classifyGoldItem(item: RawFeedItem): { category: GoldNewsCategory; topicFit: number; impact: GoldImpact } {
  const txt = `${item.originalTitle}. ${item.originalSummary}`;
  let category: GoldNewsCategory = 'Kinh tế vĩ mô';
  let topicFit = 20;

  if (/\b(gold|xau|bullion|precious metal|kitco|mining)\b/i.test(txt)) {
    category = 'Phân tích Vàng';
    topicFit = 100;
  } else if (/\b(fed|fomc|powell|rate|yield|treasury|ecb|boj)\b/i.test(txt)) {
    category = 'Fed & Lãi suất';
    topicFit = 80;
  } else if (/\b(dollar|dxy|cpi|pce|inflation|usd)\b/i.test(txt)) {
    category = 'USD & Lạm phát';
    topicFit = 80;
  } else if (/\b(central bank|pboc|etf|spdr)\b/i.test(txt)) {
    category = 'NHTW & ETF';
    topicFit = 80;
  } else if (/\b(tariff|trade war|geopolitic|war|sanction|middle east|iran|israel|ukraine|russia|china|conflict)\b/i.test(txt)) {
    category = 'Địa chính trị';
    topicFit = 60;
  }

  let net = 0;
  for (const rule of QUICK_IMPACT_RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(txt)) !== null) {
      const prefix = txt.slice(Math.max(0, m.index - 32), m.index);
      const negated = NEGATION_RE.test(prefix);
      net += (negated ? -rule.dir : rule.dir) * rule.w;
    }
  }
  const impact: GoldImpact = net > 2 ? 'bullish' : net < -2 ? 'bearish' : 'neutral';
  return { category, topicFit, impact };
}

/**
 * Chấm điểm độ Hot toàn cầu và xếp hạng Top 25 tin Vàng & Vĩ mô cho L:
 * Hot = 0.40·Coverage + 0.25·Recency + 0.15·Authority + 0.10·Social(GoogleNewsTop) + 0.10·TopicFit
 */
export function rankGoldArticles(rawItems: RawFeedItem[], nowMs = Date.now()): RankedGoldArticle[] {
  const recent = filterRecentItems(rawItems, nowMs);
  const relevant = recent.filter((it) => GOLD_RELEVANCE_RE.test(`${it.originalTitle} ${it.originalSummary}`));
  const clusters = clusterFeedItems(relevant.length >= 15 ? relevant : recent);

  const scored = clusters.map((cl) => {
    const members = [...cl.items].sort((a, b) => {
      if (b.authority !== a.authority) return b.authority - a.authority;
      return (b.timestamp ?? 0) - (a.timestamp ?? 0);
    });
    const rep = members[0];
    const meta = classifyGoldItem(rep);

    const uniqueSources = new Map<string, RelatedSource>();
    for (const m of members) {
      const key = m.source.toLowerCase();
      if (!uniqueSources.has(key)) uniqueSources.set(key, { name: m.source, url: m.url });
    }
    const coverageCount = uniqueSources.size;
    const relatedSources = Array.from(uniqueSources.values()).filter((s) => s.url !== rep.url);

    const coverageScore = Math.min(100, (100 * Math.log2(1 + coverageCount)) / Math.log2(1 + 8));
    const newestTs = Math.max(...members.map((m) => m.timestamp ?? 0));
    const hoursAgo = newestTs > 0 ? Math.max(0, (nowMs - newestTs) / 3600000) : 16;
    const recencyScore = 100 * Math.exp(-hoursAgo / 18);
    const authorityScore = rep.authority;

    // Tin xuất hiện trên Google News Top feed nhận điểm Social tương ứng
    const gRanks = members.map((m) => m.feedRank).filter((r): r is number => r !== null);
    let socialScore = 0;
    if (gRanks.length > 0) {
      const bestRank = Math.min(...gRanks);
      socialScore = bestRank < 10 ? 100 : Math.max(10, 100 - (bestRank - 9) * 3);
    }

    const topicFitScore = Math.max(...members.map((m) => classifyGoldItem(m).topicFit));
    const hotScore = Math.round(
      clamp(
        0.4 * coverageScore +
          0.25 * recencyScore +
          0.15 * authorityScore +
          0.1 * socialScore +
          0.1 * topicFitScore,
        0,
        100
      )
    );

    return {
      rep,
      meta,
      hoursAgo: Math.round(hoursAgo * 10) / 10,
      hotScore,
      coverageCount,
      relatedSources,
    };
  });

  scored.sort((a, b) => b.hotScore - a.hotScore || a.hoursAgo - b.hoursAgo);

  return scored.slice(0, 25).map((x, idx) => ({
    id: `live-gold-${idx + 1}`,
    category: x.meta.category,
    impact: x.meta.impact,
    title: x.rep.originalTitle,
    summary: x.rep.originalSummary,
    originalTitle: x.rep.originalTitle,
    originalSummary: x.rep.originalSummary,
    source: x.rep.source,
    url: x.rep.url,
    publishedAt: x.rep.publishedAt,
    hoursAgo: x.hoursAgo,
    hotScore: x.hotScore,
    coverageCount: x.coverageCount,
    relatedSources: x.relatedSources,
    translated: false,
    trust: x.rep.trust,
    topicFit: x.meta.topicFit,
  }));
}

/** Chuẩn hóa nhẹ một số thuật ngữ công nghệ/tài chính thường bị dịch máy sát nghĩa đen */
export function polishVietnameseTranslation(text: string): string {
  if (!text) return '';
  return text
    .replace(/\bđặc vụ AI\b/gi, 'AI Agent')
    .replace(/\bĐế chế FX\b/g, 'FXEmpire')
    .replace(/\bĐường FX\b/g, 'FXStreet')
    .replace(/\btrường hợp Song Tử\b/gi, 'phiên bản Gemini')
    .replace(/\bQuốc gia Thái Lan\b/g, 'Nation Thailand')
    .replace(/\bThời báo Kinh tế\b/g, 'The Economic Times');
}
