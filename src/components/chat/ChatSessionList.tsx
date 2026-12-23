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
  <div className="mx-6 mt-3 p-3.5 rounded-xl bg-paper-rail/85 border border-accent/35 space-y-2 shrink-0">
    <div className="flex items-center justify-between text-xs">
      <span className="font-bold text-accent-fg">
        5 cuộc hội thoại gần nhất (lưu trong 7 ngày)
      </span>
      <button
        type="button"
        onClick={onClose}
        className="text-ink-soft hover:text-ink"
      >
        Đóng
      </button>
    </div>
    {sessions.length === 0 ? (
      <p className="text-xs text-ink-soft">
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
                  ? 'bg-accent/15 border-accent/60 text-accent-fg'
                  : 'bg-paper-rail/90 hover:bg-paper-sunk border-line text-ink'
              }`}
            >
              <span className="text-xs font-medium truncate">{sess.title}</span>
              <span className="text-[11px] max-md:text-[12px] text-ink-soft shrink-0 num-tabular">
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
