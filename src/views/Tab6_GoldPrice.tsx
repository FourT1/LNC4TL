import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, RefreshCw, Wifi, WifiOff, Minus, Coins, Globe2, Gem } from 'lucide-react';
import GoldChart from '../components/GoldChart';
import {
  GOLD_TYPES,
  goldLabel,
  fetchGoldSnapshot,
  fetchGoldHistory,
  getCachedSnapshot,
  getCachedHistory,
  getTodayTicks,
  formatGoldPrice,
  formatGoldChange,
  type GoldSnapshot,
  type GoldPoint,
  type GoldQuote,
} from '../data/gold_price';

/** Chu kỳ tự làm mới (ms). Nguồn cập nhật ~5 phút/lần nên 60s là đủ "realtime" mà vẫn nhẹ */
const POLL_MS = 60_000;

type Range = 'today' | 7 | 30;
const RANGES: { id: Range; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: 7, label: '7 ngày' },
  { id: 30, label: '30 ngày' },
];

/** 3 thẻ tóm tắt đầu trang */
const HIGHLIGHTS: { code: string; icon: React.FC<{ className?: string }> }[] = [
  { code: 'XAUUSD', icon: Globe2 },
  { code: 'SJL1L10', icon: Coins },
  { code: 'SJ9999', icon: Gem },
];

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtClock(ms: number): string {
  return new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Mũi tên + màu theo chiều biến động (VN: tăng xanh, giảm đỏ) */
const ChangeBadge: React.FC<{ value: number; currency: 'VND' | 'USD' }> = ({ value, currency }) => {
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  const cls = value > 0 ? 'text-emerald-400 bg-emerald-500/10' : value < 0 ? 'text-rose-400 bg-rose-500/10' : 'text-slate-400 bg-slate-700/30';
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${cls}`}>
      <Icon className="w-3 h-3" />
      {formatGoldChange(value, currency)}
    </span>
  );
};

/** Đồng hồ đếm ngược tách riêng → chỉ phần tử nhỏ này render lại mỗi giây, không đụng tới biểu đồ */
const Countdown: React.FC<{ nextAt: number }> = ({ nextAt }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = Math.max(0, Math.round((nextAt - now) / 1000));
  return <span className="tabular-nums">{s}s</span>;
};

const Tab6_GoldPrice: React.FC = () => {
  const [snapshot, setSnapshot] = useState<GoldSnapshot | null>(() => getCachedSnapshot());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextAt, setNextAt] = useState(Date.now() + POLL_MS);
  const [code, setCode] = useState('SJ9999');
  const [range, setRange] = useState<Range>(7);
  const [history, setHistory] = useState<GoldPoint[]>([]);
  const [histLoading, setHistLoading] = useState(false);
  const busyRef = useRef(false);

  // ---- Tải giá hiện tại (chặn gọi chồng nếu lần trước chưa xong) ----
  const refresh = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    try {
      setSnapshot(await fetchGoldSnapshot());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      busyRef.current = false;
      setLoading(false);
      setNextAt(Date.now() + POLL_MS);
    }
  }, []);

  // ---- Smart polling: chỉ chạy khi tab mở & cửa sổ hiển thị; ẩn app → dừng hẳn ----
  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    const onVisible = () => {
      // Quay lại app sau khi thu nhỏ: nếu dữ liệu đã cũ thì tải ngay
      const last = getCachedSnapshot()?.fetchedAt ?? 0;
      if (!document.hidden && Date.now() - last >= POLL_MS) void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  // ---- Lịch sử theo ngày (7/30 ngày), có cache 30 phút ----
  useEffect(() => {
    if (range === 'today') return;
    let alive = true;
    setHistory(getCachedHistory(code, range) ?? []);
    setHistLoading(true);
    fetchGoldHistory(code, range)
      .then((pts) => alive && setHistory(pts))
      .catch(() => {
        /* mất mạng → giữ dữ liệu cache đang hiển thị */
      })
      .finally(() => alive && setHistLoading(false));
    return () => {
      alive = false;
    };
  }, [code, range]);

  const quote: GoldQuote | undefined = snapshot?.quotes[code];
  const currency = quote?.currency ?? (code === 'XAUUSD' ? 'USD' : 'VND');

  // ---- Dữ liệu cho biểu đồ ----
  const chartPoints = useMemo<GoldPoint[]>(() => {
    if (range === 'today') return getTodayTicks(code);
    // Thay điểm của hôm nay bằng giá live mới nhất để biểu đồ ngày luôn realtime
    const pts = [...history];
    if (quote && quote.buy > 0) {
      const tk = todayKey();
      const live = { time: tk, buy: quote.buy, sell: quote.sell };
      if (pts.length && pts[pts.length - 1].time === tk) pts[pts.length - 1] = live;
      else if (!pts.length || String(pts[pts.length - 1].time) < tk) pts.push(live);
    }
    return pts;
    // snapshot thay đổi → quote đổi → tính lại
  }, [range, code, history, quote]);

  // Biến động trong khung đang xem (điểm cuối so với điểm đầu)
  const rangeStats = useMemo(() => {
    if (chartPoints.length < 2) return null;
    const first = chartPoints[0].buy;
    const last = chartPoints[chartPoints.length - 1].buy;
    const values = chartPoints.map((p) => p.buy);
    return {
      diff: last - first,
      pct: first ? ((last - first) / first) * 100 : 0,
      high: Math.max(...values),
      low: Math.min(...values),
    };
  }, [chartPoints]);

  const rows = GOLD_TYPES.map((t) => snapshot?.quotes[t.code]).filter((q): q is GoldQuote => !!q);

  return (
    <div className="p-6 space-y-5 animate-fade-in">
      {/* ===== HEADER ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-amber-400 tracking-wide flex items-center gap-2">
            <TrendingUp className="w-5 h-5" /> Tỷ Giá &amp; Biểu Đồ Vàng
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Nguồn: Vang Today API • Đơn vị: triệu đồng/lượng (VND) · USD/ounce (thế giới)
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              error ? 'border-rose-500/40 text-rose-300 bg-rose-500/10' : 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
            }`}
            title={error ?? 'Đang kết nối trực tiếp'}
          >
            {error ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            {error ? 'Mất kết nối – đang dùng dữ liệu đã lưu' : 'Trực tiếp'}
            {!error && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
          </span>
          <span className="text-slate-400">
            Cập nhật: <b className="text-slate-200">{snapshot ? fmtClock(snapshot.fetchedAt) : '—'}</b>
            <span className="text-slate-600"> · làm mới sau </span>
            <Countdown nextAt={nextAt} />
          </span>
          <button
            type="button"
            id="gold-refresh-btn"
            onClick={() => void refresh()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold hover:bg-amber-500/25 disabled:opacity-60 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {/* ===== 3 THẺ TÓM TẮT ===== */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {HIGHLIGHTS.map(({ code: c, icon: Icon }) => {
          const q = snapshot?.quotes[c];
          const active = c === code;
          return (
            <button
              key={c}
              type="button"
              id={`gold-card-${c}`}
              onClick={() => setCode(c)}
              className={`text-left p-4 rounded-xl border transition-all duration-200 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-amber-900/20 ${
                active ? 'border-amber-400/70 ring-1 ring-amber-400/30' : 'border-slate-700/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400">
                    <Icon className="w-4 h-4" />
                  </span>
                  {goldLabel(c)}
                </span>
                {q && <ChangeBadge value={q.changeBuy} currency={q.currency} />}
              </div>
              {q ? (
                q.sell > 0 ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Mua vào</p>
                      <p className="text-xl font-bold text-amber-300 tabular-nums">{formatGoldPrice(q.buy, q.currency)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Bán ra</p>
                      <p className="text-xl font-bold text-rose-300 tabular-nums">{formatGoldPrice(q.sell, q.currency)}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Giá giao ngay</p>
                    <p className="text-2xl font-bold text-amber-300 tabular-nums">{formatGoldPrice(q.buy, q.currency)}</p>
                  </div>
                )
              ) : (
                <p className="mt-3 text-sm text-slate-500">{loading ? 'Đang tải…' : 'Chưa có dữ liệu'}</p>
              )}
            </button>
          );
        })}
      </div>

      {/* ===== BIỂU ĐỒ ===== */}
      <section className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <select
              id="gold-type-select"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
            >
              {GOLD_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>
            {rangeStats && (
              <span className="text-xs text-slate-400 flex items-center gap-2">
                <ChangeBadge value={rangeStats.diff} currency={currency} />
                <span className={rangeStats.pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {rangeStats.pct >= 0 ? '+' : ''}
                  {rangeStats.pct.toFixed(2)}%
                </span>
                <span>
                  Cao <b className="text-slate-200">{formatGoldPrice(rangeStats.high, currency)}</b> · Thấp{' '}
                  <b className="text-slate-200">{formatGoldPrice(rangeStats.low, currency)}</b>
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-800/70 border border-slate-700/50">
            {RANGES.map((r) => (
              <button
                key={String(r.id)}
                type="button"
                id={`gold-range-${r.id}`}
                onClick={() => setRange(r.id)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                  range === r.id ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          {/* key theo kiểu trục để tạo lại chart khi đổi giữa giờ ↔ ngày */}
          <GoldChart key={range === 'today' ? 'intraday' : 'daily'} points={chartPoints} currency={currency} intraday={range === 'today'} />
          {chartPoints.length < 2 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className="text-xs text-slate-400 bg-slate-900/90 border border-slate-700/60 rounded-lg px-3 py-2 text-center max-w-sm">
                {range === 'today'
                  ? 'Đang tích lũy dữ liệu trong ngày… Biểu đồ "Hôm nay" ghi lại mỗi lần giá thay đổi khi tab này đang mở.'
                  : histLoading
                    ? 'Đang tải lịch sử giá…'
                    : 'Chưa có dữ liệu lịch sử cho loại vàng này.'}
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-400 rounded" /> Giá mua vào
          </span>
          {currency === 'VND' && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 border-t-2 border-dashed border-rose-400" /> Giá bán ra
            </span>
          )}
        </div>
      </section>

      {/* ===== BẢNG GIÁ CÁC THƯƠNG HIỆU ===== */}
      <section className="rounded-xl border border-slate-700/50 bg-slate-900/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/50 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200">Bảng giá vàng các thương hiệu</h3>
          <span className="text-[11px] text-slate-500">Bấm vào một dòng để xem biểu đồ</span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-500 bg-slate-800/40">
              <th className="text-left py-2 px-4">Thương hiệu</th>
              <th className="text-right py-2 px-4">Mua vào</th>
              <th className="text-right py-2 px-4">Bán ra</th>
              <th className="text-right py-2 px-4">Chênh mua–bán</th>
              <th className="text-right py-2 px-4">Thay đổi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((q) => (
              <tr
                key={q.code}
                onClick={() => setCode(q.code)}
                className={`border-t border-slate-800/80 cursor-pointer transition-colors ${
                  q.code === code ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                }`}
              >
                <td className="py-2 px-4 text-slate-200 font-medium">{goldLabel(q.code, q.name)}</td>
                <td className="py-2 px-4 text-right text-amber-300 tabular-nums font-semibold">{formatGoldPrice(q.buy, q.currency)}</td>
                <td className="py-2 px-4 text-right text-rose-300 tabular-nums font-semibold">{formatGoldPrice(q.sell, q.currency)}</td>
                <td className="py-2 px-4 text-right text-slate-400 tabular-nums">
                  {/* Chênh lệch = Bán − Mua: càng lớn thì mua vào bán ra càng thiệt */}
                  {q.sell > 0 ? formatGoldPrice(q.sell - q.buy, q.currency) : '—'}
                </td>
                <td className="py-2 px-4 text-right">
                  <ChangeBadge value={q.changeBuy} currency={q.currency} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500 text-xs">
                  {loading ? 'Đang tải bảng giá…' : 'Chưa tải được bảng giá. Kiểm tra kết nối mạng rồi bấm "Làm mới".'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default Tab6_GoldPrice;
