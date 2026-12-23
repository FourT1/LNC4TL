// ============================================================================
// trach-nhat/DayCard.tsx — Một thẻ kết quả ngày tốt (điểm, nhãn, lý do, Nghi/Kỵ)
// ============================================================================
import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  DO_MANH_COLOR,
  DO_MANH_LABEL,
  QUAN_HE_TUOI_LABEL,
} from '../../core/trach_nhat';
import type { NgayTotResult } from '../../core/trach_nhat';
import { formatDMY } from '../../core/calendar_engine';
import { BAR_COLOR, TUOI_BADGE_CLASS, WEEKDAY } from './constants';
import { toDate } from './dateHelpers';

export interface DayCardProps {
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
    <div className="rounded-xl max-md:rounded-[18px] border border-line bg-paper-card/[0.88] md:bg-paper-rail/60 max-md:backdrop-blur-md overflow-hidden">
      <div className="p-3">
        <div className="flex items-start gap-2.5 sm:gap-3">
          <div className="w-14 shrink-0 rounded-lg bg-paper-sunk/70 border border-line/50 py-1.5 text-center">
            <div className={`text-2xl font-bold leading-none num-tabular ${color}`}>
              {r.solarDay}
            </div>
            <div className="text-[10px] max-md:text-[12px] text-ink-soft md:text-ink-mute mt-1 num-tabular">
              T{r.solarMonth}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {rank !== undefined && (
                <span className="text-[10px] max-md:text-[12px] font-bold px-1.5 py-0.5 rounded bg-accent/15 text-accent-fg border border-accent/30 num-tabular">
                  #{rank}
                </span>
              )}
              <span className="text-sm font-semibold text-ink">{WEEKDAY[r.dowIndex]}</span>
              <span className="text-xs text-ink-soft md:text-ink-mute num-tabular">
                {formatDMY(toDate(r))}
              </span>
              <span className={`text-xs font-semibold ${color}`}>{r.nhan}</span>
            </div>
            <p className="text-sm text-accent-fg/90 mt-0.5 truncate py-[0.08em]">
              {r.info.lunarDayName} {r.info.lunarMonthName} · {r.info.dayCanChi}
            </p>
            <div className="flex flex-wrap gap-1 mt-1.5 max-md:[&>*]:whitespace-normal max-md:[&>*]:break-words max-md:[&>*]:max-w-full">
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
              {r.quanHeTuoi?.map((x, idx) => (
                <span
                  key={`${x.label}-${x.chi}-${idx}`}
                  className={TUOI_BADGE_CLASS[x.quanHe] ?? 'badge-slate'}
                >
                  {x.label} ({x.chi}) · {QUAN_HE_TUOI_LABEL[x.quanHe]}
                </span>
              ))}
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className={`text-2xl font-bold leading-none num-tabular ${color}`}>{r.diem}</div>
            <div className="text-[10px] max-md:text-[12px] text-ink-soft md:text-ink-mute mt-1 num-tabular">
              /100
            </div>
            <div className="text-[11px] max-md:text-[12px] text-ink-soft mt-1 whitespace-nowrap">
              {DO_MANH_LABEL[r.doManh]}
            </div>
          </div>
        </div>

        <div className="mt-2.5 h-1 rounded-full bg-paper-sunk overflow-hidden">
          <div
            className={`h-full rounded-full ${BAR_COLOR[r.doManh]}`}
            style={{ width: `${r.diem}%` }}
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 py-2.5 sm:py-2 border-t border-line/80">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1 text-xs text-ink-soft hover:text-ink transition-colors self-start sm:self-auto focus-ring"
        >
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          )}
          <span>{expanded ? 'Thu gọn' : 'Vì sao?'}</span>
        </button>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onAdd}
            className="btn-secondary min-h-[44px] sm:min-h-0 text-xs py-2 sm:py-1 px-2.5 inline-flex items-center justify-center focus-ring"
          >
            Thêm sự kiện
          </button>
          <button
            type="button"
            onClick={onPick}
            className="btn-primary btn-quiet min-h-[44px] sm:min-h-0 text-xs py-2 sm:py-1 px-2.5 inline-flex items-center justify-center focus-ring"
          >
            Xem trên lịch
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-line/80 space-y-2.5">
          <div>
            <p className="text-[11px] max-md:text-[12px] font-semibold uppercase tracking-wide text-ink-mute mb-1">
              Lý do chấm điểm
            </p>
            <ul className="space-y-0.5">
              {r.lyDo.map((l, i) => (
                <li key={i} className="text-xs leading-relaxed text-ink-soft">
                  <span
                    className={`num-tabular ${
                      l.huong === 'cong' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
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
              <p className="text-[11px] max-md:text-[12px] font-semibold uppercase tracking-wide text-emerald-700/80 mb-1">
                Việc nên làm (Nghi)
              </p>
              <div className="flex flex-wrap gap-1 max-md:[&>*]:whitespace-normal max-md:[&>*]:break-words max-md:[&>*]:max-w-full">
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
              <p className="text-[11px] max-md:text-[12px] font-semibold uppercase tracking-wide text-rose-700/80 mb-1">
                Việc nên tránh (Kỵ)
              </p>
              <div className="flex flex-wrap gap-1 max-md:[&>*]:whitespace-normal max-md:[&>*]:break-words max-md:[&>*]:max-w-full">
                {r.viecTranh.map((v) => (
                  <span key={v.han} className="badge-red">
                    {v.vi}
                  </span>
                ))}
              </div>
            </div>
          )}

          {r.viecNen.length === 0 && r.viecTranh.length === 0 && (
            <p className="text-xs text-ink-mute">
              Ngày không nhắc tới việc nào thuộc nhóm đang chọn.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default DayCard;
