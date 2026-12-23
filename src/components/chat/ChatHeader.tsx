import React from 'react';
import { ArrowLeft, X, RefreshCw, History, Plus, ScrollText } from 'lucide-react';
import type { PersonProfile, NatalChart } from '../../core/types';

interface ChatHeaderProps {
  profile: PersonProfile;
  chart: NatalChart;
  thinking: boolean;
  isLocked: boolean;
  showHistoryPanel: boolean;
  recentSessionCount: number;
  onToggleHistory: () => void;
  onStartFreshSession: () => void;
  onAutoReading: () => void;
  onClose: () => void;
}

/** Header Đại Sư Tử Vi AI: thanh 56px có nút ← trên Mobile (5B) + thanh đầy đủ trên Desktop. */
const ChatHeader: React.FC<ChatHeaderProps> = ({
  profile,
  chart,
  thinking,
  isLocked,
  showHistoryPanel,
  recentSessionCount,
  onToggleHistory,
  onStartFreshSession,
  onAutoReading,
  onClose,
}) => (
  <header className="relative z-10 shrink-0 border-b border-line/70 bg-paper-rail/95 backdrop-blur-lg md:backdrop-blur-none md:bg-gradient-to-r md:from-paper-rail md:via-accent/10 md:to-paper-rail">
    <div className="min-h-[56px] px-2.5 md:px-6 pb-2 md:py-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] md:pt-3.5 flex items-center justify-between gap-2 md:gap-3">
      <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
        {/* Nút quay lại ← chỉ hiện trên Mobile (44×44px) */}
        <button
          type="button"
          onClick={onClose}
          className="md:hidden min-w-[44px] min-h-[44px] -ml-0.5 rounded-xl flex items-center justify-center text-ink hover:text-ink hover:bg-paper-sunk/80 transition-colors shrink-0 focus-ring"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
        </button>

        {/* Biểu tượng Đại Sư trên Desktop */}
        <div className="hidden md:flex w-10 h-10 rounded-xl bg-accent/20 border border-accent/50 items-center justify-center shrink-0">
          <ScrollText className="w-5 h-5 text-accent-fg" strokeWidth={1.5} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          {/* Tiêu đề & phụ đề rút gọn cho Mobile */}
          <h3 className="md:hidden text-sm font-bold text-accent-fg truncate py-[0.08em]">
            Đại Sư Tử Vi AI
          </h3>
          <p className="md:hidden text-[11px] max-md:text-[12px] text-ink-soft truncate py-[0.08em]">
            {profile.name} · {chart.fiveElement}
          </p>

          {/* Tiêu đề & phụ đề đầy đủ cho Desktop */}
          <h3 className="hidden md:block text-base font-bold text-accent-fg truncate py-[0.08em]">
            Đại Sư Tử Vi &amp; Phong Thủy Thế Giới — {profile.avatar} {profile.name}
          </h3>
          <p className="hidden md:block text-xs text-ink-soft truncate mt-0.5 num-tabular">
            Sinh: {chart.solarDate} ({chart.lunarDate}) • Mệnh chủ: {chart.soul} • Thân chủ:{' '}
            {chart.body} • {chart.fiveElement}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleHistory}
          disabled={thinking}
          title="Xem lại 5 cuộc hội thoại gần nhất trong 7 ngày"
          aria-label={`Lịch sử hội thoại (${recentSessionCount}/5)`}
          className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 md:px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors focus-ring ${
            showHistoryPanel
              ? 'bg-accent/20 text-accent-fg border-accent/50'
              : 'bg-paper-sunk hover:bg-line text-ink-soft hover:text-accent-fg border-line'
          }`}
        >
          <History
            className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="md:hidden text-[11px] max-md:text-[12px] num-tabular">{recentSessionCount}/5</span>
          <span className="hidden md:inline num-tabular">Lịch sử ({recentSessionCount}/5)</span>
        </button>

        <button
          type="button"
          onClick={onStartFreshSession}
          disabled={thinking || isLocked}
          title="Bắt đầu cuộc hội thoại mới"
          aria-label="Bắt đầu phiên hội thoại mới"
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 md:px-3 py-1.5 rounded-lg bg-paper-sunk hover:bg-line text-ink-soft hover:text-accent-fg border border-line text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors focus-ring"
        >
          <Plus
            className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="hidden md:inline">Phiên mới</span>
        </button>

        <button
          type="button"
          onClick={onAutoReading}
          disabled={thinking || isLocked}
          title="Bấm độn & luận giải tổng quan lá số"
          className="hidden md:inline-flex px-3 py-1.5 rounded-lg bg-paper-sunk hover:bg-line text-ink-soft hover:text-accent-fg border border-line text-xs font-semibold items-center gap-1.5 disabled:opacity-50 transition-colors focus-ring"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>Luận Tổng Quan</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="hidden md:inline-flex p-1.5 rounded-lg text-ink-soft hover:text-ink hover:bg-paper-sunk transition-colors focus-ring"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" strokeWidth={1.5} />
        </button>
      </div>
    </div>

    {/* Thanh phụ trên Mobile: thông tin Mệnh ngắn + nút Luận Tổng Quan gọn */}
    <div className="md:hidden px-3 py-1.5 border-t border-line/80 bg-paper/60 flex items-center justify-between gap-2">
      <p className="text-[11px] max-md:text-[12px] text-ink-soft truncate py-[0.08em] min-w-0 num-tabular">
        {chart.solarDate} · Mệnh {chart.soul}
      </p>
      <button
        type="button"
        onClick={onAutoReading}
        disabled={thinking || isLocked}
        className="min-h-[44px] px-3 py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent-fg border border-accent/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 transition-colors focus-ring"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span>Luận Tổng Quan</span>
      </button>
    </div>
  </header>
);

export default ChatHeader;
