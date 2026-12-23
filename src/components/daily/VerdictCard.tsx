// ============================================================================
// daily/VerdictCard.tsx — Kết luận của ngày: điểm, nhãn, câu khuyên, yếu tố ảnh hưởng
// nhiều nhất, Nên / Tránh (điện thoại)
// ============================================================================
import React from 'react';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { strongestFactor } from '../../core/trach_cat_engine';
import type { DayScore, LunarDateInfo } from '../../core/types';
import type { useHorizontalSwipe } from '../shared/useHorizontalSwipe';
import DayMascotCorner, { DAY_MASCOT_CORNER_PAD } from '../theme/DayMascotCorner';
import NenTranhRows from './NenTranhRows';

interface VerdictCardProps {
  date: Date;
  info: LunarDateInfo;
  dayScore: DayScore | null;
  mascotGender?: '男' | '女' | null;
  swipe: ReturnType<typeof useHorizontalSwipe>;
}

const VerdictCard: React.FC<VerdictCardProps> = ({ date, info, dayScore, mascotGender, swipe }) => {
  const factor = dayScore && strongestFactor(dayScore);
  return (
    <section
      {...swipe}
      aria-label="Kết luận của ngày"
      className="card max-md:rounded-[16px] max-md:p-4 relative overflow-hidden space-y-3"
    >
      <DayMascotCorner info={info} date={date} gender={mascotGender} />
      {dayScore && (
        <div className={DAY_MASCOT_CORNER_PAD}>
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="text-[44px] leading-none font-bold text-ink num-tabular">
              {dayScore.overall}
              <span className="text-sm font-medium text-ink-soft">/100</span>
            </span>
            <span className="text-lg font-bold text-ink">{DAY_CATEGORY_LABEL[dayScore.category]}</span>
          </p>
          <p className="mt-2 text-sm text-ink leading-relaxed">{dayScore.advice}</p>
        </div>
      )}
      {factor && (
        <p className="text-sm text-ink-soft">
          Kéo điểm {factor.impact < 0 ? 'xuống' : 'lên'} nhiều nhất:{' '}
          <span className="font-semibold text-ink">{factor.label}</span>
        </p>
      )}
      <NenTranhRows info={info} />
    </section>
  );
};

export default VerdictCard;
