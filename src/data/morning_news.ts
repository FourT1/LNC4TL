// ============================================================================
// morning_news.ts — Dữ liệu Bản tin Chào Ngày Mới cho T (Công nghệ & AI)
// và L (Giá Vàng Nhẫn 9999 Việt Nam, Tin thế giới & Dự báo giá vàng).
// Tổng hợp RSS/Atom quốc tế uy tín, gom cụm xếp hạng theo độ Hot toàn cầu,
// tự động dịch sang tiếng Việt qua Rust backend và lưu cache chu kỳ 07:00.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import {
  EXPERT_GOLD_FEED_SOURCES,
  extractExpertOutlooks,
  type GoldExpertOutlook,
} from '../core/gold_expert_engine';
import { getCachedSnapshot } from './gold_price';
import {
  GOLD_FEED_SOURCES,
  HN_FRONT_PAGE_URL,
  TECH_FEED_SOURCES,
  parseFeedXml,
  parseHnAlgoliaJson,
  polishVietnameseTranslation,
  rankGoldArticles,
  rankTechArticles,
  type GoldImpact,
  type GoldNewsCategory,
  type RawFeedItem,
  type RelatedSource,
  type TechCategory,
} from '../core/news_engine';

export interface TechNewsItem {
  id: string;
  category: TechCategory;
  tag: string;
  /** Tiêu đề tiếng Việt (hoặc bản gốc nếu đang chờ dịch/offline) */
  title: string;
  /** Nội dung tóm tắt ngắn gọn */
  summary: string;
  /** Tiêu đề tiếng Anh gốc */
  originalTitle: string;
  /** Tóm tắt tiếng Anh gốc */
  originalSummary: string;
  /** Tên trang tin đại diện */
  source: string;
  /** Cụm chữ hiển thị có gắn link ẩn (giữ tương thích ngược) */
  linkText: string;
  /** Đường dẫn bài viết gốc */
  url: string;
  publishedAt: string | null;
  hoursAgo: number;
  hotScore: number;
  coverageCount: number;
  relatedSources: RelatedSource[];
  translated: boolean;
}

export interface GoldWorldNewsItem {
  id: string;
  category: GoldNewsCategory;
  impact: GoldImpact;
  /** Tiêu đề tiếng Việt */
  title: string;
  /** Nội dung tóm tắt ngắn gọn tác động đến giá vàng */
  summary: string;
  /** Tiêu đề tiếng Anh gốc (dùng cho engine dự báo định lượng) */
  originalTitle: string;
  /** Tóm tắt tiếng Anh gốc (dùng cho engine dự báo định lượng) */
  originalSummary: string;
  /** Tên trang tin đại diện */
  source: string;
  /** Cụm chữ hiển thị có gắn link ẩn (giữ tương thích ngược) */
  linkText: string;
  /** Đường dẫn bài viết gốc */
  url: string;
  publishedAt: string | null;
  hoursAgo: number;
  hotScore: number;
  coverageCount: number;
  relatedSources: RelatedSource[];
  translated: boolean;
  trust?: number;
}

export interface VietnamGold9999Info {
  /** Tên loại vàng: chỉ hiển thị Vàng Nhẫn 9999 Việt Nam */
  label: string;
  /** Thương hiệu tham chiếu (DOJI / PNJ / Bảo Tín / Phú Quý) */
  brandNote: string;
  /** Giá mua vào (VNĐ/lượng) */
  buyPrice: string;
  /** Giá bán ra (VNĐ/lượng) */
  sellPrice: string;
  /** Số tiền chênh lệch so với hôm qua (định dạng ví dụ: "350.000 đ/lượng") */
  changeAmount: string;
  /** true = tăng (+ màu xanh lá), false = giảm (- màu đỏ) */
  isIncrease: boolean;
  /** Mốc giờ cập nhật chuẩn */
  updatedAtLabel: string;
  /** Khóa chu kỳ cập nhật 07:00 sáng */
  cycleKey: string;
}

export interface MorningBriefingData {
  cycleKey: string;
  gold9999: VietnamGold9999Info;
  goldNews: GoldWorldNewsItem[];
  techNews: TechNewsItem[];
  goldExpertOutlooks: GoldExpertOutlook[];
}

