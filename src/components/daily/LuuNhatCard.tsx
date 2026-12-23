// ============================================================================
// daily/LuuNhatCard.tsx — Thẻ sao Lưu Nhật cá nhân, hoặc lời mời hoàn thiện hồ sơ khi thiếu giờ sinh
// ============================================================================
import React from 'react';
import type { DailyHoroscope, DayScore, PersonProfile } from '../../core/types';
import { DAY_CATEGORY_LABEL } from '../../core/day_labels';
import { categoryBadgeClass, getKeySummary } from './daily_helpers';

interface LuuNhatCardProps {
  activeProfile: PersonProfile;
  /** Hồ sơ đủ ngày giờ sinh để dựng lá số */
  canRenderNatal: boolean;
  dayScore: DayScore | null;
  horoscope: DailyHoroscope | null;
  /** Mở popup nhập ngày giờ sinh (không truyền → ẩn nút) */
  onCompleteProfile?: () => void;
}

const LuuNhatCard: React.FC<LuuNhatCardProps> = ({
  activeProfile,
  canRenderNatal,
  dayScore,
  horoscope,
  onCompleteProfile,
}) => (
  <div className={`card-glass max-md:rounded-[16px] max-md:p-3.5 border-accent/25 glow-gold ${canRenderNatal ? 'max-md:hidden' : ''}`}>
    <div className="flex items-center justify-between gap-2 mb-2">
      <h4 className="text-sm font-bold text-accent-fg truncate py-[0.08em]">
        {activeProfile.avatar} Lưu Nhật của {activeProfile.name}
      </h4>
      {dayScore && (
        <span
          className={`text-xs num-tabular shrink-0 ${categoryBadgeClass[dayScore.category]}`}
        >
          {dayScore.overall}đ — {DAY_CATEGORY_LABEL[dayScore.category]}
        </span>
      )}
    </div>

    {canRenderNatal ? (
      <div className="space-y-1">
        {getKeySummary(horoscope).map((s, i) => (
          <p key={i} className="text-sm text-ink-soft leading-relaxed">
            • {s}
          </p>
        ))}
      </div>
    ) : (
      <div className="space-y-2">
        <p className="text-xs text-ink-soft leading-relaxed">
          Nhập đầy đủ ngày sinh và giờ sinh Âm lịch để cá nhân hoá sao Lưu Nhật theo lá
          số Tử Vi của bạn.
        </p>
        {onCompleteProfile && (
          <button
            type="button"
            onClick={onCompleteProfile}
            className="btn-primary min-h-[44px] md:min-h-0 inline-flex items-center justify-center text-xs py-1.5 px-3 focus-ring"
          >
            Hoàn thiện hồ sơ ngày giờ sinh
          </button>
        )}
      </div>
    )}
  </div>
);

export default LuuNhatCard;
