// ============================================================================
// daily/DailyAiReadingBody.tsx — Nội dung luận giải AI trong mục thu gọn của Hôm Nay
// ============================================================================
import React from 'react';
import type { DailyAiReadingResult } from '../../data/natal_ai_readings';

const DailyAiReadingBody: React.FC<{ dailyAi: DailyAiReadingResult }> = ({ dailyAi }) => (
  <>
    {/* Khí vận chung của ngày */}
    <div className="card-subtle">
      <p className="text-sm text-ink leading-relaxed">
        🔮 <strong className="text-accent-fg">Tổng quan khí vận:</strong>{' '}
        {dailyAi.overallEnergy}
      </p>
    </div>

    {/* Thẻ Nhật Vận cá nhân 1 người */}
    <div className="card-subtle border-accent/30 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-accent-fg flex items-center gap-1.5 min-w-0">
          <span>{dailyAi.reading.avatar}</span>
          <span className="truncate py-[0.08em]">Nhật vận của {dailyAi.reading.name}</span>
        </h4>
        <span className="badge-gold num-tabular shrink-0">{dailyAi.reading.score}/100đ</span>
      </div>
      <p className="text-accent-fg/90 font-medium text-[14px] leading-4">
        • {dailyAi.reading.menhSummary}
      </p>
      <p className="text-sm text-ink leading-relaxed">
        💼 <strong className="text-ink">Công việc &amp; Tài chính:</strong>{' '}
        {dailyAi.reading.workFinance}
      </p>
      <p className="text-sm text-ink-soft leading-relaxed">
        🌿 <strong className="text-ink">Cảm xúc &amp; Sức khỏe:</strong>{' '}
        {dailyAi.reading.emotionHealth}
      </p>
      <p className="text-accent-fg/90 pt-1.5 border-t border-line text-[14px] leading-4">
        💡 {dailyAi.reading.actionTip}
      </p>
    </div>

    {/* Lời khuyên cá nhân trong ngày */}
    {dailyAi.personalAdvice && (
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-accent/10 via-paper-rail to-accent/10 border border-accent/30">
        <p className="text-sm text-accent-fg leading-relaxed">
          🧭 <strong className="text-accent-fg">Lời khuyên hành động trong ngày:</strong>{' '}
          {dailyAi.personalAdvice}
        </p>
      </div>
    )}
  </>
);

export default DailyAiReadingBody;
