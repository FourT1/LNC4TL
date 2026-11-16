// ============================================================================
// GIÁ VÀNG — Vang Today API (https://www.vang.today/api/prices)
// Miễn phí, không cần API key. Nguồn cập nhật khoảng 5 phút/lần.
// Trong app Tauri gọi qua lệnh Rust `fetch_gold_prices` (không cần nới CSP);
// chế độ trình duyệt (dev) gọi fetch trực tiếp vì API đã bật CORS.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';

/** Danh sách mã vàng hỗ trợ (theo thứ tự hiển thị trên bảng giá) */
export const GOLD_TYPES: { code: string; label: string }[] = [
  { code: 'XAUUSD', label: 'Vàng Thế Giới (XAU/USD)' },
  { code: 'SJL1L10', label: 'Vàng Miếng SJC 9999' },
  { code: 'SJ9999', label: 'Vàng Nhẫn SJC 9999' },
  { code: 'DOHNL', label: 'DOJI Hà Nội' },
  { code: 'DOHCML', label: 'DOJI TP.HCM' },
  { code: 'DOJINHTV', label: 'DOJI Nữ Trang' },
  { code: 'BTSJC', label: 'Bảo Tín SJC' },
  { code: 'BT9999NTT', label: 'Bảo Tín Nhẫn 9999' },
  { code: 'PQHNVM', label: 'PNJ Hà Nội' },
  { code: 'PQHN24NTT', label: 'PNJ 24K' },
  { code: 'VNGSJC', label: 'VN Gold SJC' },
  { code: 'VIETTINMSJC', label: 'Viettin SJC' },
];

export function goldLabel(code: string, fallback = code): string {
  return GOLD_TYPES.find((t) => t.code === code)?.label ?? fallback;
}

export interface GoldQuote {
  code: string;
  name: string;
  /** Giá mua vào (VND/lượng; riêng XAUUSD là USD/oz) */
  buy: number;
  /** Giá bán ra (XAUUSD = 0 vì API chỉ trả một giá) */
  sell: number;
  changeBuy: number;
  changeSell: number;
  currency: 'VND' | 'USD';
}

export interface GoldSnapshot {
  /** Thời điểm nguồn cập nhật (ms) */
  updatedAt: number;
  /** Thời điểm app tải về (ms) */
  fetchedAt: number;
  quotes: Record<string, GoldQuote>;
}

/** Một điểm trên biểu đồ: time = 'YYYY-MM-DD' (theo ngày) hoặc giây UNIX (trong ngày) */
export interface GoldPoint {
  time: string | number;
  buy: number;
  sell: number;
}

