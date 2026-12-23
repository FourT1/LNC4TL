// ============================================================================
// daily/DayInfoCard.tsx — Trực, Sao, Hoàng/Hắc Đạo và điểm ngày kèm phân tích
// ============================================================================
import React from 'react';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { DailyHoroscope, DayScore, LunarDateInfo, PersonProfile } from '../../core/types';
import DayMascotCorner, { DAY_MASCOT_CORNER_PAD } from '../theme/DayMascotCorner';
import type { useHorizontalSwipe } from '../shared/useHorizontalSwipe';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { categoryBadgeClass, getKeySummary } from './daily_helpers';

interface DayInfoCardProps {
  date: Date;
  lunarInfo: LunarDateInfo;
  dayScore: DayScore | null;
  horoscope: DailyHoroscope | null;
  activeProfile: PersonProfile | null;
  /** Hồ sơ đủ ngày giờ sinh để dựng lá số */
  canRenderNatal: boolean;
  scoreDetailOpen: boolean;
  onToggleScoreDetail: () => void;
  daySwipe: ReturnType<typeof useHorizontalSwipe>;
}

const DayInfoCard: React.FC<DayInfoCardProps> = ({
  date,
  lunarInfo,
  dayScore,
  horoscope,
  activeProfile,
  canRenderNatal,
  scoreDetailOpen,
  onToggleScoreDetail,
  daySwipe,
}) => (
  <div {...daySwipe} className="card-glass max-md:rounded-[16px] max-md:p-3.5 max-md:relative max-md:overflow-hidden">
    <DayMascotCorner info={lunarInfo} date={date} gender={activeProfile?.gender} />
    <h3 className={`text-[16px] md:text-base font-bold text-ink mb-2 md:mb-3 flex items-center gap-2 ${DAY_MASCOT_CORNER_PAD}`}>
      <Sparkles className="w-4 h-4 text-accent-fg shrink-0" strokeWidth={1.5} />
      Thông Tin Ngày
    </h3>
    <div className={`flex flex-wrap gap-1.5 md:gap-2 mb-2.5 md:mb-3 ${DAY_MASCOT_CORNER_PAD}`}>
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
        <p className="text-[14px] md:text-sm text-ink-soft mt-1.5 leading-relaxed">
          {dayScore.summary}
        </p>
        {/* Lưu Nhật gộp vào đây trên mobile (thẻ riêng ẩn khi đã đủ lá số) */}
        {activeProfile && canRenderNatal && (
          <p className="md:hidden mt-1.5 text-[13px] max-md:text-[14px] text-accent-fg/90 leading-relaxed">
            {activeProfile.avatar} Lưu Nhật: {getKeySummary(horoscope).join(' · ')}
          </p>
        )}
        {dayScore.details.length > 0 && (
          <button
            type="button"
            onClick={onToggleScoreDetail}
            aria-expanded={scoreDetailOpen}
            className="md:hidden min-h-[44px] text-sm text-ink-soft hover:text-accent-fg inline-flex items-center gap-0.5 focus-ring rounded"
          >
            {scoreDetailOpen ? <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />}
            Chi tiết điểm ({dayScore.details.length})
          </button>
        )}
        {dayScore.details.length > 0 && (
          <ul className={`mt-1.5 space-y-0.5 ${scoreDetailOpen ? '' : 'max-md:hidden'}`}>
            {dayScore.details.map((detail, idx) => (
              <li key={idx} className="text-xs max-md:text-[14px] text-ink-soft md:text-ink-mute leading-relaxed">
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
