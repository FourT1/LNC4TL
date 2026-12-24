// ============================================================================
// calendar/CalendarLegend.tsx — Chú thích màu dưới lưới lịch
// ============================================================================
import React from 'react';
import type { DayCategory } from '../../core/types';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { categoryColor } from './calendar_helpers';

const CalendarLegend: React.FC = () => (
  <>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
      <span className="flex items-center gap-1 text-rose-700"><i className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-rose-700 via-accent-hover to-rose-600" />Sự kiện</span>
      <span className="flex items-center gap-1 text-purple-700"><i className="w-2.5 h-2.5 rounded-sm bg-purple-600/80" />Ngày lễ</span>
      {(['excellent', 'good', 'neutral', 'caution'] as DayCategory[]).map((cat) => (
        <span key={cat} className="flex items-center gap-1 text-ink-soft">
          <i className={`w-2.5 h-2.5 rounded-sm ${categoryColor[cat]}`} />
          {DAY_CATEGORY_LABEL[cat]}
        </span>
      ))}
    </div>
  </>
);

export default CalendarLegend;
