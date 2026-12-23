// ============================================================================
// daily/FoldRow.tsx — Một mục thu gọn trong thẻ "Xem kỹ hơn" của Hôm Nay
// ============================================================================
import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FoldRow: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-line/70 first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full min-h-[48px] flex items-center justify-between gap-2 text-left text-sm font-semibold text-ink rounded-lg focus-ring"
      >
        {title}
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>
      {open && <div className="pb-4 space-y-2.5 text-sm text-ink-soft leading-relaxed">{children}</div>}
    </div>
  );
};

export default FoldRow;
