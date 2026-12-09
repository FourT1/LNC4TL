import React from 'react';
import { Send } from 'lucide-react';
import { MASTER_QUICK_PROMPTS } from '../../core/ai_chat_service';

interface ChatComposerProps {
  profileName: string;
  question: string;
  thinking: boolean;
  isLocked: boolean;
  onQuestionChange: (value: string) => void;
  /** Gửi câu hỏi; `customPrompt` có giá trị khi bấm gợi ý 1 chạm. */
  onSend: (customPrompt?: string) => void;
}

/** Thanh gợi ý câu hỏi 1 chạm + ô nhập câu hỏi (Enter để gửi, Shift+Enter xuống dòng). */
const ChatComposer: React.FC<ChatComposerProps> = ({
  profileName,
  question,
  thinking,
  isLocked,
  onQuestionChange,
  onSend,
}) => (
  <>
    {/* Thanh gợi ý câu hỏi 1 chạm (Quick Prompts) */}
    <div className="px-6 py-2.5 bg-slate-950/60 border-t border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
      {MASTER_QUICK_PROMPTS.map((item, idx) => (
        <button
          key={idx}
          type="button"
          disabled={thinking || isLocked}
          onClick={() => onSend(item.prompt)}
          className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-slate-700/70 hover:border-amber-500/40 text-xs whitespace-nowrap transition-all disabled:opacity-50"
        >
          {item.label}
        </button>
      ))}
    </div>

    {/* Ô nhập câu hỏi */}
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
      className="p-4 bg-slate-950/90 border-t border-slate-800 flex items-end gap-2.5 shrink-0"
    >
      <textarea
        rows={2}
        value={question}
        disabled={isLocked}
        onChange={(e) => onQuestionChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder={
          isLocked
            ? 'Phiên trò chuyện đang tạm dừng. Vui lòng quay lại sau...'
            : `Hỏi Đại Sư Tử Vi về vận mệnh, tài lộc, phong thủy của ${profileName}... (Enter để gửi)`
        }
        className="input-field flex-1 text-sm resize-none py-2 disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={thinking || isLocked || !question.trim()}
        className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg disabled:opacity-50 transition-all"
      >
        <Send className="w-4 h-4" />
        <span>Thỉnh Giáo</span>
      </button>
    </form>
  </>
);

export default ChatComposer;
