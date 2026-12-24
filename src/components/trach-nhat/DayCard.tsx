// ============================================================================
// trach-nhat/DayCard.tsx — Một thẻ kết quả ngày tốt (điểm, nhãn, lý do, Nghi/Kỵ)
// ============================================================================
import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  DO_MANH_COLOR,
  QUAN_HE_TUOI_LABEL,
  doManhLabel,
} from '../../core/trach_nhat';
import type { NgayTotResult } from '../../core/trach_nhat';
import { formatLunarShort } from '../../core/date_utils';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import type { DayScore } from '../../core/types';
import { formatDateVN } from '../daily/daily_helpers';
import { TUOI_BADGE_CLASS } from './constants';
import { toDate } from './dateHelpers';

export interface DayCardProps {
  r: NgayTotResult;
  /** Điểm mà Lịch hiện cho cùng ngày, để bấm "Xem trên lịch" không thấy số lạ (undefined: đang tính) */
  dayScore?: DayScore;
  /** Thứ hạng khi xem danh sách xếp theo điểm. */
  rank?: number;
  expanded: boolean;
  onToggle: () => void;
  onPick: () => void;
  onAdd: () => void;
}

const DayCard: React.FC<DayCardProps> = ({
  r,
  dayScore,
  rank,
  expanded,
  onToggle,
  onPick,
  onAdd,
}) => {
  const color = DO_MANH_COLOR[r.doManh];

  const badges = (
    <>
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
    </>
  );

  return (
    <div className="border border-line bg-paper-card/[0.88] overflow-hidden rounded-[18px] backdrop-blur-md">
        <div className="p-4 pb-3 space-y-2.5">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-ink num-tabular">{formatDateVN(toDate(r))}</p>
              <p className="text-sm text-ink-soft num-tabular">
                Âm lịch {formatLunarShort(r.info.lunarDay, r.info.lunarMonth, r.info.isLeapMonth)} ·{' '}
                {r.info.dayCanChi}
              </p>
            </div>
            {rank !== undefined && (
              <span className="shrink-0 text-sm font-bold text-ink-soft num-tabular">#{rank}</span>
            )}
          </div>
          <div>
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
              Độ hợp với việc
              <span className={`text-2xl leading-none font-bold num-tabular ${color}`}>{r.diem}</span>
              <span className={`font-bold ${color}`}>{doManhLabel(r.doManh)}</span>
            </p>
            <p className="mt-1 text-xs text-ink-soft num-tabular">
              Điểm chung của ngày{' '}
              {dayScore ? `${dayScore.overall} · ${DAY_CATEGORY_LABEL[dayScore.category]}` : 'đang tính…'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1 [&>*]:whitespace-normal [&>*]:break-words [&>*]:max-w-full">
            {badges}
          </div>
        </div>

      <div className="flex flex-col gap-2 px-3 py-2.5 border-t border-line/80">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="min-h-[44px] inline-flex items-center gap-1 text-ink-soft hover:text-ink transition-colors self-start focus-ring text-[14px] leading-4"
        >
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          )}
          <span>{expanded ? 'Thu gọn' : 'Vì sao?'}</span>
        </button>
        <div className="grid grid-cols-2 gap-2 w-full">
          <button
            type="button"
            onClick={onAdd}
            className="btn-secondary min-h-[44px] py-2 px-2.5 inline-flex items-center justify-center focus-ring text-[14px] leading-4"
          >
            Thêm sự kiện
          </button>
          <button
            type="button"
            onClick={onPick}
            className="btn-primary btn-quiet min-h-[44px] py-2 px-2.5 inline-flex items-center justify-center focus-ring text-[14px] leading-4"
          >
            Xem trên lịch
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-line/80 space-y-2.5">
          <div>
            <p className="font-semibold uppercase tracking-wide text-ink-mute mb-1 text-[12px]">
              Lý do chấm điểm
            </p>
            <ul className="space-y-0.5">
              {r.lyDo.map((l, i) => (
                <li key={i} className="leading-relaxed text-ink-soft text-[14px]">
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
              <p className="font-semibold uppercase tracking-wide text-emerald-700/80 mb-1 text-[12px]">
                Việc nên làm (Nghi)
              </p>
              <div className="flex flex-wrap gap-1 [&>*]:whitespace-normal [&>*]:break-words [&>*]:max-w-full">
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
              <p className="font-semibold uppercase tracking-wide text-rose-700/80 mb-1 text-[12px]">
                Việc nên tránh (Kỵ)
              </p>
              <div className="flex flex-wrap gap-1 [&>*]:whitespace-normal [&>*]:break-words [&>*]:max-w-full">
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
