import React, { useLayoutEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { MASTER_QUICK_PROMPTS } from '../../core/ai_chat_service';
import { useIsMobileViewport } from '../theme/useThemeAssets';

/** Chiều cao tối đa của ô nhập (~5 dòng × 24px + đệm); vượt thì cuộn bên trong. */
const TEXTAREA_MAX_HEIGHT = 132;

interface ChatComposerProps {
  profileName: string;
  question: string;
  thinking: boolean;
  isLocked: boolean;
  onQuestionChange: (value: string) => void;
  /** Gửi câu hỏi; `customPrompt` có giá trị khi bấm gợi ý 1 chạm. */
  onSend: (customPrompt?: string) => void;
}

/** Thanh gợi ý câu hỏi 1 chạm + ô nhập câu hỏi dính đáy (Màn 5B: input 16px chống zoom iOS, safe-area). */
const ChatComposer: React.FC<ChatComposerProps> = ({
  profileName,
  question,
  thinking,
  isLocked,
  onQuestionChange,
  onSend,
}) => {
  const isMobile = useIsMobileViewport();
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
  }, [question, isMobile]);

  // Mobile dùng placeholder ngắn để không bị cắt chữ cạnh nút Thỉnh Giáo.
  const placeholder = isLocked
    ? 'Phiên trò chuyện đang tạm dừng. Vui lòng quay lại sau...'
    : isMobile
      ? 'Hỏi Đại Sư về vận mệnh, tài lộc…'
      : `Hỏi Đại Sư Tử Vi về vận mệnh, tài lộc, phong thủy của ${profileName}...`;

  return (
  <>
    {/* Thanh gợi ý câu hỏi 1 chạm (Quick Prompts) cuộn ngang mượt */}
    <div className="px-3 md:px-6 py-2 md:py-2.5 bg-obsidian-rail/90 md:bg-slate-950/60 border-t border-slate-800 flex items-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0">
      {MASTER_QUICK_PROMPTS.map((item, idx) => (
        <button
          key={idx}
          type="button"
          disabled={thinking || isLocked}
          onClick={() => onSend(item.prompt)}
          className="min-h-[44px] md:min-h-0 px-3.5 md:px-3 py-2 md:py-1.5 rounded-full bg-slate-900 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-slate-700/70 hover:border-amber-500/40 text-xs whitespace-nowrap inline-flex items-center transition-all shrink-0 disabled:opacity-50 focus-ring"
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
      className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-4 bg-obsidian-rail/95 md:bg-slate-950/90 backdrop-blur-lg md:backdrop-blur-none border-t border-slate-800 flex items-end gap-2 md:gap-2.5 shrink-0"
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
        className="input-field flex-1 text-base md:text-sm resize-none py-2 min-h-[44px] disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={thinking || isLocked || !question.trim()}
        className="min-h-[44px] px-4 md:px-5 py-2.5 md:py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg shrink-0 disabled:opacity-50 transition-all focus-ring"
      >
        <Send className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>Thỉnh Giáo</span>
      </button>
    </form>
  </>
  );
};

export default ChatComposer;
