// ============================================================================
// trach-nhat/CategoryPicker.tsx — Bước 1: chọn một hoặc nhiều nhóm việc
// ============================================================================
import React from 'react';
import { CATEGORY_GROUPS } from '../../core/trach_nhat_engine';
import type { ViecCategory } from '../../core/trach_nhat_engine';
import { CATEGORY_SHORT } from './constants';

export interface CategoryPickerProps {
  cats: ViecCategory[];
  onToggle: (cat: ViecCategory) => void;
}

const CategoryPicker: React.FC<CategoryPickerProps> = ({ cats, onToggle }) => (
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
            onClick={() => onToggle(g.cat)}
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
);

export default CategoryPicker;
