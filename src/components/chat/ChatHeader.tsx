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
  <header className="relative z-10 shrink-0 border-b border-slate-700/70 bg-obsidian-rail/95 backdrop-blur-lg md:backdrop-blur-none md:bg-gradient-to-r md:from-slate-900 md:via-amber-950/35 md:to-slate-900">
    <div className="min-h-[56px] px-2.5 md:px-6 pb-2 md:py-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] md:pt-3.5 flex items-center justify-between gap-2 md:gap-3">
      <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
        {/* Nút quay lại ← chỉ hiện trên Mobile (44×44px) */}
        <button
          type="button"
          onClick={onClose}
          className="md:hidden min-w-[44px] min-h-[44px] -ml-0.5 rounded-xl flex items-center justify-center text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors shrink-0 focus-ring"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
        </button>

        {/* Biểu tượng Đại Sư trên Desktop */}
        <div className="hidden md:flex w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 items-center justify-center shrink-0">
          <ScrollText className="w-5 h-5 text-amber-300" strokeWidth={1.5} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          {/* Tiêu đề & phụ đề rút gọn cho Mobile */}
          <h3 className="md:hidden text-sm font-bold text-amber-300 truncate py-[0.08em]">
            Đại Sư Tử Vi AI
          </h3>
          <p className="md:hidden text-[11px] text-slate-400 truncate py-[0.08em]">
            {profile.name} · {chart.fiveElement}
          </p>

          {/* Tiêu đề & phụ đề đầy đủ cho Desktop */}
          <h3 className="hidden md:block text-base font-bold text-amber-300 truncate py-[0.08em]">
            Đại Sư Tử Vi &amp; Phong Thủy Thế Giới — {profile.avatar} {profile.name}
          </h3>
          <p className="hidden md:block text-xs text-slate-400 truncate mt-0.5 num-tabular">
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
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border-slate-700'
          }`}
        >
          <History
            className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="md:hidden text-[11px] num-tabular">{recentSessionCount}/5</span>
          <span className="hidden md:inline num-tabular">Lịch sử ({recentSessionCount}/5)</span>
        </button>

        <button
          type="button"
          onClick={onStartFreshSession}
          disabled={thinking || isLocked}
          title="Bắt đầu cuộc hội thoại mới"
          aria-label="Bắt đầu phiên hội thoại mới"
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 md:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors focus-ring"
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
          className="hidden md:inline-flex px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold items-center gap-1.5 disabled:opacity-50 transition-colors focus-ring"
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
          className="hidden md:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-ring"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" strokeWidth={1.5} />
        </button>
      </div>
    </div>

    {/* Thanh phụ trên Mobile: thông tin Mệnh ngắn + nút Luận Tổng Quan gọn */}
    <div className="md:hidden px-3 py-1.5 border-t border-slate-800/80 bg-obsidian-canvas/60 flex items-center justify-between gap-2">
      <p className="text-[11px] text-slate-400 truncate py-[0.08em] min-w-0 num-tabular">
        {chart.solarDate} · Mệnh {chart.soul}
      </p>
      <button
        type="button"
        onClick={onAutoReading}
        disabled={thinking || isLocked}
        className="min-h-[44px] px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 transition-colors focus-ring"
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
