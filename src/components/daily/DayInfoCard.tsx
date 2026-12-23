// ============================================================================
// daily/DayInfoCard.tsx — Trực, Sao, Hoàng/Hắc Đạo và điểm ngày kèm phân tích, trên Windows
// ============================================================================
import React from 'react';
import { Sparkles } from 'lucide-react';
import type { DayScore, LunarDateInfo, PersonProfile } from '../../core/types';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { categoryBadgeClass } from './daily_helpers';

interface DayInfoCardProps {
  lunarInfo: LunarDateInfo;
  dayScore: DayScore | null;
  activeProfile: PersonProfile | null;
}

const DayInfoCard: React.FC<DayInfoCardProps> = ({
  lunarInfo,
  dayScore,
  activeProfile,
}) => (
  <div className="card-glass">
    <h3 className="text-base font-bold text-ink mb-2 md:mb-3 flex items-center gap-2">
      <Sparkles className="w-4 h-4 text-accent-fg shrink-0" strokeWidth={1.5} />
      Thông Tin Ngày
    </h3>
    <div className="flex flex-wrap gap-1.5 md:gap-2 mb-2.5 md:mb-3">
      <span className="badge-gold">Trực: {lunarInfo.zhi}</span>
      <span className="badge-sky">Sao: {lunarInfo.xiu}</span>
      <span className={lunarInfo.isHuangDao ? 'badge-emerald' : 'badge-red'}>
        {lunarInfo.isHuangDao ? '✦ Hoàng Đạo' : '✧ Hắc Đạo'}
      </span>
      {dayScore && (
        <span className={`${categoryBadgeClass[dayScore.category]} num-tabular`}>
          {DAY_CATEGORY_LABEL[dayScore.category]} — {dayScore.overall}đ
        </span>
      )}
    </div>

    {dayScore && (
      <div className="mb-1">
        <div className="flex items-center justify-between gap-2 text-sm mb-1">
          <span className="text-ink-soft min-w-0 truncate py-[0.08em]">
            {activeProfile?.name ? `Điểm ngày của ${activeProfile.name}` : 'Điểm ngày cá nhân'}
          </span>
          <span className="text-ink font-bold num-tabular shrink-0">
            {dayScore.overall}/100
          </span>
        </div>
        <div className="w-full h-2 bg-paper-sunk rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              dayScore.category === 'excellent'
                ? 'bg-emerald-700'
                : dayScore.category === 'good'
                ? 'bg-sky-700'
                : dayScore.category === 'neutral'
                ? 'bg-line-strong'
                : 'bg-red-700'
            }`}
            style={{ width: `${dayScore.overall}%` }}
          />
        </div>
        <p className="text-sm text-ink-soft mt-1.5">
          {dayScore.summary}
        </p>
        {dayScore.details.length > 0 && (
          <ul className="mt-1.5 space-y-0.5">
            {dayScore.details.map((detail, idx) => (
              <li key={idx} className="text-xs text-ink-soft md:text-ink-mute leading-relaxed">
                • {detail}
              </li>
            ))}
          </ul>
        )}
      </div>
    )}
  </div>
);

export default DayInfoCard;
