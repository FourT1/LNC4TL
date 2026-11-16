// ============================================================================
// morning_news.ts — Dữ liệu Bản tin Chào Ngày Mới cho T (Công nghệ & AI)
// và L (Giá Vàng Nhẫn 9999 Việt Nam & Tin tức thế giới tác động giá vàng)
// Chu kỳ cập nhật tự động vào 07:00 sáng mỗi ngày.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';

export interface TechNewsItem {
  id: string;
  tag: string;
  /** Nội dung tóm tắt ngắn gọn */
  summary: string;
  /** Cụm chữ hiển thị có gắn link ẩn */
  linkText: string;
  /** Đường dẫn bài viết gốc (tiếng Việt) */
  url: string;
}

export interface GoldWorldNewsItem {
  id: string;
  /** Nội dung tóm tắt ngắn gọn tác động đến giá vàng */
  summary: string;
  /** Cụm chữ hiển thị có gắn link ẩn */
  linkText: string;
  /** Đường dẫn bài viết gốc (ưu tiên tiếng Việt) */
  url: string;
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

const GOLD_WORLD_NEWS: GoldWorldNewsItem[] = [
  {
    id: 'gold-1',
    summary:
      'Chỉ số USD quốc tế hạ nhiệt và kỳ vọng Fed điều chỉnh lộ trình lãi suất tiếp tục thúc đẩy dòng vốn trú ẩn tìm đến kim loại quý trên thị trường thế giới',
    linkText: 'Xem phân tích trên VnExpress',
    url: 'https://vnexpress.net/chu-de/gia-vang-1403',
  },
  {
    id: 'gold-2',
    summary:
      'Nhu cầu tích trữ vàng nhẫn 9999 tại châu Á và Việt Nam duy trì ở mức cao trước biến động địa chính trị toàn cầu, giữ nhịp giá trong nước neo sát đỉnh',
    linkText: 'Đọc bản tin Báo Lao Động',
    url: 'https://laodong.vn/tien-te-dau-tu/',
  },
  {
    id: 'gold-3',
    summary:
      'Các ngân hàng trung ương tiếp tục mua ròng vàng vật chất trong quý mới, tạo vùng đệm hỗ trợ vững chắc cho giá vàng thế giới quanh ngưỡng 4.050 USD/ounce',
    linkText: 'Theo dõi trên CafeF',
    url: 'https://cafef.vn/tai-chinh-quoc-te.chn',
  },
];

const TECH_AI_NEWS: TechNewsItem[] = [
  {
    id: 'tech-1',
    tag: 'AI & Tự động hóa',
    summary:
      'Giải pháp Trợ lý AI xử lý hồ sơ thông minh giành Quán quân AI Hackathon Việt Nam, mở ra làn sóng ứng dụng AI Agent chuyên sâu cho doanh nghiệp',
    linkText: 'xem chi tiết trên VnExpress Số Hóa',
    url: 'https://vnexpress.net/so-hoa/cong-nghe',
  },
  {
    id: 'tech-2',
    tag: 'Thiết bị & Phần cứng',
    summary:
      'Dòng iPhone màn hình gập thế hệ mới và các mẫu laptop AI chạy chip tiến trình 2nm tạo cơn sốt đặt trước trên các diễn đàn công nghệ Việt Nam',
    linkText: 'thảo luận sôi nổi tại Tinh Tế',
    url: 'https://tinhte.vn/',
  },
  {
    id: 'tech-3',
    tag: 'Bán dẫn & Chip nhớ',
    summary:
      'Nhu cầu cụm máy chủ huấn luyện AI bùng nổ khiến nguồn cung chip nhớ HBM và DRAM toàn cầu khan hiếm, định hình lại giá linh kiện phần cứng',
    linkText: 'cập nhật trên Dân Trí Công Nghệ',
    url: 'https://dantri.com.vn/cong-nghe.htm',
  },
  {
    id: 'tech-4',
    tag: 'An ninh mạng',
    summary:
      'Chuyên gia bảo mật phát đi cảnh báo khẩn về lỗ hổng thực thi mã từ xa trên máy chủ web, khuyến nghị quản trị viên cập nhật bản vá ngay lập tức',
    linkText: 'xem khuyến nghị tại Tuổi Trẻ Công Nghệ',
    url: 'https://tuoitre.vn/cong-nghe.htm',
  },
  {
    id: 'tech-5',
    tag: 'Chuyển đổi số',
    summary:
      'Ứng dụng VNeID mở rộng tích hợp liên kết an sinh và đăng nhập một chạm trên nhiều nền tảng số quốc gia, thu hút lượng lớn tương tác trên mạng xã hội',
    linkText: 'xem hướng dẫn trên GenK',
    url: 'https://genk.vn/',
  },
  {
    id: 'tech-6',
    tag: 'AI tạo sinh',
    summary:
      'Các mô hình AI tạo sinh thế hệ mới hỗ trợ tiếng Việt tốt hơn, được nhiều doanh nghiệp trong nước tích hợp vào chăm sóc khách hàng và soạn thảo văn bản',
    linkText: 'đọc thêm trên VnExpress Khoa học Công nghệ',
    url: 'https://vnexpress.net/khoa-hoc-cong-nghe',
  },
  {
    id: 'tech-7',
    tag: 'Lập trình',
    summary:
      'Cộng đồng lập trình viên Việt Nam chuyển dần sang quy trình làm việc cùng AI Agent, rút ngắn thời gian viết mã và kiểm thử phần mềm',
    linkText: 'xem thảo luận trên Viblo',
    url: 'https://viblo.asia/',
  },
  {
    id: 'tech-8',
    tag: 'Viễn thông',
    summary:
      'Các nhà mạng mở rộng vùng phủ sóng 5G tại nhiều tỉnh thành, kéo theo làn sóng nâng cấp điện thoại hỗ trợ băng tần mới',
    linkText: 'cập nhật trên VietnamNet ICT',
    url: 'https://vietnamnet.vn/thong-tin-truyen-thong',
  },
  {
    id: 'tech-9',
    tag: 'Xe điện & Pin',
    summary:
      'Công nghệ pin thể rắn và trạm sạc nhanh tiếp tục được đầu tư mạnh, hứa hẹn cải thiện quãng đường di chuyển của xe điện tại Việt Nam',
    linkText: 'xem chi tiết trên Dân Trí',
    url: 'https://dantri.com.vn/cong-nghe.htm',
  },
  {
    id: 'tech-10',
    tag: 'Lừa đảo trực tuyến',
    summary:
      'Thủ đoạn giả giọng nói và video deepfake bằng AI để lừa chuyển tiền gia tăng, người dùng được khuyến cáo xác minh qua cuộc gọi trực tiếp',
    linkText: 'xem cảnh báo trên VnExpress',
    url: 'https://vnexpress.net/khoa-hoc-cong-nghe',
  },
];

/** Thêm vài tin thị trường dự phòng để luân phiên khi không có mạng */
const GOLD_WORLD_NEWS_EXTRA: GoldWorldNewsItem[] = [
  {
    id: 'gold-4',
    summary:
      'Biến động lợi suất trái phiếu Mỹ và dữ liệu lạm phát mới tác động trực tiếp đến kỳ vọng nắm giữ vàng của nhà đầu tư quốc tế',
    linkText: 'Xem trên VnExpress Kinh doanh',
    url: 'https://vnexpress.net/kinh-doanh',
  },
  {
    id: 'gold-5',
    summary:
      'Chênh lệch giữa giá vàng trong nước và thế giới vẫn ở mức cao, người mua vàng nhẫn được khuyến nghị theo dõi kỹ trước khi giao dịch',
    linkText: 'Đọc trên Báo Lao Động',
    url: 'https://laodong.vn/tien-te-dau-tu/',
  },
  {
    id: 'gold-6',
    summary:
      'Tỷ giá USD/VND và chính sách điều hành của Ngân hàng Nhà nước là yếu tố then chốt chi phối mặt bằng giá vàng nhẫn 9999 trong nước',
    linkText: 'Theo dõi trên CafeF',
    url: 'https://cafef.vn/tai-chinh-ngan-hang.chn',
  },
];

/** Băm chuỗi khóa chu kỳ thành số nguyên (dùng để xoay vòng nội dung theo ngày) */
function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Lấy `count` phần tử liên tiếp (vòng tròn) bắt đầu từ vị trí `offset` */
function rotatePick<T>(pool: T[], offset: number, count: number): T[] {
  const n = Math.min(count, pool.length);
  return Array.from({ length: n }, (_, i) => pool[(offset + i) % pool.length]);
}

/**
 * Lấy dữ liệu bản tin buổi sáng (tự động xoay vòng theo mốc 07:00 sáng mỗi ngày).
 * Đây là dữ liệu dự phòng offline; tin trực tuyến lấy qua `fetchLiveNews()`.
 */
export function getMorningBriefing(now: Date = new Date()): MorningBriefingData {
  const cycleKey = getMorningCycleKey(now);
  const hash = hashKey(cycleKey);
  const idx = hash % GOLD_SNAPSHOTS.length;
  const baseGold = GOLD_SNAPSHOTS[idx];
  const goldPool = [...GOLD_WORLD_NEWS, ...GOLD_WORLD_NEWS_EXTRA];

  return {
    cycleKey,
    gold9999: {
      ...baseGold,
      cycleKey,
    },
    // Xoay vòng theo ngày: mỗi ngày bắt đầu ở vị trí khác nhau trong kho tin
    goldNews: rotatePick(goldPool, hash % goldPool.length, 3),
    techNews: rotatePick(TECH_AI_NEWS, hash % TECH_AI_NEWS.length, 5),
  };
}

// ============================================================================
// TIN TỨC TRỰC TUYẾN (RSS VnExpress) — tải qua lệnh Rust để tránh CORS
// ============================================================================

const TECH_FEED_URL = 'https://vnexpress.net/rss/khoa-hoc-cong-nghe.rss';
const BUSINESS_FEED_URL = 'https://vnexpress.net/rss/kinh-doanh.rss';
const NEWS_CACHE_PREFIX = 'lnc4tl:morning_news_cache:';

/** Từ khóa lọc tin tác động giá vàng trong chuyên mục Kinh doanh */
const GOLD_KEYWORDS = /vàng|kim loại quý|usd|đôla|đô la|fed|lãi suất|tỷ giá|lạm phát|ngân hàng trung ương|trái phiếu|chứng khoán/i;

export interface LiveNewsData {
  cycleKey: string;
  techNews: TechNewsItem[];
  goldNews: GoldWorldNewsItem[];
  /** Thời điểm tải thành công (ISO) */
  fetchedAt: string;
}

interface RssItem {
  title: string;
  link: string;
  description: string;
}

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function fetchFeedText(url: string): Promise<string> {
  if (isTauri()) {
    return invoke<string>('fetch_news_feed', { url });
  }
  // Chế độ trình duyệt (dev): thử fetch trực tiếp, có thể bị chặn CORS
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** Bóc tách RSS bằng DOMParser; mô tả bỏ thẻ HTML (ảnh) chỉ giữ chữ */
function parseRss(xml: string): RssItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  return Array.from(doc.querySelectorAll('item'))
    .map((it) => {
      const rawDesc = it.querySelector('description')?.textContent ?? '';
      const descDoc = new DOMParser().parseFromString(rawDesc, 'text/html');
      return {
        title: (it.querySelector('title')?.textContent ?? '').trim(),
        link: (it.querySelector('link')?.textContent ?? '').trim(),
        description: (descDoc.body.textContent ?? '').trim(),
      };
    })
    .filter((x) => x.title && x.link.startsWith('https://'));
}

/** Gán nhãn chủ đề đơn giản cho tin công nghệ dựa theo từ khóa tiêu đề */
function guessTechTag(text: string): string {
  const t = text.toLowerCase();
  if (/\bai\b|trí tuệ nhân tạo|chatgpt|gemini|mô hình/.test(t)) return 'AI & Tự động hóa';
  if (/iphone|samsung|điện thoại|laptop|máy tính|chip|thiết bị/.test(t)) return 'Thiết bị & Phần cứng';
  if (/lừa đảo|hacker|bảo mật|tấn công|mã độc/.test(t)) return 'An ninh mạng';
  if (/xe điện|pin|vinfast|tesla/.test(t)) return 'Xe điện & Pin';
  if (/vũ trụ|tên lửa|nasa|khoa học|nghiên cứu/.test(t)) return 'Khoa học';
  return 'Công nghệ';
}

/** Rút gọn mô tả để hiển thị gọn trong pop-up */
function shorten(text: string, max = 220): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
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
 * Tải tin trực tuyến: 5 tin công nghệ cho T, 3 tin tác động giá vàng cho L.
 * - `force = false`: dùng cache nếu đã tải trong chu kỳ hôm nay.
 * - Ném lỗi nếu không tải được (UI sẽ giữ dữ liệu dự phòng).
 */
export async function fetchLiveNews(force = false, now: Date = new Date()): Promise<LiveNewsData> {
  const cycleKey = getMorningCycleKey(now);
  if (!force) {
    const cached = readCache(cycleKey);
    if (cached) return cached;
  }

  const [techXml, bizXml] = await Promise.all([
    fetchFeedText(TECH_FEED_URL),
    fetchFeedText(BUSINESS_FEED_URL),
  ]);

  const techNews: TechNewsItem[] = parseRss(techXml)
    .slice(0, 5)
    .map((it, i) => ({
      id: `live-tech-${i}`,
      tag: guessTechTag(`${it.title} ${it.description}`),
      summary: shorten(`${it.title}. ${it.description}`),
      linkText: 'đọc trên VnExpress',
      url: it.link,
    }));

  const bizItems = parseRss(bizXml);
  // Ưu tiên tin có từ khóa vàng/tiền tệ; thiếu thì bổ sung tin kinh doanh mới nhất
  const goldRelated = bizItems.filter((it) => GOLD_KEYWORDS.test(`${it.title} ${it.description}`));
  const goldPicked = [...goldRelated, ...bizItems.filter((it) => !goldRelated.includes(it))].slice(0, 3);
  const goldNews: GoldWorldNewsItem[] = goldPicked.map((it, i) => ({
    id: `live-gold-${i}`,
    summary: shorten(`${it.title}. ${it.description}`),
    linkText: 'Đọc trên VnExpress Kinh doanh',
    url: it.link,
  }));

  if (techNews.length === 0 && goldNews.length === 0) {
    throw new Error('Nguồn tin trống');
  }

  const data: LiveNewsData = { cycleKey, techNews, goldNews, fetchedAt: new Date().toISOString() };
  writeCache(data);
  return data;
}
