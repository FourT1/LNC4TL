import React, { useLayoutEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { MASTER_QUICK_PROMPTS } from '../../core/ai_chat_service';

/** Chiều cao tối đa của ô nhập (~5 dòng × 24px + đệm); vượt thì cuộn bên trong. */
const TEXTAREA_MAX_HEIGHT = 132;

interface ChatComposerProps {
  question: string;
  thinking: boolean;
  isLocked: boolean;
  onQuestionChange: (value: string) => void;
  /** Gửi câu hỏi; `customPrompt` có giá trị khi bấm gợi ý 1 chạm. */
  onSend: (customPrompt?: string) => void;
}

/** Thanh gợi ý câu hỏi 1 chạm + ô nhập câu hỏi dính đáy (Màn 5B: input 16px chống zoom iOS, safe-area). */
const ChatComposer: React.FC<ChatComposerProps> = ({
  question,
  thinking,
  isLocked,
  onQuestionChange,
  onSend,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Ô nhập tự cao theo nội dung: đo scrollHeight sau mỗi lần đổi chữ, chặn ở TEXTAREA_MAX_HEIGHT.
  // Gửi xong (question rỗng) thì tự về 1 dòng.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > TEXTAREA_MAX_HEIGHT ? 'auto' : 'hidden';
  }, [question]);

  // Placeholder ngắn để không bị cắt chữ cạnh nút Thỉnh Giáo.
  const placeholder = isLocked
    ? 'Phiên trò chuyện đang tạm dừng. Vui lòng quay lại sau...'
    : 'Hỏi Đại Sư về vận mệnh, tài lộc…';

  return (
  <>
    {/* Thanh gợi ý câu hỏi 1 chạm (Quick Prompts) cuộn ngang mượt */}
    <div className="px-3 py-2 bg-paper-rail/90 border-t border-line flex items-center gap-1.5 overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0">
      {MASTER_QUICK_PROMPTS.map((item, idx) => (
        <button
          key={idx}
          type="button"
          disabled={thinking || isLocked}
          onClick={() => onSend(item.prompt)}
          className="min-h-[44px] px-3.5 py-2 rounded-full bg-paper-rail hover:bg-accent/20 text-ink-soft hover:text-accent-fg border border-line/70 hover:border-accent/40 whitespace-nowrap inline-flex items-center transition-all shrink-0 disabled:opacity-50 focus-ring text-[14px] leading-4"
        >
          {item.label}
        </button>
      ))}
    </div>

    {/* Ô nhập câu hỏi dính đáy kèm đệm safe-area-inset-bottom */}
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
      className="px-3 pt-2.5 pb-safe-min bg-paper-rail/95 backdrop-blur-lg border-t border-line flex items-end gap-2 shrink-0"
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={question}
        disabled={isLocked}
        onChange={(e) => onQuestionChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder={placeholder}
        className="input-field flex-1 text-base resize-none py-2 min-h-[44px] disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={thinking || isLocked || !question.trim()}
        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-accent to-accent-hover hover:from-accent-hover hover:to-accent-hover text-accent-on font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shrink-0 disabled:opacity-50 transition-all focus-ring"
      >
        <Send className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>Thỉnh Giáo</span>
      </button>
    </form>
  </>
  );
};

export default ChatComposer;
