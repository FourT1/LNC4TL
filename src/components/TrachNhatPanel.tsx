import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  Search,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  RotateCcw,
  Star,
  Info,
} from 'lucide-react';
import {
  CATEGORY_GROUPS,
  CATEGORY_EVENT_TITLE,
  DO_MANH_COLOR,
  DO_MANH_LABEL,
  bestDayPerCategory,
  findGoodDays,
  QUAN_HE_TUOI_LABEL,
  TUOI_INFO,
  TUOI_LOC_LABEL,
} from '../core/trach_nhat_engine';
import type {
  DoManh,
  NgayTotResult,
  TuoiLoc,
  ViecCategory,
} from '../core/trach_nhat_engine';
import type { PersonId } from '../core/types';
import { soloPerson } from '../core/people';
import { formatDMY } from '../core/calendar_engine';

interface TrachNhatPanelProps {
  /** Ngày đang xem — dùng làm mốc bắt đầu mặc định. */
  selectedDate: Date;
  /** Người đang chọn ở Sidebar (để khởi tạo bộ lọc tuổi tương ứng). */
  selectedPeople?: PersonId[];
  onClose: () => void;
  /** Người dùng chọn một ngày trong kết quả. */
  onDateSelect: (date: Date) => void;
  /** Người dùng muốn thêm sự kiện cho một ngày trong kết quả. */
  onAddEvent: (date: Date, title?: string) => void;
}

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const RANGE_PRESETS = [30, 90, 180, 365];

const MIN_OPTIONS: DoManh[] = ['ratTot', 'tot', 'kha', 'binhThuong'];

const CATEGORY_SHORT: Record<ViecCategory, string> = {
  honNhan: 'Hôn nhân',
  tamLinh: 'Tâm linh',
  xayDung: 'Nhà cửa',
  kinhDoanh: 'Kinh doanh',
  xuatHanh: 'Xuất hành',
  muaVang: 'Mua vàng',
  catToc: 'Cắt tóc',
  khac: 'Khác',
};

const TUOI_OPTIONS: TuoiLoc[] = ['none', 'T', 'L', 'ca2'];

const TUOI_BADGE_CLASS: Record<string, string> = {
  lucHop: 'badge-emerald',
  tamHop: 'badge-sky',
  lucHai: 'badge-rose',
  lucXung: 'badge-red',
};

const BAR_COLOR: Record<DoManh, string> = {
  ratTot: 'bg-emerald-400',
  tot: 'bg-sky-400',
  kha: 'bg-amber-400',
  binhThuong: 'bg-slate-400',
  canTranh: 'bg-rose-400',
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const toIso = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const parseIso = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
    return null;
  }
  return date;
};

const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const toDate = (r: NgayTotResult): Date =>
  new Date(r.solarYear, r.solarMonth - 1, r.solarDay);

// ---------------------------------------------------------------------------
// Một dòng kết quả
// ---------------------------------------------------------------------------
interface DayCardProps {
  r: NgayTotResult;
  /** Thứ hạng khi xem danh sách xếp theo điểm. */
  rank?: number;
  expanded: boolean;
  onToggle: () => void;
  onPick: () => void;
  onAdd: () => void;
}

