import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Sparkles,
  Send,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  AiChatMessage,
} from '../core/types';
import {
  MASTER_QUICK_PROMPTS,
  getAiGatewayConfig,
  autoGenerateMasterChartReading,
  sendChatToMasterAi,
} from '../core/ai_chat_service';
import {
  getAiChatMessages,
  appendAiChatMessage,
  clearAiChatMessages,
  getActiveAuthSessionSync,
} from '../data/db';
import { DEFAULT_FAMILY_ID } from '../core/auth';
import ModalShell from './shared/ModalShell';

interface MasterTuViChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
  isT: boolean;
}

const MasterTuViChatModal: React.FC<MasterTuViChatModalProps> = ({
  isOpen,
  onClose,
  profile,
  chart,
  horoscope,
  selectedDate,
  isT,
}) => {
  const session = getActiveAuthSessionSync();
  const familyId = session?.familyId || DEFAULT_FAMILY_ID;
  const memberKey = `${profile.id}_${profile.name}`;

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  /** Tự động bấm độn & xuất bản luận giải toàn diện ngay khi mở Pop-up (không cần hỏi trước) */
  const triggerAutoMasterReading = useCallback(
    async (resetFirst: boolean) => {
      setThinking(true);
      setGatewayNotice(null);
      try {
        if (resetFirst) {
          await clearAiChatMessages(familyId, memberKey);
          setMessages([]);
        }
        const autoRes = await autoGenerateMasterChartReading({
          profile,
          chart,
          horoscope,
          selectedDate,
        });
        const savedMsg = await appendAiChatMessage(
          familyId,
          memberKey,
          'assistant',
          autoRes.content
        );
        setMessages([savedMsg]);
        if (!autoRes.fromGateway && autoRes.gatewayError) {
          setGatewayNotice(autoRes.gatewayError);
        }
        scrollToBottom();
      } catch (err) {
        console.error('[MasterTuViAI] Auto reading error:', err);
      } finally {
        setThinking(false);
      }
    },
    [familyId, memberKey, profile, chart, horoscope, selectedDate]
  );

  useEffect(() => {
    if (!isOpen) return;
    const cfg = getAiGatewayConfig();
    setSelectedModel(cfg.model);

    let cancelled = false;
    getAiChatMessages(familyId, memberKey)
      .then((existing) => {
        if (cancelled) return;
        if (existing.length > 0) {
          setMessages(existing);
          scrollToBottom();
        } else {
          void triggerAutoMasterReading(false);
        }
      })
      .catch(() => {
        if (!cancelled) void triggerAutoMasterReading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, familyId, memberKey, triggerAutoMasterReading]);

  if (!isOpen) return null;

  const handleSendQuestion = async (customPrompt?: string) => {
    const text = (customPrompt ?? question).trim();
    if (!text || thinking) return;
    if (!customPrompt) setQuestion('');
    setThinking(true);
    setGatewayNotice(null);

    try {
      const userMsg = await appendAiChatMessage(familyId, memberKey, 'user', text);
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      scrollToBottom();

      const res = await sendChatToMasterAi({
        question: text,
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        profile,
        chart,
        horoscope,
        selectedDate,
      });

      const assistantMsg = await appendAiChatMessage(
        familyId,
        memberKey,
        'assistant',
        res.reply
      );
      setMessages((prev) => [...prev, assistantMsg]);
      if (!res.fromGateway && res.gatewayError) {
        setGatewayNotice(res.gatewayError);
      }
      scrollToBottom();
    } catch (err) {
      console.error('[MasterTuViAI] Send chat error:', err);
    } finally {
      setThinking(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      backdropClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      panelClassName="bg-slate-900 border border-amber-500/45 rounded-2xl shadow-2xl h-[88vh] flex flex-col overflow-hidden"
    >
        {/* Header Đại Sư Tử Vi AI */}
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
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {selectedModel ? `Model: ${selectedModel}` : 'Chưa chọn Model (Cài đặt ở Tài Khoản)'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                Sinh: {chart.solarDate} ({chart.lunarDate}) • Mệnh chủ: {chart.soul} • Thân chủ:{' '}
                {chart.body} • {chart.fiveElement}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void triggerAutoMasterReading(true)}
              disabled={thinking}
              title="Bấm độn & luận giải lại từ đầu"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`} />
              <span>Luận Lại</span>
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

        {/* Nội dung chính: Luận giải tự động & Hỏi đáp */}
        <div className="flex-1 min-h-0 flex flex-col">
          {gatewayNotice && (
            <div className="mx-6 mt-3 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-200 shrink-0">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 whitespace-pre-wrap break-words leading-relaxed">
                <strong className="text-amber-300">
                  Gateway ({selectedModel || 'Chưa chọn Model'}):
                </strong>{' '}
                {gatewayNotice}
              </div>
            </div>
          )}

          {/* Khung hiển thị nội dung luận giải & hội thoại */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-5 py-4 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? isT
                          ? 'bg-amber-500/20 border border-amber-500/40 text-amber-100'
                          : 'bg-rose-500/20 border border-rose-500/40 text-rose-100'
                        : 'bg-slate-800/75 border border-slate-700/60 text-slate-200 shadow-lg'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {thinking && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-5 py-3.5 bg-slate-800/70 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 animate-spin text-amber-400" />
                  <span>
                    Đại sư Tử Vi đang bấm độn 12 cung &amp; sao Lưu Nhật
                    {selectedModel ? ` (${selectedModel})` : ''}...
                  </span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Thanh gợi ý câu hỏi 1 chạm (Quick Prompts) */}
          <div className="px-6 py-2.5 bg-slate-950/60 border-t border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
            {MASTER_QUICK_PROMPTS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                disabled={thinking}
                onClick={() => void handleSendQuestion(item.prompt)}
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
              void handleSendQuestion();
            }}
            className="p-4 bg-slate-950/90 border-t border-slate-800 flex items-end gap-2.5 shrink-0"
          >
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendQuestion();
                }
              }}
              placeholder={`Hỏi Đại Sư Tử Vi về vận mệnh, tài lộc, phong thủy của ${profile.name}... (Enter để gửi)`}
              className="input-field flex-1 text-sm resize-none py-2"
            />
            <button
              type="submit"
              disabled={thinking || !question.trim()}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg disabled:opacity-50 transition-all"
            >
              <Send className="w-4 h-4" />
              <span>Thỉnh Giáo</span>
            </button>
          </form>
        </div>
    </ModalShell>
  );
};

export default MasterTuViChatModal;