const SNAPSHOT_KEY = 'lnc4tl:gold:snapshot';
const HISTORY_PREFIX = 'lnc4tl:gold:hist:';
const TICKS_PREFIX = 'lnc4tl:gold:ticks:';
/** Lịch sử theo ngày ít thay đổi → giữ cache 30 phút để khỏi gọi lại khi đổi tab */
const HISTORY_TTL_MS = 30 * 60 * 1000;
/** Giới hạn số điểm trong ngày mỗi mã (60s/lần × 24h ≈ 1440; 600 là đủ, nhẹ localStorage) */
const MAX_TICKS = 600;

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function callApi(query: string): Promise<unknown> {
  let text: string;
  if (isTauri()) {
    text = await invoke<string>('fetch_gold_prices', { query });
  } else {
    const res = await fetch(`https://www.vang.today/api/prices${query ? `?${query}` : ''}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = await res.text();
  }
  const json = JSON.parse(text) as { success?: boolean };
  if (!json || json.success === false) throw new Error('Nguồn giá vàng trả về lỗi');
  return json;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* localStorage đầy → bỏ qua, không ảnh hưởng hiển thị */
  }
}

/** Ngày địa phương dạng YYYY-MM-DD */
function localDateKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Snapshot đã lưu lần trước — hiển thị tức thì khi mở tab / khi mất mạng */
export function getCachedSnapshot(): GoldSnapshot | null {
  return readJson<GoldSnapshot>(SNAPSHOT_KEY);
}

/** Tải giá hiện tại của tất cả thương hiệu; đồng thời ghi điểm vào chuỗi trong ngày */
export async function fetchGoldSnapshot(): Promise<GoldSnapshot> {
  const json = (await callApi('')) as {
    timestamp?: number;
    prices?: Record<string, Record<string, unknown>>;
  };
  const quotes: Record<string, GoldQuote> = {};
  for (const [code, p] of Object.entries(json.prices ?? {})) {
    quotes[code] = {
      code,
      name: String(p.name ?? code),
      buy: num(p.buy),
      sell: num(p.sell),
      changeBuy: num(p.change_buy),
      changeSell: num(p.change_sell),
      currency: p.currency === 'USD' ? 'USD' : 'VND',
    };
  }
  const now = Date.now();
  const snapshot: GoldSnapshot = {
    updatedAt: json.timestamp ? json.timestamp * 1000 : now,
    fetchedAt: now,
    quotes,
  };
  writeJson(SNAPSHOT_KEY, snapshot);
  recordTicks(snapshot);
  return snapshot;
}

type TickStore = Record<string, { t: number; b: number; s: number }[]>;

/**
 * Ghi điểm giá trong ngày (chỉ khi giá đổi hoặc cách điểm trước ≥ 10 phút)
 * để vẽ biểu đồ "Hôm nay" mà không phải gọi thêm API.
 */
function recordTicks(snapshot: GoldSnapshot): void {
  const key = TICKS_PREFIX + localDateKey();
  const store = readJson<TickStore>(key) ?? {};
  const t = Math.floor(snapshot.fetchedAt / 1000);
  for (const q of Object.values(snapshot.quotes)) {
    const arr = store[q.code] ?? [];
    const last = arr[arr.length - 1];
    const changed = !last || last.b !== q.buy || last.s !== q.sell;
    if (changed || t - last.t >= 600) arr.push({ t, b: q.buy, s: q.sell });
    store[q.code] = arr.slice(-MAX_TICKS);
  }
  writeJson(key, store);
  // Dọn chuỗi của các ngày cũ để localStorage luôn gọn
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith(TICKS_PREFIX) && k !== key) localStorage.removeItem(k);
  }
}

/** Chuỗi giá trong ngày hôm nay (giây UNIX, giờ UTC) */
export function getTodayTicks(code: string): GoldPoint[] {
  const store = readJson<TickStore>(TICKS_PREFIX + localDateKey()) ?? {};
  return (store[code] ?? []).map((x) => ({ time: x.t, buy: x.b, sell: x.s }));
}

/** Lịch sử giá đóng cửa theo ngày (1–30 ngày), sắp xếp tăng dần theo ngày */
export async function fetchGoldHistory(code: string, days: number, force = false): Promise<GoldPoint[]> {
  const d = Math.min(30, Math.max(1, Math.round(days)));
  const cacheKey = `${HISTORY_PREFIX}${code}:${d}`;
  const cached = readJson<{ at: number; points: GoldPoint[] }>(cacheKey);
  if (!force && cached && Date.now() - cached.at < HISTORY_TTL_MS) return cached.points;

  const json = (await callApi(`type=${encodeURIComponent(code)}&days=${d}`)) as {
    history?: { date: string; prices?: Record<string, Record<string, unknown>> }[];
  };
  const points: GoldPoint[] = [];
  for (const h of json.history ?? []) {
    const p = h.prices?.[code];
    if (p && num(p.buy) > 0) points.push({ time: h.date, buy: num(p.buy), sell: num(p.sell) });
  }
  points.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  writeJson(cacheKey, { at: Date.now(), points });
  return points;
}

/** Lấy lịch sử đã cache (kể cả quá hạn) — dùng khi mất mạng */
export function getCachedHistory(code: string, days: number): GoldPoint[] | null {
  return readJson<{ at: number; points: GoldPoint[] }>(`${HISTORY_PREFIX}${code}:${days}`)?.points ?? null;
}

// ---------------------------------------------------------------------------
// Định dạng hiển thị
// ---------------------------------------------------------------------------

/** VND/lượng → "139,70 tr" ; USD/oz → "4.011,9 $" */
export function formatGoldPrice(value: number, currency: 'VND' | 'USD'): string {
  if (!value) return '—';
  if (currency === 'USD') {
    return `${value.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} $`;
  }
  return `${(value / 1_000_000).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tr`;
}

/** Chênh lệch có dấu: VND tính theo nghìn đồng, USD giữ 1 chữ số thập phân */
export function formatGoldChange(value: number, currency: 'VND' | 'USD'): string {
  if (!value) return '0';
  const sign = value > 0 ? '+' : '−';
  const abs = Math.abs(value);
  if (currency === 'USD') return `${sign}${abs.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}`;
  return `${sign}${(abs / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k`;
}
