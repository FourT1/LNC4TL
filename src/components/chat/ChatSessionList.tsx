import React from 'react';
import type { AiChatSession } from '../../core/types';
import { formatSessionTime } from './chat_utils';

interface ChatSessionListProps {
  sessions: AiChatSession[];
  activeSessionId: string;
  onSelect: (sess: AiChatSession) => void;
  onClose: () => void;
}

/** Bảng "5 cuộc hội thoại gần nhất (lưu trong 7 ngày)". */
const ChatSessionList: React.FC<ChatSessionListProps> = ({
  sessions,
  activeSessionId,
  onSelect,
  onClose,
}) => (
  <div className="mx-6 mt-3 p-3.5 rounded-xl bg-slate-950/85 border border-amber-500/35 space-y-2 shrink-0">
    <div className="flex items-center justify-between text-xs">
      <span className="font-bold text-amber-300">
        5 cuộc hội thoại gần nhất (lưu trong 7 ngày)
      </span>
      <button
        type="button"
        onClick={onClose}
        className="text-slate-400 hover:text-slate-200"
      >
        Đóng
      </button>
    </div>
    {sessions.length === 0 ? (
      <p className="text-xs text-slate-400">
        Chưa có cuộc hội thoại nào được lưu trong 7 ngày qua.
      </p>
    ) : (
      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
        {sessions.map((sess) => {
          const isCurrent = sess.id === activeSessionId;
          return (
            <button
              key={sess.id}
              type="button"
              onClick={() => onSelect(sess)}
              className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                isCurrent
                  ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
            >
              <span className="text-xs font-medium truncate">{sess.title}</span>
              <span className="text-[11px] text-slate-400 shrink-0 num-tabular">
                {formatSessionTime(sess.updatedAt)}
              </span>
            </button>
          );
        })}
      </div>
    )}
  </div>
);

export default ChatSessionList;