export interface LiveNewsData {
  cycleKey: string;
  techNews: TechNewsItem[];
  goldNews: GoldWorldNewsItem[];
  goldExpertOutlooks: GoldExpertOutlook[];
  sourcesUsed: {
    tech: string[];
    gold: string[];
  };
  /** Thời điểm tải thành công (ISO) */
  fetchedAt: string;
}

/**
 * Tính khóa chu kỳ bản tin theo mốc 07:00 sáng:
 * Trước 07:00 sáng vẫn dùng bản tin của ngày hôm trước; từ 07:00 sáng trở đi nạp bản tin ngày mới.
 */
export function getMorningCycleKey(now: Date = new Date()): string {
  const effective = new Date(now);
  if (effective.getHours() < 7) {
    effective.setDate(effective.getDate() - 1);
  }
  const y = effective.getFullYear();
  const m = String(effective.getMonth() + 1).padStart(2, '0');
  const d = String(effective.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}-07h`;
}

const GOLD_SNAPSHOTS: Array<Omit<VietnamGold9999Info, 'cycleKey'>> = [
  {
    label: 'Vàng Nhẫn Tròn Trơn 9999 (24K)',
    brandNote: 'Mặt bằng DOJI • PNJ • Phú Quý tại Việt Nam',
    buyPrice: '138.400.000 đ/lượng',
    sellPrice: '141.800.000 đ/lượng',
    changeAmount: '350.000 đ/lượng',
    isIncrease: true,
    updatedAtLabel: '07:00 sáng hôm nay',
  },
  {
    label: 'Vàng Nhẫn Tròn Trơn 9999 (24K)',
    brandNote: 'Mặt bằng DOJI • PNJ • Phú Quý tại Việt Nam',
    buyPrice: '138.000.000 đ/lượng',
    sellPrice: '141.400.000 đ/lượng',
    changeAmount: '400.000 đ/lượng',
    isIncrease: false,
    updatedAtLabel: '07:00 sáng hôm nay',
  },
  {
    label: 'Vàng Nhẫn Tròn Trơn 9999 (24K)',
    brandNote: 'Mặt bằng DOJI • PNJ • Phú Quý tại Việt Nam',
    buyPrice: '138.700.000 đ/lượng',
    sellPrice: '142.000.000 đ/lượng',
    changeAmount: '300.000 đ/lượng',
    isIncrease: true,
    updatedAtLabel: '07:00 sáng hôm nay',
  },
];

const mkFallbackGold = (
  id: string,
  category: GoldNewsCategory,
  impact: GoldImpact,
  title: string,
  summary: string,
  source: string,
  url: string,
  hotScore: number,
  originalTitle: string
): GoldWorldNewsItem => ({
  id,
  category,
  impact,
  title,
  summary,
  originalTitle,
  originalSummary: originalTitle,
  source,
  linkText: `Đọc trên ${source}`,
  url,
  publishedAt: null,
  hoursAgo: 3,
  hotScore,
  coverageCount: 1,
  relatedSources: [],
  translated: true,
  trust: 1.0,
});

const GOLD_WORLD_NEWS_POOL: GoldWorldNewsItem[] = [
  mkFallbackGold(
    'gold-1',
    'Fed & Lãi suất',
    'bullish',
    'Kỳ vọng Fed hạ lãi suất và USD hạ nhiệt thúc đẩy nhu cầu kim loại quý',
    'Chỉ số USD quốc tế hạ nhiệt cùng kỳ vọng điều chỉnh lộ trình lãi suất của Fed giúp lực cầu trú ẩn duy trì tích cực.',
    'Kitco News',
    'https://www.kitco.com/',
    82,
    'Fed rate cut expectations and softer dollar support gold prices'
  ),
  mkFallbackGold(
    'gold-2',
    'NHTW & ETF',
    'bullish',
    'Ngân hàng trung ương tiếp tục mua ròng vàng vật chất củng cố vùng hỗ trợ',
    'Lượng mua ròng ổn định từ các ngân hàng trung ương và nhu cầu tích trữ tại châu Á tạo bệ đỡ vững chắc cho giá vàng.',
    'World Gold Council',
    'https://www.gold.org/',
    78,
    'Central bank gold buying and Asian physical demand support bullion'
  ),
  mkFallbackGold(
    'gold-3',
    'Địa chính trị',
    'bullish',
    'Rủi ro địa chính trị và chính sách thuế quan duy trì dòng vốn trú ẩn an toàn',
    'Bất ổn thương mại và căng thẳng địa chính trị toàn cầu khiến nhiều quỹ duy trì tỷ trọng vàng phòng thủ.',
    'Reuters',
    'https://www.reuters.com/markets/commodities/',
    76,
    'Geopolitical risks and tariff uncertainty boost safe-haven gold demand'
  ),
  mkFallbackGold(
    'gold-4',
    'USD & Lạm phát',
    'neutral',
    'Nhà đầu tư chờ dữ liệu lạm phát PCE của Mỹ để định hướng xu hướng vàng',
    'Thị trường kim loại quý giao dịch thận trọng trước thời điểm công bố chỉ số lạm phát PCE và biên bản FOMC.',
    'FXStreet',
    'https://www.fxstreet.com/markets/commodities/metals/gold',
    73,
    'Gold holds steady ahead of US PCE inflation data and Fed signals'
  ),
  mkFallbackGold(
    'gold-5',
    'Fed & Lãi suất',
    'bearish',
    'Lợi suất trái phiếu Mỹ nhích tăng gây áp lực chốt lời ngắn hạn lên vàng',
    'Đà phục hồi của lợi suất kỳ hạn 10 năm làm tăng chi phí cơ hội nắm giữ tài sản không sinh lãi như vàng.',
    'Investing.com',
    'https://www.investing.com/commodities/gold',
    70,
    'Rising US Treasury yields pressure gold prices in short-term pullback'
  ),
  mkFallbackGold(
    'gold-6',
    'Phân tích Vàng',
    'neutral',
    'Giá vàng nhẫn 9999 trong nước neo bám sát biến động XAU/USD và tỷ giá',
    'Biên độ mua bán vàng nhẫn 9999 tại DOJI, PNJ, SJC biến động đồng pha với xu hướng vàng thế giới.',
    'VnExpress Kinh doanh',
    'https://vnexpress.net/chu-de/gia-vang-1403',
    68,
    'Domestic 9999 gold ring tracks global XAU/USD movement'
  ),
  mkFallbackGold(
    'gold-7',
    'NHTW & ETF',
    'bullish',
    'Dòng tiền các quỹ ETF vàng quốc tế ghi nhận tuần hút ròng trở lại',
    'Các quỹ ETF lớn tăng nắm giữ vàng vật chất khi nhà đầu tư phòng ngừa biến động thị trường cổ phiếu.',
    'Mining.com',
    'https://www.mining.com/',
    65,
    'Gold ETF inflows rebound as institutional investors hedge equity volatility'
  ),
  mkFallbackGold(
    'gold-8',
    'USD & Lạm phát',
    'bearish',
    'Đồng USD mạnh lên trong rổ tiền tệ khiến vàng chịu áp lực điều chỉnh kỹ thuật',
    'Chỉ số DXY tăng điểm khiến giá vàng trở nên đắt đỏ hơn đối với nhà đầu tư nắm giữ các đồng tiền khác.',
    'CNBC',
    'https://www.cnbc.com/commodities/',
    63,
    'Stronger US dollar weighs on gold and silver futures'
  ),
  mkFallbackGold(
    'gold-9',
    'Phân tích Vàng',
    'neutral',
    'Hội đồng Vàng Thế giới thử nghiệm mô hình thanh toán vàng kỹ thuật số mới',
    'Nhiều ngân hàng lớn thử nghiệm chuẩn thanh toán mới nhằm mở rộng vai trò tài sản thế chấp của vàng vật chất.',
    'Mining.com',
    'https://www.mining.com/',
    60,
    'World Gold Council tests digital settlement model for institutional bullion'
  ),
  mkFallbackGold(
    'gold-10',
    'Kinh tế vĩ mô',
    'neutral',
    'Tỷ giá USD/VND và điều hành thị trường vàng là tâm điểm theo dõi trong tuần',
    'Nhà đầu tư trong nước được khuyến nghị theo dõi chênh lệch giá trong nước và thế giới trước khi giao dịch.',
    'CafeF',
    'https://cafef.vn/tai-chinh-quoc-te.chn',
    58,
    'Currency policy and domestic spread remain key factors for gold buyers'
  ),
];

const mkFallbackTech = (
  id: string,
  category: TechCategory,
  tag: string,
  title: string,
  summary: string,
  source: string,
  url: string,
  hotScore: number
): TechNewsItem => ({
  id,
  category,
  tag,
  title,
  summary,
  originalTitle: title,
  originalSummary: summary,
  source,
  linkText: `xem trên ${source}`,
  url,
  publishedAt: null,
  hoursAgo: 4,
  hotScore,
  coverageCount: 1,
  relatedSources: [],
  translated: true,
});

const TECH_AI_NEWS: TechNewsItem[] = [
  mkFallbackTech(
    'tech-1',
    'mobile',
    'Điện thoại',
    'Lộ diện thông số flagship Android dùng chip 2nm và bộ nhớ LPDDR6',
    'Các mẫu smartphone cao cấp thế hệ mới tập trung nâng cấp hiệu năng AI trực tiếp trên thiết bị và tối ưu thời lượng pin.',
    'GSMArena',
    'https://www.gsmarena.com/',
    74
  ),
  mkFallbackTech(
    'tech-2',
    'ai',
    'AI',
    'Thế hệ AI Agent mới hỗ trợ tự động hóa quy trình lập trình và kiểm thử',
    'Các mô hình AI chuyên sâu đang chuyển từ hỏi đáp đơn thuần sang thực thi tác vụ đa bước và rà soát mã nguồn.',
    'TechCrunch AI',
    'https://techcrunch.com/category/artificial-intelligence/',
    72
  ),
  mkFallbackTech(
    'tech-3',
    'hardware',
    'Phần cứng PC',
    'Thị trường bộ nhớ DDR5 và HBM biến động theo nhu cầu máy chủ AI',
    'Nhu cầu hạ tầng huấn luyện AI đẩy công suất sản xuất bộ nhớ băng thông cao tăng mạnh, ảnh hưởng giá linh kiện PC.',
    "Tom's Hardware",
    'https://www.tomshardware.com/',
    70
  ),
  mkFallbackTech(
    'tech-4',
    'mobile',
    'Điện thoại',
    'Apple và Google mở rộng tính năng AI xử lý cục bộ trên iOS và Android',
    'Người dùng được kiểm soát chặt hơn quyền riêng tư dữ liệu trò chuyện khi vận hành trợ lý thông minh trên điện thoại.',
    '9to5Mac',
    'https://9to5mac.com/',
    68
  ),
  mkFallbackTech(
    'tech-5',
    'hardware',
    'Phần cứng PC',
    'Đánh giá hiệu năng laptop gaming và workstation trang bị GPU thế hệ mới',
    'Kiến trúc đồ họa mới kết hợp NPU chuyên dụng giúp tăng tốc xử lý đồ họa 3D và tác vụ dựng phim ngoại tuyến.',
    "Tom's Hardware",
    'https://www.tomshardware.com/',
    66
  ),
  mkFallbackTech(
    'tech-6',
    'ai',
    'AI',
    'Các phòng lab lớn siết chặt quy trình kiểm định an toàn trước khi phát hành model',
    'Chuyên gia bảo mật nhấn mạnh yêu cầu đánh giá rủi ro tự hành đối với những mô hình AI kích thước lớn sắp ra mắt.',
    'The Verge',
    'https://www.theverge.com/',
    64
  ),
  mkFallbackTech(
    'tech-7',
    'mobile',
    'Điện thoại',
    'Xu hướng thiết bị đeo tích hợp AI ghi âm và tóm tắt cuộc gọi thông minh',
    'Nhiều hãng công nghệ đưa trợ lý tóm tắt cuộc họp thời gian thực lên tai nghe và đồng hồ thông minh.',
    '9to5Google',
    'https://9to5google.com/',
    62
  ),
  mkFallbackTech(
    'tech-8',
    'hardware',
    'Phần cứng PC',
    'Cập nhật lộ trình CPU tiến trình tiên tiến và chuẩn lưu trữ PCIe tốc độ cao',
    'Các bộ xử lý mới tối ưu hiệu suất đơn nhân và điện năng tiêu thụ cho cả máy trạm lẫn laptop mỏng nhẹ.',
    'Ars Technica',
    'https://arstechnica.com/',
    60
  ),
  mkFallbackTech(
    'tech-9',
    'ai',
    'AI',
    'Kiến trúc AI mã hóa đầu cuối bảo vệ dữ liệu riêng tư của doanh nghiệp',
    'Giải pháp tính toán bảo mật giúp ngăn truy cập trái phép vào dữ liệu đầu vào trong quá trình suy luận mô hình.',
    'TechCrunch AI',
    'https://techcrunch.com/category/artificial-intelligence/',
    58
  ),
  mkFallbackTech(
    'tech-10',
    'tech',
    'Công nghệ',
    'Cảnh báo lỗ hổng bảo mật khai thác tự động và biện pháp phòng vệ cho máy chủ',
    'Cơ quan an ninh mạng khuyến nghị cập nhật bản vá sớm trước làn sóng tấn công dò quét tự động hóa bằng AI.',
    'VnExpress Số Hóa',
    'https://vnexpress.net/so-hoa/cong-nghe',
    56
  ),
];

function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function rotatePick<T>(pool: T[], offset: number, count: number): T[] {
  const n = Math.min(count, pool.length);
  return Array.from({ length: n }, (_, i) => pool[(offset + i) % pool.length]);
}

const FALLBACK_EXPERT_OUTLOOKS: GoldExpertOutlook[] = [
  {
    id: 'expert-fallback-1',
    expertName: 'World Gold Council',
    stance: 'bullish',
    priceTarget: null,
    title: 'Nhu cầu mua ròng của các ngân hàng trung ương duy trì nền tảng dài hạn cho vàng',
    summary:
      'Hội đồng Vàng Thế giới đánh giá dòng vốn phòng thủ và tích trữ vật chất tiếp tục đóng vai trò lực đỡ chính trước biến động vĩ mô.',
    originalTitle: 'Central bank demand continues to underpin gold market',
    originalSummary: 'Central bank demand continues to underpin gold market',
    source: 'World Gold Council',
    url: 'https://www.gold.org/',
    publishedAt: null,
    hoursAgo: 12,
    translated: true,
  },
  {
    id: 'expert-fallback-2',
    expertName: 'Chuyên gia Kitco News',
    stance: 'neutral',
    priceTarget: null,
    title: 'Thị trường kim loại quý theo dõi sát lộ trình lãi suất Fed và dữ liệu lạm phát PCE',
    summary:
      'Biến động lợi suất trái phiếu Mỹ và sức mạnh đồng USD ngắn hạn đang chi phối vùng dao động kỹ thuật của XAU/USD.',
    originalTitle: 'Gold traders eye Fed policy path and US inflation data',
    originalSummary: 'Gold traders eye Fed policy path and US inflation data',
    source: 'Kitco News',
    url: 'https://www.kitco.com/',
    publishedAt: null,
    hoursAgo: 16,
    translated: true,
  },
  {
    id: 'expert-fallback-3',
    expertName: 'Chuyên gia FXStreet',
    stance: 'neutral',
    priceTarget: null,
    title: 'Vàng giằng co quanh vùng hỗ trợ kỹ thuật khi dòng tiền chờ chất xúc tác mới',
    summary:
      'Các nhịp điều chỉnh ngắn hạn thu hút lực cầu bắt đáy nhưng đà phục hồi vẫn phụ thuộc vào tín hiệu chính sách tiền tệ.',
    originalTitle: 'Gold consolidates near key technical support ahead of macro catalysts',
    originalSummary: 'Gold consolidates near key technical support ahead of macro catalysts',
    source: 'FXStreet',
    url: 'https://www.fxstreet.com/markets/commodities/metals/gold',
    publishedAt: null,
    hoursAgo: 20,
    translated: true,
  },
];

/**
 * Lấy dữ liệu bản tin buổi sáng dự phòng (giữ tương thích ngược với TransactionModal & Tab5_Expense).
 */
export function getMorningBriefing(now: Date = new Date()): MorningBriefingData {
  const cycleKey = getMorningCycleKey(now);
  const hash = hashKey(cycleKey);
  const idx = hash % GOLD_SNAPSHOTS.length;
  const baseGold = GOLD_SNAPSHOTS[idx];

  return {
    cycleKey,
    gold9999: {
      ...baseGold,
      cycleKey,
    },
    goldNews: rotatePick(GOLD_WORLD_NEWS_POOL, hash % GOLD_WORLD_NEWS_POOL.length, 10),
    techNews: rotatePick(TECH_AI_NEWS, hash % TECH_AI_NEWS.length, 10),
    goldExpertOutlooks: FALLBACK_EXPERT_OUTLOOKS,
  };
}

// ============================================================================
// TIN TỨC QUỐC TẾ TRỰC TUYẾN & DỊCH THUẬT TIẾNG VIỆT
// ============================================================================

const NEWS_CACHE_PREFIX = 'lnc4tl:morning_news_v3:';

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function fetchFeedText(url: string): Promise<string> {
  if (isTauri()) {
    return invoke<string>('fetch_news_feed', { url });
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function translateBatchEnToVi(texts: string[]): Promise<string[]> {
  if (texts.length === 0) return [];
  if (isTauri()) {
    try {
      const translated = await invoke<string[]>('translate_en_to_vi', { texts });
      if (Array.isArray(translated) && translated.length === texts.length) {
        return translated.map((t) => polishVietnameseTranslation(t));
      }
    } catch (err) {
      console.warn('Dịch tiếng Việt qua Rust gặp lỗi, giữ bản gốc:', err);
    }
  }
  return texts;
}

/** Dịch các bài viết chưa dịch trong danh sách (theo chỉ số start..end) */
async function translateArticleSlice<
  T extends { title: string; summary: string; originalTitle: string; originalSummary: string; translated: boolean },
>(items: T[], start: number, end: number): Promise<T[]> {
  const copy = [...items];
  const indices: number[] = [];
  const payload: string[] = [];

  for (let i = start; i < Math.min(end, copy.length); i++) {
    if (!copy[i].translated) {
      indices.push(i);
      payload.push(copy[i].originalTitle);
      payload.push(copy[i].originalSummary || copy[i].originalTitle);
    }
  }

  if (payload.length === 0) return copy;

  const translated = await translateBatchEnToVi(payload);
  for (let k = 0; k < indices.length; k++) {
    const idx = indices[k];
    const trTitle = translated[k * 2] ?? copy[idx].originalTitle;
    const trSummary = translated[k * 2 + 1] ?? copy[idx].originalSummary;
    const didTranslate = trTitle !== copy[idx].originalTitle || trSummary !== copy[idx].originalSummary;
    copy[idx] = {
      ...copy[idx],
      title: trTitle,
      summary: trSummary,
      translated: didTranslate,
    };
  }
  return copy;
}

function readCache(cycleKey: string): LiveNewsData | null {
  try {
    const raw = localStorage.getItem(NEWS_CACHE_PREFIX + cycleKey);
    return raw ? (JSON.parse(raw) as LiveNewsData) : null;
  } catch {
    return null;
  }
}

/** Ghi cache chu kỳ hiện tại và xoá cache các ngày cũ */
function writeCache(data: LiveNewsData): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(NEWS_CACHE_PREFIX) && k !== NEWS_CACHE_PREFIX + data.cycleKey) {
        localStorage.removeItem(k);
      }
    }
    localStorage.setItem(NEWS_CACHE_PREFIX + data.cycleKey, JSON.stringify(data));
  } catch {
    /* bỏ qua lỗi bộ nhớ */
  }
}

/** Đọc nhanh tin đã lưu của chu kỳ 07:00 hiện tại (nếu có) */
export function getCachedLiveNews(now: Date = new Date()): LiveNewsData | null {
  return readCache(getMorningCycleKey(now));
}

/**
 * Tải tin quốc tế uy tín song song, gom cụm xếp hạng theo độ Hot toàn cầu,
 * trích xuất 3–5 nhận định chuyên gia vàng mới nhất và dịch ngay Top 10 T / Top 5 L / Top 5 Chuyên gia.
 */
export async function fetchLiveNews(force = false, now: Date = new Date()): Promise<LiveNewsData> {
  const cycleKey = getMorningCycleKey(now);
  if (!force) {
    const cached = readCache(cycleKey);
    if (cached && cached.techNews.length > 0 && cached.goldNews.length > 0) {
      return cached;
    }
  }

  const [techResults, hnResult, goldResults, expertResults] = await Promise.all([
    Promise.allSettled(TECH_FEED_SOURCES.map((src) => fetchFeedText(src.url).then((xml) => ({ src, xml })))),
    fetchFeedText(HN_FRONT_PAGE_URL).catch(() => ''),
    Promise.allSettled(GOLD_FEED_SOURCES.map((src) => fetchFeedText(src.url).then((xml) => ({ src, xml })))),
    Promise.allSettled(EXPERT_GOLD_FEED_SOURCES.map((src) => fetchFeedText(src.url).then((xml) => ({ src, xml })))),
  ]);

  const techRaw: RawFeedItem[] = [];
  const techSourcesOk: string[] = [];
  for (const r of techResults) {
    if (r.status === 'fulfilled') {
      const parsed = parseFeedXml(r.value.xml, r.value.src);
      if (parsed.length > 0) {
        techRaw.push(...parsed);
        techSourcesOk.push(r.value.src.name);
      }
    }
  }

  const goldRaw: RawFeedItem[] = [];
  const goldSourcesOk: string[] = [];
  for (const r of goldResults) {
    if (r.status === 'fulfilled') {
      const parsed = parseFeedXml(r.value.xml, r.value.src);
      if (parsed.length > 0) {
        goldRaw.push(...parsed);
        goldSourcesOk.push(r.value.src.name);
      }
    }
  }

  const expertRaw: RawFeedItem[] = [...goldRaw];
  for (const r of expertResults) {
    if (r.status === 'fulfilled') {
      const parsed = parseFeedXml(r.value.xml, r.value.src);
      if (parsed.length > 0) {
        expertRaw.push(...parsed);
      }
    }
  }

  if (techRaw.length === 0 && goldRaw.length === 0) {
    throw new Error('Không tải được nguồn tin quốc tế');
  }

  const nowMs = now.getTime();
  const hnHits = hnResult ? parseHnAlgoliaJson(hnResult) : [];

  const rankedTechBase: TechNewsItem[] = rankTechArticles(techRaw, hnHits, nowMs).map((it) => ({
    ...it,
    linkText: `Đọc trên ${it.source}`,
  }));

  const rankedGoldBase: GoldWorldNewsItem[] = rankGoldArticles(goldRaw, nowMs).map((it) => ({
    ...it,
    linkText: `Đọc trên ${it.source}`,
  }));

  const spotXau = getCachedSnapshot()?.quotes?.XAUUSD?.buy ?? 0;
  const expertBase = extractExpertOutlooks(expertRaw, spotXau, nowMs);

  // Dịch ngay Top 10 công nghệ, Top 5 vàng và Top 3-5 nhận định chuyên gia
  const [techTranslatedTop10, goldTranslatedTop5, expertTranslated] = await Promise.all([
    translateArticleSlice(rankedTechBase, 0, 10),
    translateArticleSlice(rankedGoldBase, 0, 5),
    translateArticleSlice(expertBase, 0, expertBase.length),
  ]);

  const data: LiveNewsData = {
    cycleKey,
    techNews: techTranslatedTop10,
    goldNews: goldTranslatedTop5,
    goldExpertOutlooks: expertTranslated.length > 0 ? expertTranslated : FALLBACK_EXPERT_OUTLOOKS,
    sourcesUsed: {
      tech: techSourcesOk,
      gold: goldSourcesOk,
    },
    fetchedAt: new Date().toISOString(),
  };
  writeCache(data);
  return data;
}

/**
 * Dịch lười các tin tiếp theo khi người dùng bấm "Xem thêm" ở cột Công nghệ (từ tin 11)
 * hoặc cột Vàng (từ tin 6), sau đó cập nhật lại cache.
 */
export async function translateMoreNewsItems(kind: 'tech' | 'gold', current: LiveNewsData): Promise<LiveNewsData> {
  let updated: LiveNewsData;
  if (kind === 'tech') {
    const hasUntranslated = current.techNews.slice(10).some((it) => !it.translated);
    if (!hasUntranslated) return current;
    const nextTech = await translateArticleSlice(current.techNews, 10, current.techNews.length);
    updated = { ...current, techNews: nextTech };
  } else {
    const hasUntranslated = current.goldNews.slice(5).some((it) => !it.translated);
    if (!hasUntranslated) return current;
    const nextGold = await translateArticleSlice(current.goldNews, 5, current.goldNews.length);
    updated = { ...current, goldNews: nextGold };
  }
  writeCache(updated);
  return updated;
}
