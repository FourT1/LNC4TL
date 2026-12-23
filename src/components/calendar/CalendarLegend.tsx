// ============================================================================
// calendar/CalendarLegend.tsx — Chú thích dưới lưới lịch: 2 mức điểm đáng chú ý,
// dấu sự kiện và ngày lễ (vẽ đúng như trong ô ngày)
// ============================================================================
import React from 'react';

const CalendarLegend: React.FC = () => (
  <div className="mt-2 md:mt-3 max-md:w-fit max-md:mx-auto max-md:px-3 max-md:py-1 max-md:rounded-full max-md:bg-paper-card/90 flex flex-wrap items-center justify-center gap-x-4 md:gap-x-6 gap-y-1 text-[12px] md:text-sm text-ink-soft">
    <span className="inline-flex items-center gap-1.5">
      <i className="w-3 h-3 rounded-[3px] border cal-excellent" aria-hidden="true" />
      Đại Cát
    </span>
    <span className="inline-flex items-center gap-1.5">
      <i className="w-3 h-3 rounded-[3px] border cal-caution" aria-hidden="true" />
      Cần Tránh
    </span>
    <span className="inline-flex items-center gap-1.5">
      <i className="w-2 h-2 rounded-full bg-rose-600" aria-hidden="true" />
      Sự kiện
    </span>
    <span className="inline-flex items-center gap-1.5">
      <i
        className="px-1.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-semibold not-italic num-tabular"
        aria-hidden="true"
      >
        15
      </i>
      Ngày lễ
    </span>
  </div>
);

export default CalendarLegend;
