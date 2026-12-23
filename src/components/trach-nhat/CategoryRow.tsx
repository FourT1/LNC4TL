// ============================================================================
// trach-nhat/CategoryRow.tsx — Hàng việc vuốt ngang trên đầu màn (điện thoại):
// chạm một việc là chuyển hẳn sang việc đó; chọn nhiều việc nằm trong Bộ lọc
// ============================================================================
import React, { useEffect, useRef } from 'react';
import { CATEGORY_GROUPS } from '../../core/trach_nhat';
import type { ViecCategory } from '../../core/trach_nhat';
import { CATEGORY_SHORT } from './constants';

interface CategoryRowProps {
  cats: ViecCategory[];
  onSelect: (cat: ViecCategory) => void;
}

const CategoryRow: React.FC<CategoryRowProps> = ({ cats, onSelect }) => {
  const rowRef = useRef<HTMLDivElement>(null);

  // Việc vừa chọn nằm khuất một phần thì cuộn hàng cho hiện hết
  useEffect(() => {
    rowRef.current
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [cats]);

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label="Việc cần làm"
      className="flex gap-2 overflow-x-auto no-scrollbar px-3 pb-2.5"
    >
      {CATEGORY_GROUPS.map(({ cat, icon }) => {
        const active = cats.includes(cat);
        return (
          <button
            key={cat}
            type="button"
            onClick={() => onSelect(cat)}
            aria-pressed={active}
            className={`shrink-0 min-h-[44px] px-3.5 rounded-full border text-sm font-semibold inline-flex items-center gap-1.5 focus-ring ${
              active ? 'bg-accent/15 border-accent/60 text-accent-fg' : 'bg-paper-card/90 border-line text-ink'
            }`}
          >
            <span aria-hidden="true">{icon}</span>
            {CATEGORY_SHORT[cat]}
          </button>
        );
      })}
    </div>
  );
};

export default CategoryRow;
