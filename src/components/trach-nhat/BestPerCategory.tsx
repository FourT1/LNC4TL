// ============================================================================
// trach-nhat/BestPerCategory.tsx — Khối "Gợi ý ngày tốt nhất cho từng việc"
// (kết quả lấy từ bestDayPerCategory của engine, tính lười khi mở lần đầu)
// ============================================================================
import React from 'react';
import { ChevronDown, ChevronUp, Star } from 'lucide-react';
import { DO_MANH_COLOR, DO_MANH_LABEL } from '../../core/trach_nhat';
import type { DoManh } from '../../core/trach_nhat';
import { formatDMY } from '../../core/calendar_engine';
import { toDate } from './dateHelpers';
import type { BestPerCategory as BestList } from './useTrachNhatSearch';

export interface BestPerCategoryProps {
  best: BestList | null;
  bestOpen: boolean;
  minLevel: DoManh;
  onToggle: () => void;
  onDateSelect: (date: Date) => void;
}

const BestPerCategory: React.FC<BestPerCategoryProps> = ({
  best,
  bestOpen,
  minLevel,
  onToggle,
  onDateSelect,
}) => (
  <div className="mb-4 rounded-xl border border-accent/20 bg-accent/5 overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={bestOpen}
      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
    >
      <span className="flex items-center gap-2 text-sm font-medium text-accent-fg">
        <Star className="w-4 h-4" />
        Gợi ý ngày tốt nhất cho từng việc
      </span>
      {bestOpen ? (
        <ChevronUp className="w-4 h-4 text-accent-fg/70" />
      ) : (
        <ChevronDown className="w-4 h-4 text-accent-fg/70" />
      )}
    </button>

    {bestOpen && best && (
      <div className="border-t border-accent/15 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {best.map(({ cat, label, best: b }) => (
          <div
            key={cat}
            className="rounded-lg bg-paper-rail/60 border border-line px-2.5 py-2 min-w-0"
          >
            <p className="text-[11px] max-md:text-[12px] text-ink-mute truncate" title={label}>
              {label}
            </p>
            {b ? (
              <button
                type="button"
                onClick={() => onDateSelect(toDate(b))}
                className="w-full text-left mt-0.5 group"
              >
                <span className="text-sm font-semibold text-ink group-hover:text-accent-fg transition-colors num-tabular">
                  {formatDMY(toDate(b))}
                </span>
                <span
                  className={`ml-1.5 text-xs font-semibold num-tabular ${DO_MANH_COLOR[b.doManh]}`}
                >
                  {b.diem}đ
                </span>
                <span className="block text-[11px] max-md:text-[12px] text-ink-mute">
                  {b.info.lunarDayName} {b.info.lunarMonthName}
                </span>
              </button>
            ) : (
              <p className="text-[11px] max-md:text-[12px] text-ink-mute mt-0.5">
                Không có ngày đạt mức {DO_MANH_LABEL[minLevel].toLowerCase()}
              </p>
            )}
          </div>
        ))}
      </div>
    )}
  </div>
);

export default BestPerCategory;
