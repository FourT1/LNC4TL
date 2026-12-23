// ============================================================================
// daily/DailyAiReadingPanel.tsx — Thẻ Luận Giải Nhật Vận AI trên Windows (mặc định thu gọn) và phần nội dung dùng chung
// ============================================================================
import React from 'react';
import { ChevronDown, ChevronUp, MessageSquare, RefreshCw, Sparkles } from 'lucide-react';
import type { DailyAiReadingResult } from '../../data/natal_ai_readings';
import { formatDateVN } from './daily_helpers';

interface DailyAiReadingPanelProps {
  currentDate: Date;
  dailyAi: DailyAiReadingResult;
  aiExpanded: boolean;
  upgradingAi: boolean;
  onToggleExpanded: () => void;
  onUpgrade: () => void;
  onOpenMasterChat: () => void;
}

/** Nội dung luận giải, dùng cả ở mục thu gọn của Hôm Nay (điện thoại) */
export const DailyAiReadingBody: React.FC<{ dailyAi: DailyAiReadingResult }> = ({ dailyAi }) => (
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
      <p className="text-xs max-md:text-[14px] text-accent-fg/90 font-medium">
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
      <p className="text-xs max-md:text-[14px] text-accent-fg/90 pt-1.5 border-t border-line">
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

const DailyAiReadingPanel: React.FC<DailyAiReadingPanelProps> = ({
  currentDate,
  dailyAi,
  aiExpanded,
  upgradingAi,
  onToggleExpanded,
  onUpgrade,
  onOpenMasterChat,
}) => (
  <div className="card-glass max-md:rounded-[16px] max-md:p-3.5 border-accent/30 glow-gold space-y-4">
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 ${
        aiExpanded ? 'pb-3 border-b border-line/50' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <Sparkles className="w-4 h-4 md:w-5 md:h-5 text-accent-fg shrink-0" strokeWidth={1.5} />
        {/* Mobile: tiêu đề ngắn (ngày đã có ở thanh ngày phía trên) */}
        <h3 className="text-[15px] md:text-base font-bold text-accent-fg num-tabular">
          <span className="md:hidden">Luận giải AI</span>
          <span className="hidden md:inline">Luận Giải Nhật Vận AI — {formatDateVN(currentDate)}</span>
        </h3>
      </div>
      <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
        <span className="badge-gold hidden sm:inline-flex">Ngày {dailyAi.dayCanChi}</span>
        <button
          type="button"
          onClick={onUpgrade}
          disabled={upgradingAi}
          className="min-h-[44px] sm:min-h-0 px-2 sm:px-2.5 py-2 sm:py-1 rounded-lg bg-paper-sunk hover:bg-line border border-line text-ink hover:text-accent-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 focus-ring"
          title="Bấm độn sâu qua AI Gateway cho ngày đang xem"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${upgradingAi ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
          />
          <span className="truncate py-[0.08em]">
            {upgradingAi ? 'Đang độn…' : <>Luận sâu<span className="hidden sm:inline"> AI</span></>}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenMasterChat}
          className="min-h-[44px] sm:min-h-0 px-2 sm:px-2.5 py-2 sm:py-1 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/40 text-accent-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-ring"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
          <span className="truncate py-[0.08em]">Hỏi Đại Sư<span className="hidden sm:inline"> Tử Vi AI</span></span>
        </button>
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={aiExpanded}
          className="min-h-[44px] sm:min-h-0 px-2.5 py-2 sm:py-1 rounded-lg bg-paper-sunk hover:bg-line border border-line text-ink-soft text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors focus-ring"
        >
          {aiExpanded ? (
            <>
              <ChevronUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.5} />
              <span>Thu gọn</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.5} />
              <span>Xem<span className="hidden sm:inline"> luận giải</span></span>
            </>
          )}
        </button>
      </div>
    </div>

    {aiExpanded && (
      <DailyAiReadingBody dailyAi={dailyAi} />
    )}
  </div>
);

export default DailyAiReadingPanel;
