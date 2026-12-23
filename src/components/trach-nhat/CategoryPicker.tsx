// ============================================================================
// trach-nhat/CategoryPicker.tsx — Bước 1: chọn một hoặc nhiều nhóm việc
// ============================================================================
import React from 'react';
import { CATEGORY_GROUPS } from '../../core/trach_nhat';
import type { ViecCategory } from '../../core/trach_nhat';
import { CATEGORY_SHORT } from './constants';

export interface CategoryPickerProps {
  cats: ViecCategory[];
  onToggle: (cat: ViecCategory) => void;
}

const CategoryPicker: React.FC<CategoryPickerProps> = ({ cats, onToggle }) => (
  <div>
    <div className="flex items-center justify-between mb-2">
      <h3 className="text-xs max-md:text-[14px] font-semibold uppercase max-md:normal-case tracking-wide max-md:tracking-normal text-ink-soft max-md:text-ink">
        <span className="max-md:hidden">1. </span>Nhóm việc
      </h3>
      <span className="text-[11px] max-md:text-[12px] text-ink-mute">{cats.length} đã chọn</span>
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
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs max-md:text-[14px] font-medium transition-colors ${
              active
                ? 'bg-accent/15 border-accent/50 text-accent-fg'
                : 'bg-paper-rail/60 border-line/60 text-ink-soft hover:border-line-strong hover:text-ink'
            }`}
          >
            <span className="text-base leading-none shrink-0">{g.icon}</span>
            <span className="truncate">{CATEGORY_SHORT[g.cat]}</span>
          </button>
        );
      })}
    </div>
    <p className="text-[11px] max-md:text-[12px] text-ink-mute mt-2 leading-relaxed">
      Chọn nhiều nhóm = cần ngày hợp cho tất cả các việc đã chọn.
    </p>
  </div>
);

export default CategoryPicker;
