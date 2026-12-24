// ============================================================================
// calendar/CalendarLegend.tsx — Chú thích màu dưới lưới lịch (mobile một hàng gọn, desktop hai hàng)
// ============================================================================
import React from 'react';
import type { DayCategory } from '../../core/types';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { categoryColor } from './calendar_helpers';

const CalendarLegend: React.FC = () => (
  <>
    <div className="md:hidden mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
      <span className="flex items-center gap-1 text-rose-700"><i className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-rose-700 via-accent-hover to-rose-600" />Sự kiện</span>
      <span className="flex items-center gap-1 text-purple-700"><i className="w-2.5 h-2.5 rounded-sm bg-purple-600/80" />Ngày lễ</span>
      {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
        <span key={cat} className="flex items-center gap-1 text-ink-soft">
          <i className={`w-2.5 h-2.5 rounded-sm ${categoryColor[cat]}`} />
          {DAY_CATEGORY_LABEL[cat]}
        </span>
      ))}
    </div>
    <div className="hidden md:block mt-3 space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-x-4 md:gap-x-6 gap-y-1.5 md:gap-y-2">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-rose-700 via-accent-hover to-rose-600 border border-accent shadow-sm shrink-0" />
          <span className="text-xs md:text-sm font-medium text-rose-700">
            💖 Sự kiện cá nhân (Hồng Golden)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 rounded bg-purple-600/80 border border-purple-600 shadow-sm shrink-0" />
          <span className="text-xs md:text-sm font-medium text-purple-700">
            🪷 Ngày lễ Việt Nam
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3.5 md:gap-x-4 gap-y-1.5 md:gap-y-2">
        {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
          <div key={cat} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded shrink-0 ${categoryColor[cat]}`} />
            <span className="text-xs md:text-sm text-ink-soft">{DAY_CATEGORY_LABEL[cat]}</span>
          </div>
        ))}
      </div>
    </div>
  </>
);

export default CalendarLegend;
