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
      <h3 className="font-semibold text-[14px] normal-case tracking-normal text-ink leading-4">Nhóm việc
      </h3>
      <span className="text-ink-mute text-[12px]">{cats.length} đã chọn</span>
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
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left font-medium transition-colors text-[14px] leading-4 ${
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
    <p className="text-ink-mute mt-2 leading-relaxed text-[12px]">
      Chọn nhiều nhóm = cần ngày hợp cho tất cả các việc đã chọn.
    </p>
  </div>
);

export default CategoryPicker;
