// ============================================================================
// daily/DayBar.tsx — Thanh ngày đầu màn Hôm Nay: vuốt ngang để đổi ngày
// ============================================================================
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';
import { formatLunarShort } from '../../core/date_utils';
import type { useHorizontalSwipe } from '../shared/useHorizontalSwipe';
import { formatDateVN } from './daily_helpers';

interface DayBarProps {
  date: Date;
  info: LunarDateInfo | null;
  isToday: boolean;
  swipe: ReturnType<typeof useHorizontalSwipe>;
}

const DayBar: React.FC<DayBarProps> = ({ date, info, isToday, swipe }) => (
  <div
    {...swipe}
    className={`rounded-[16px] border px-2 py-2 flex items-center gap-2 ${
      isToday ? 'border-accent/70 bg-accent/15' : 'border-line bg-paper-card/80'
    }`}
  >
    <ChevronLeft className="w-4 h-4 text-ink-soft shrink-0" strokeWidth={1.5} aria-hidden="true" />
    <div className="min-w-0 flex-1 text-center">
      <h2 className={`text-base font-bold num-tabular ${isToday ? 'text-accent-fg' : 'text-ink'}`}>
        {formatDateVN(date)}
      </h2>
      {info && (
        <p className="text-xs text-ink-soft num-tabular">
          Âm lịch {formatLunarShort(info.lunarDay, info.lunarMonth, info.isLeapMonth)} · {info.dayCanChi} ·{' '}
          {info.yearCanChi}
          {info.jieQi && ` · ${info.jieQi}`}
        </p>
      )}
    </div>
    <ChevronRight className="w-4 h-4 text-ink-soft shrink-0" strokeWidth={1.5} aria-hidden="true" />
  </div>
);

export default DayBar;
