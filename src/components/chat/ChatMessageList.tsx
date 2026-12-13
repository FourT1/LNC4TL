import React, { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import type { AiChatMessage } from '../../core/types';
import SimpleMarkdown from '../shared/SimpleMarkdown';

interface ChatMessageListProps {
  profileName: string;
  messages: AiChatMessage[];
  thinking: boolean;
  chatEndRef: React.RefObject<HTMLDivElement>;
}

/** Khung hiển thị nội dung luận giải & hội thoại (lời chào, tin nhắn, trạng thái đang bấm độn). */
const ChatMessageList: React.FC<ChatMessageListProps> = ({
  profileName,
  messages,
  thinking,
  chatEndRef,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  // Người dùng đang ở gần cuối danh sách (≤ 80px) hay đang cuộn lên đọc phần trước.
  const nearBottomRef = useRef(true);

  // Khi khung co lại (bàn phím mở làm WebView thấp đi), nếu đang ở cuối thì giữ ở cuối
  // để câu trả lời mới nhất của Đại Sư vẫn nằm ngay trên ô nhập.
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (nearBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
  <div
    ref={listRef}
    onScroll={(e) => {
      const el = e.currentTarget;
      nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
    }}
    className="flex-1 overflow-y-auto p-6 space-y-4"
  >
    {messages.length === 0 && !thinking && (
      <div className="flex justify-start">
        <div className="max-w-[88%] rounded-2xl px-5 py-4 text-sm leading-relaxed bg-slate-800/75 border border-slate-700/60 text-slate-200 shadow-lg">
          <p className="text-amber-300 font-semibold mb-1.5">
            🧙‍♂️ Chào {profileName}, thầy đã mở sẵn lá số cá nhân của bạn.
          </p>
          <p className="text-slate-300">
            Bạn đang băn khoăn về công việc, tài chính, tình duyên hay vận hạn sắp tới cứ
            nhắn trực tiếp cho thầy nhé — hoặc chọn nhanh gợi ý bên dưới, hay bấm{' '}
            <strong className="text-amber-200">Luận Tổng Quan</strong> khi muốn xem toàn
            cảnh lá số.
          </p>
        </div>
      </div>
    )}

    {messages.map((msg) => {
      const isUser = msg.role === 'user';
      return (
        <div
          key={msg.id}
          className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`max-w-[88%] rounded-2xl px-5 py-4 text-sm leading-relaxed break-words ${
              isUser
                ? 'whitespace-pre-wrap bg-amber-500/20 border border-amber-500/40 text-amber-100'
                : 'bg-slate-800/75 border border-slate-700/60 text-slate-200 shadow-lg'
            }`}
          >
            {isUser ? msg.content : <SimpleMarkdown content={msg.content} />}
          </div>
        </div>
      );
    })}

    {thinking && (
      <div className="flex justify-start">
        <div className="rounded-2xl px-5 py-3.5 bg-slate-800/70 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
          <span>Đại sư Tử Vi đang bấm độn 12 cung &amp; sao Lưu Nhật...</span>
        </div>
      </div>
    )}

    <div ref={chatEndRef} />
  </div>
  );
};

export default ChatMessageList;
