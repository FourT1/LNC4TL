import React from 'react';
import { X, RefreshCw, History, Plus } from 'lucide-react';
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

/** Header Đại Sư Tử Vi AI: thông tin lá số + nút Lịch sử / Phiên mới / Luận Tổng Quan / Đóng. */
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
  <div className="px-6 py-3.5 border-b border-slate-700/70 bg-gradient-to-r from-slate-900 via-amber-950/35 to-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-xl shrink-0">
        🧙‍♂️
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-base font-bold text-amber-300 truncate">
            Đại Sư Tử Vi &amp; Phong Thủy Thế Giới — {profile.avatar} {profile.name}
          </h3>
        </div>
        <p className="text-xs text-slate-400 truncate mt-0.5 num-tabular">
          Sinh: {chart.solarDate} ({chart.lunarDate}) • Mệnh chủ: {chart.soul} • Thân chủ:{' '}
          {chart.body} • {chart.fiveElement}
        </p>
      </div>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onToggleHistory}
        disabled={thinking}
        title="Xem lại 5 cuộc hội thoại gần nhất trong 7 ngày"
        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 ${
          showHistoryPanel
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border-slate-700'
        }`}
      >
        <History className="w-3.5 h-3.5" />
        <span>Lịch sử ({recentSessionCount}/5)</span>
      </button>

      <button
        type="button"
        onClick={onStartFreshSession}
        disabled={thinking || isLocked}
        title="Bắt đầu cuộc hội thoại mới"
        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Phiên mới</span>
      </button>

      <button
        type="button"
        onClick={onAutoReading}
        disabled={thinking || isLocked}
        title="Bấm độn & luận giải tổng quan lá số"
        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`} />
        <span>Luận Tổng Quan</span>
      </button>

      <button
        type="button"
        onClick={onClose}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        aria-label="Đóng"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  </div>
);

export default ChatHeader;