const DayCard: React.FC<DayCardProps> = ({ r, rank, expanded, onToggle, onPick, onAdd }) => {
  const color = DO_MANH_COLOR[r.doManh];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="w-14 shrink-0 rounded-lg bg-slate-800/70 border border-slate-700/50 py-1.5 text-center">
            <div className={`text-2xl font-bold leading-none ${color}`}>{r.solarDay}</div>
            <div className="text-[10px] text-slate-500 mt-1">T{r.solarMonth}</div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {rank !== undefined && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  #{rank}
                </span>
              )}
              <span className="text-sm font-semibold text-white">{WEEKDAY[r.dowIndex]}</span>
              <span className="text-xs text-slate-500">{formatDMY(toDate(r))}</span>
              <span className={`text-xs font-semibold ${color}`}>{r.nhan}</span>
            </div>
            <p className="text-sm text-amber-300/90 mt-0.5 truncate">
              {r.info.lunarDayName} {r.info.lunarMonthName} · {r.info.dayCanChi}
            </p>
            <div className="flex flex-wrap gap-1 mt-1.5">
              <span className={r.hoangDao ? 'badge-emerald' : 'badge-red'}>
                {r.hoangDao ? 'Hoàng Đạo' : 'Hắc Đạo'}
              </span>
              {r.truc && <span className="badge-gold">Trực {r.truc}</span>}
              {r.nhiThapBatTu && (
                <span className="badge-sky">
                  {r.nhiThapBatTu}
                  {r.nhiThapBatTuMo ? ` · ${r.nhiThapBatTuMo}` : ''}
                </span>
              )}
              {r.info.lunarDay === 15 && <span className="badge-slate">Rằm</span>}
              {r.quanHeTuoi?.map((x) => (
                <span key={x.id} className={TUOI_BADGE_CLASS[x.quanHe] ?? 'badge-slate'}>
                  {x.id} · {QUAN_HE_TUOI_LABEL[x.quanHe]}
                </span>
              ))}
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className={`text-2xl font-bold leading-none ${color}`}>{r.diem}</div>
            <div className="text-[10px] text-slate-500 mt-1">/100</div>
            <div className="text-[11px] text-slate-400 mt-1 whitespace-nowrap">
              {DO_MANH_LABEL[r.doManh]}
            </div>
          </div>
        </div>

        <div className="mt-2.5 h-1 rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full ${BAR_COLOR[r.doManh]}`}
            style={{ width: `${r.diem}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-slate-800/80">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
        >
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
          {expanded ? 'Thu gọn' : 'Vì sao?'}
        </button>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onAdd} className="btn-secondary text-xs py-1 px-2.5">
            Thêm sự kiện
          </button>
          <button type="button" onClick={onPick} className="btn-primary text-xs py-1 px-2.5">
            Chọn ngày
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 space-y-2.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Lý do chấm điểm
            </p>
            <ul className="space-y-0.5">
              {r.lyDo.map((l, i) => (
                <li key={i} className="text-xs leading-relaxed text-slate-400">
                  <span className={l.huong === 'cong' ? 'text-emerald-400' : 'text-rose-400'}>
                    {l.diem > 0 ? '+' : ''}
                    {l.diem}
                  </span>{' '}
                  {l.text}
                </li>
              ))}
            </ul>
          </div>

          {r.viecNen.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400/80 mb-1">
                Việc nên làm (Nghi)
              </p>
              <div className="flex flex-wrap gap-1">
                {r.viecNen.map((v) => (
                  <span key={v.han} className="badge-emerald">
                    {v.vi}
                  </span>
                ))}
              </div>
            </div>
          )}

          {r.viecTranh.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-400/80 mb-1">
                Việc nên tránh (Kỵ)
              </p>
              <div className="flex flex-wrap gap-1">
                {r.viecTranh.map((v) => (
                  <span key={v.han} className="badge-red">
                    {v.vi}
                  </span>
                ))}
              </div>
            </div>
          )}

          {r.viecNen.length === 0 && r.viecTranh.length === 0 && (
            <p className="text-xs text-slate-500">
              Ngày không nhắc tới việc nào thuộc nhóm đang chọn.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Panel chính
// ---------------------------------------------------------------------------
const TrachNhatPanel: React.FC<TrachNhatPanelProps> = ({
  selectedDate,
  selectedPeople,
  onClose,
  onDateSelect,
  onAddEvent,
}) => {
  const defaultTuoi: TuoiLoc = selectedPeople ? (soloPerson(selectedPeople) ?? 'ca2') : 'none';
  const [cats, setCats] = useState<ViecCategory[]>(['honNhan']);
  const [startIso, setStartIso] = useState(() => toIso(selectedDate));
  const [rangeDays, setRangeDays] = useState(90);
  const [minLevel, setMinLevel] = useState<DoManh>('kha');
  const [onlyHuangDao, setOnlyHuangDao] = useState(false);
  const [onlyWeekend, setOnlyWeekend] = useState(false);
  const [onlyRam, setOnlyRam] = useState(false);
  const [tuoiLoc, setTuoiLoc] = useState<TuoiLoc>(defaultTuoi);

  const [results, setResults] = useState<NgayTotResult[] | null>(null);
  const [rangeUsed, setRangeUsed] = useState<{ from: Date; to: Date } | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<'score' | 'date'>('score');
  const [error, setError] = useState('');

  const [bestOpen, setBestOpen] = useState(false);
  const [best, setBest] = useState<ReturnType<typeof bestDayPerCategory> | null>(null);

  const mountedRef = useRef(false);

  const startDate = useMemo(() => parseIso(startIso), [startIso]);
  const endDate = useMemo(
    () => (startDate ? addDays(startDate, Math.max(1, rangeDays) - 1) : null),
    [startDate, rangeDays],
  );

  const toggleCat = (cat: ViecCategory) => {
    setCats((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  const runSearch = useCallback(() => {
    if (cats.length === 0) {
      setError('Hãy chọn ít nhất một nhóm việc.');
      return;
    }
    if (!startDate) {
      setError('Ngày bắt đầu không hợp lệ.');
      return;
    }

    setError('');
    try {
      const to = addDays(startDate, Math.max(1, rangeDays) - 1);
      const found = findGoodDays({
        categories: cats,
        doManhToiThieu: minLevel,
        chiHoangDao: onlyHuangDao,
        chiCuoiTuan: onlyWeekend,
        chiNgayRam: onlyRam,
        tuoiLoc,
        tuNgay: startDate,
        denNgay: to,
      });
      setResults(found);
      setRangeUsed({ from: startDate, to });
      setVisibleCount(40);
      setExpandedKey(null);
      setBest(null);
      setBestOpen(false);
    } catch (err) {
      console.error('[TrachNhatPanel] Lỗi khi tìm ngày:', err);
      setError('Có lỗi khi tính toán. Vui lòng thử lại.');
      setResults([]);
    }
  }, [cats, startDate, rangeDays, minLevel, onlyHuangDao, onlyWeekend, onlyRam, tuoiLoc]);

  // Tự tìm một lần khi mở panel.
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    runSearch();
  }, [runSearch]);

  // Esc để đóng
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleReset = () => {
    setCats(['honNhan']);
    setStartIso(toIso(selectedDate));
    setRangeDays(90);
    setMinLevel('kha');
    setOnlyHuangDao(false);
    setOnlyWeekend(false);
    setOnlyRam(false);
    setTuoiLoc(defaultTuoi);
    setResults(null);
    setRangeUsed(null);
    setBest(null);
    setBestOpen(false);
    setExpandedKey(null);
    setVisibleCount(40);
    setSortMode('score');
    setError('');
  };

  // Bộ lọc đổi thì gợi ý "ngày tốt nhất" cũ không còn đúng → xoá để tính lại.
  useEffect(() => {
    setBest(null);
    setBestOpen(false);
  }, [cats, startIso, rangeDays, minLevel, onlyHuangDao, onlyWeekend, onlyRam, tuoiLoc]);

  const toggleBest = () => {
    if (best) {
      setBestOpen((v) => !v);
      return;
    }
    if (!startDate) return;
    try {
      const list = bestDayPerCategory(startDate, addDays(startDate, Math.max(1, rangeDays) - 1), {
        doManhToiThieu: minLevel,
        chiHoangDao: onlyHuangDao,
        chiCuoiTuan: onlyWeekend,
        chiNgayRam: onlyRam,
        tuoiLoc,
      });
      setBest(list);
      setBestOpen(true);
    } catch (err) {
      console.error('[TrachNhatPanel] Lỗi khi gợi ý ngày:', err);
      setError('Không tính được gợi ý ngày. Vui lòng thử lại.');
    }
  };

  // "Xếp hạng": điểm giảm dần trên toàn bộ khoảng.
  // "Theo tháng": ngày tăng dần, rồi mới cắt 40 dòng đầu.
  const ordered = useMemo(() => {
    if (!results) return [];
    const list =
      sortMode === 'date'
        ? [...results].sort((a, b) => a.dateKey.localeCompare(b.dateKey))
        : results;
    return list.slice(0, visibleCount);
  }, [results, visibleCount, sortMode]);

  const grouped = useMemo(() => {
    // Xếp hạng: một danh sách phẳng để thứ hạng #1, #2… đúng toàn cục.
    if (sortMode === 'score') {
      return ordered.length > 0 ? [{ key: 'rank', label: '', days: ordered }] : [];
    }

    // Theo tháng: Map giữ thứ tự chèn nên tháng nào xuất hiện trước đứng trước.
    const map = new Map<string, NgayTotResult[]>();
    for (const r of ordered) {
      const key = `${r.solarYear}-${pad2(r.solarMonth)}`;
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, days]) => ({
      key,
      label: `Tháng ${days[0].solarMonth}/${days[0].solarYear}`,
      days,
    }));
  }, [ordered, sortMode]);

  const eventTitle = cats.length > 0 ? CATEGORY_EVENT_TITLE[cats[0]] : 'Sự kiện';

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start justify-center p-3 sm:p-6">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trach-nhat-title"
          className="w-full max-w-6xl bg-slate-950 border border-slate-700/70 rounded-2xl shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 z-20 flex items-start justify-between gap-4 px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h2 id="trach-nhat-title" className="text-lg sm:text-xl font-bold text-white leading-tight">
                  Trạch Nhật
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
                  Tìm ngày đẹp theo việc cần làm — Nghi/Kỵ, Hoàng Đạo, Trực, 28 Sao, tuổi T/L
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Bộ lọc */}
            <aside className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-800 space-y-5 lg:sticky lg:top-[81px] lg:self-start">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    1. Nhóm việc
                  </h3>
                  <span className="text-[11px] text-slate-500">{cats.length} đã chọn</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CATEGORY_GROUPS.map((g) => {
                    const active = cats.includes(g.cat);
                    return (
                      <button
                        key={g.cat}
                        type="button"
                        onClick={() => toggleCat(g.cat)}
                        aria-pressed={active}
                        title={g.items.map((i) => i.vi).join(', ')}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                            : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        <span className="text-base leading-none shrink-0">{g.icon}</span>
                        <span className="truncate">{CATEGORY_SHORT[g.cat]}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                  Chọn nhiều nhóm = cần ngày hợp cho tất cả các việc đã chọn.
                </p>
              </div>

              <div>
                <label
                  htmlFor="trach-nhat-start"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2"
                >
                  2. Bắt đầu từ
                </label>
                <input
                  id="trach-nhat-start"
                  type="date"
                  className="input-field"
                  value={startIso}
                  onChange={(e) => setStartIso(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {RANGE_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRangeDays(n)}
                      aria-pressed={rangeDays === n}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        rangeDays === n
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
                      }`}
                    >
                      {n} ngày
                    </button>
                  ))}
                </div>
                {endDate && (
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Tìm đến hết {formatDMY(endDate)}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  3. Mức tối thiểu
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {MIN_OPTIONS.map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setMinLevel(lv)}
                      aria-pressed={minLevel === lv}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        minLevel === lv
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
                      }`}
                    >
                      {DO_MANH_LABEL[lv]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  4. Bộ lọc thêm
                </span>
                <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyHuangDao}
                      onChange={(e) => setOnlyHuangDao(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30"
                    />
                    <span className="text-xs text-slate-300">Chỉ ngày Hoàng Đạo</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyWeekend}
                      onChange={(e) => setOnlyWeekend(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30"
                    />
                    <span className="text-xs text-slate-300">Chỉ cuối tuần</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyRam}
                      onChange={(e) => setOnlyRam(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30"
                    />
                    <span className="text-xs text-slate-300">Chỉ ngày Rằm (15 âm)</span>
                  </label>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  5. Tuổi
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {TUOI_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTuoiLoc(opt)}
                      aria-pressed={tuoiLoc === opt}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        tuoiLoc === opt
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-slate-900/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
                      }`}
                    >
                      {TUOI_LOC_LABEL[opt]}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  T · {TUOI_INFO.T.canChi} · L · {TUOI_INFO.L.canChi}
                </p>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Ngày Lục Xung với tuổi đã chọn sẽ bị loại; Lục Hợp +6, Tam Hợp +4, Lục Hại −9.
                </p>
              </div>

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-2 leading-relaxed">
                  {error}
                </p>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={runSearch}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
                >
                  <Search className="w-4 h-4" />
                  Tìm ngày đẹp
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-secondary w-full flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đặt lại
                </button>
              </div>

              <details className="text-[11px] text-slate-500 leading-relaxed">
                <summary className="cursor-pointer hover:text-slate-300 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" />
                  Cách tính điểm
                </summary>
                <ul className="mt-1.5 space-y-1 pl-1">
                  <li>• Nền 50 điểm; cộng theo việc Nghi, trừ theo việc Kỵ của nhóm đã chọn.</li>
                  <li>• Hoàng Đạo +15, Hắc Đạo −6; Trực tốt +5, Trực xấu −6; Sao Cát +4, Sao Hung −4.</li>
                  <li>
                    • Việc trọng yếu (cưới hỏi, an táng, nhập trạch, động thổ, khai trương…)
                    nằm trong Kỵ sẽ bị chặn tối đa 30 điểm (Cần tránh).
                  </li>
                  <li>
                    • Tuổi T/L: Lục Hợp +6, Tam Hợp +4, Lục Hại −9; ngày Lục Xung với tuổi
                    đã chọn bị loại khỏi kết quả.
                  </li>
                  <li>• Kết quả chỉ mang tính tham khảo, không thay thế thầy xem ngày.</li>
                </ul>
              </details>
            </aside>

            {/* Kết quả */}
            <section className="p-4 sm:p-5 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">Kết quả</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {results
                      ? `${results.length} ngày phù hợp`
                      : 'Chưa tìm — bấm “Tìm ngày đẹp” để bắt đầu'}
                    {rangeUsed && (
                      <span className="hidden sm:inline">
                        {' '}
                        · {formatDMY(rangeUsed.from)} – {formatDMY(rangeUsed.to)}
                      </span>
                    )}
                  </p>
                </div>

                {results && results.length > 1 && (
                  <div className="flex items-center gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setSortMode('score')}
                      aria-pressed={sortMode === 'score'}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        sortMode === 'score'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Xếp hạng
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortMode('date')}
                      aria-pressed={sortMode === 'date'}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        sortMode === 'date'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Theo tháng
                    </button>
                  </div>
                )}
              </div>

              {/* Gợi ý theo từng việc */}
              <div className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/5 overflow-hidden">
                <button
                  type="button"
                  onClick={toggleBest}
                  aria-expanded={bestOpen}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-amber-300">
                    <Star className="w-4 h-4" />
                    Gợi ý ngày tốt nhất cho từng việc
                  </span>
                  {bestOpen ? (
                    <ChevronUp className="w-4 h-4 text-amber-400/70" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-amber-400/70" />
                  )}
                </button>

                {bestOpen && best && (
                  <div className="border-t border-amber-500/15 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {best.map(({ cat, label, best: b }) => (
                      <div
                        key={cat}
                        className="rounded-lg bg-slate-900/60 border border-slate-800 px-2.5 py-2 min-w-0"
                      >
                        <p className="text-[11px] text-slate-500 truncate" title={label}>
                          {label}
                        </p>
                        {b ? (
                          <button
                            type="button"
                            onClick={() => onDateSelect(toDate(b))}
                            className="w-full text-left mt-0.5 group"
                          >
                            <span className="text-sm font-semibold text-slate-200 group-hover:text-amber-300 transition-colors">
                              {formatDMY(toDate(b))}
                            </span>
                            <span className={`ml-1.5 text-xs font-semibold ${DO_MANH_COLOR[b.doManh]}`}>
                              {b.diem}đ
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {b.info.lunarDayName} {b.info.lunarMonthName}
                            </span>
                          </button>
                        ) : (
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Không có ngày đạt mức {DO_MANH_LABEL[minLevel].toLowerCase()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!results ? (
                <div className="rounded-xl border border-dashed border-slate-700/60 py-12 text-center">
                  <CalendarDays className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm text-slate-400">Chưa có kết quả</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Chọn nhóm việc, khoảng ngày rồi bấm “Tìm ngày đẹp”.
                  </p>
                </div>
              ) : results.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700/60 py-12 text-center">
                  <p className="text-sm font-medium text-slate-300">
                    Không có ngày nào đạt bộ lọc hiện tại
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Thử hạ mức tối thiểu, tăng khoảng ngày hoặc bỏ bớt điều kiện lọc.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {grouped.map((group) => (
                    <div key={group.key}>
                      {group.label && (
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                            {group.label}
                          </span>
                          <div className="flex-1 h-px bg-slate-800" />
                          <span className="text-[11px] text-slate-500">{group.days.length} ngày</span>
                        </div>
                      )}
                      <div className="space-y-2">
                        {group.days.map((r, idx) => (
                          <DayCard
                            key={r.dateKey}
                            r={r}
                            rank={sortMode === 'score' ? idx + 1 : undefined}
                            expanded={expandedKey === r.dateKey}
                            onToggle={() =>
                              setExpandedKey((prev) => (prev === r.dateKey ? null : r.dateKey))
                            }
                            onPick={() => onDateSelect(toDate(r))}
                            onAdd={() => onAddEvent(toDate(r), eventTitle)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}

                  {visibleCount < results.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((n) => n + 40)}
                      className="btn-secondary w-full"
                    >
                      Xem thêm {Math.min(40, results.length - visibleCount)} ngày
                    </button>
                  )}
                </div>
              )}

              <p className="mt-4 text-[11px] text-slate-600 leading-relaxed">
                Điểm cao hơn nghĩa là nhiều tiêu chí thuận hơn — không phải bảo đảm tuyệt đối.
                Nên đối chiếu thêm với tuổi, phương hướng và phong tục gia đình.
              </p>
            </section>
          </div>

          {/* Footer mobile */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Trạch Nhật · Lưu Nhật Các
            </p>
            <button type="button" onClick={onClose} className="btn-secondary">
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrachNhatPanel;
