import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Sparkles,
  Send,
  RefreshCw,
  AlertCircle,
  History,
  Plus,
} from 'lucide-react';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  AiChatMessage,
  AiChatSession,
  GatewayErrorCategory,
} from '../core/types';
import {
  MASTER_QUICK_PROMPTS,
  getAiGatewayConfig,
  buildSessionTitle,
  buildConversationSummary,
  getMasterModerationState,
  recordMasterAbuseStrike,
  autoGenerateMasterChartReading,
  sendChatToMasterAi,
  type MasterModerationState,
} from '../core/ai_chat_service';
import {
  getAiChatMessages,
  appendAiChatMessage,
  clearAiChatMessages,
  listAiChatSessions,
  upsertAiChatSession,
  getActiveAuthSessionSync,
} from '../data/db';
import { DEFAULT_FAMILY_ID } from '../core/auth';
import ModalShell from './shared/ModalShell';
import SimpleMarkdown from './shared/SimpleMarkdown';

interface MasterTuViChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
  isT: boolean;
}

interface ModalGatewayError {
  message: string;
  category: GatewayErrorCategory;
  model: string;
  retryAction: 'auto' | { question: string };
}

const createNewSessionId = (): string =>
  `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const formatSessionTime = (iso: string): string => {
  try {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
};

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
  const moderationScopeKey = `${familyId}:${memberKey}`;

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  const [gatewayError, setGatewayError] = useState<ModalGatewayError | null>(null);
  const [moderationState, setModerationState] = useState<MasterModerationState>(() =>
    getMasterModerationState(moderationScopeKey)
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() => createNewSessionId());
  const [activeSessionTitle, setActiveSessionTitle] = useState<string>('');
  const [activeSessionCreatedAt, setActiveSessionCreatedAt] = useState<string>(() =>
    new Date().toISOString()
  );
  const [isResumedSession, setIsResumedSession] = useState(false);
  const [activeSessionSummary, setActiveSessionSummary] = useState('');
  const [recentSessions, setRecentSessions] = useState<AiChatSession[]>([]);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const persistSessionSnapshot = useCallback(
    async (
      sessId: string,
      titleHint: string,
      createdAt: string,
      allMsgs: AiChatMessage[]
    ) => {
      if (allMsgs.length === 0) return;
      const resolvedTitle = titleHint || buildSessionTitle(allMsgs[0]?.content || 'Luận giải Tử Vi');
      const summary = buildConversationSummary(
        allMsgs.map((m) => ({ role: m.role, content: m.content }))
      );
      await upsertAiChatSession({
        id: sessId,
        familyId,
        memberId: memberKey,
        title: resolvedTitle,
        summary,
        createdAt,
        updatedAt: new Date().toISOString(),
      });
      setActiveSessionTitle(resolvedTitle);
      setActiveSessionSummary(summary);
      const updatedList = await listAiChatSessions(familyId, memberKey);
      setRecentSessions(updatedList);
    },
    [familyId, memberKey]
  );

  const isLocked = moderationState.lockedUntil > Date.now();

  const startFreshSession = useCallback(() => {
    if (getMasterModerationState(moderationScopeKey).lockedUntil > Date.now()) return;
    setActiveSessionId(createNewSessionId());
    setActiveSessionTitle('');
    setActiveSessionCreatedAt(new Date().toISOString());
    setIsResumedSession(false);
    setActiveSessionSummary('');
    setMessages([]);
    setGatewayError(null);
    setShowHistoryPanel(false);
  }, []);

  /** Chủ động bấm độn & xuất bản luận giải tổng quan khi người dùng bấm nút */
  const triggerAutoMasterReading = useCallback(
    async (resetFirst: boolean) => {
      if (getMasterModerationState(moderationScopeKey).lockedUntil > Date.now()) return;
      setThinking(true);
      setGatewayError(null);
      setShowHistoryPanel(false);
      const targetSessionId = resetFirst ? createNewSessionId() : activeSessionId;
      const targetCreatedAt = resetFirst ? new Date().toISOString() : activeSessionCreatedAt;
      if (resetFirst) {
        setActiveSessionId(targetSessionId);
        setActiveSessionTitle('Luận giải tổng quan lá số');
        setActiveSessionCreatedAt(targetCreatedAt);
        setIsResumedSession(false);
        setActiveSessionSummary('');
        setMessages([]);
      }
      try {
        if (resetFirst) {
          await clearAiChatMessages(familyId, memberKey, targetSessionId);
        }
        const autoRes = await autoGenerateMasterChartReading({
          profile,
          chart,
          horoscope,
          selectedDate,
        });
        const currentModel = autoRes.modelUsed ?? getAiGatewayConfig().model;

        if (autoRes.ok && autoRes.content) {
          const savedMsg = await appendAiChatMessage(
            familyId,
            memberKey,
            'assistant',
            autoRes.content,
            targetSessionId
          );
          const nextMsgs = resetFirst ? [savedMsg] : [...messages, savedMsg];
          setMessages(nextMsgs);
          await persistSessionSnapshot(
            targetSessionId,
            'Luận giải tổng quan lá số',
            targetCreatedAt,
            nextMsgs
          );
          scrollToBottom();
        } else {
          setGatewayError({
            message: autoRes.gatewayError || 'Không thể kết nối AI Gateway.',
            category: autoRes.errorCategory || 'system',
            model: currentModel,
            retryAction: 'auto',
          });
        }
      } catch (err) {
        console.error('[MasterTuViAI] Auto reading error:', err);
        setGatewayError({
          message: err instanceof Error ? err.message : String(err),
          category: 'system',
          model: getAiGatewayConfig().model,
          retryAction: 'auto',
        });
      } finally {
        setThinking(false);
      }
    },
    [
      familyId,
      memberKey,
      profile,
      chart,
      horoscope,
      selectedDate,
      activeSessionId,
      activeSessionCreatedAt,
      messages,
      persistSessionSnapshot,
    ]
  );

  // Mỗi khi người dùng bấm mở "Đại Sư Tử Vi AI" -> kiểm tra khóa, nếu không bị khóa thì reset sang phiên mới
  useEffect(() => {
    if (!isOpen) return;
    const latestMod = getMasterModerationState(moderationScopeKey);
    setModerationState(latestMod);
    if (latestMod.lockedUntil <= Date.now()) {
      startFreshSession();
    }

    let cancelled = false;
    listAiChatSessions(familyId, memberKey)
      .then((sessions) => {
        if (!cancelled) setRecentSessions(sessions);
      })
      .catch(() => {
        if (!cancelled) setRecentSessions([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, familyId, memberKey, moderationScopeKey, startFreshSession]);

  if (!isOpen) return null;

  const handleOpenHistorySession = async (sess: AiChatSession) => {
    if (thinking) return;
    setGatewayError(null);
    setShowHistoryPanel(false);
    const loaded = await getAiChatMessages(familyId, memberKey, sess.id);
    setActiveSessionId(sess.id);
    setActiveSessionTitle(sess.title);
    setActiveSessionCreatedAt(sess.createdAt);
    setActiveSessionSummary(sess.summary || '');
    setIsResumedSession(true);
    setMessages(loaded);
    scrollToBottom();
  };

  const sendQuestionWithHistory = async (
    text: string,
    historyMsgs: AiChatMessage[]
  ) => {
    setThinking(true);
    setGatewayError(null);
    try {
      const res = await sendChatToMasterAi({
        question: text,
        history: historyMsgs.map((m) => ({ role: m.role, content: m.content })),
        priorSummary: isResumedSession ? activeSessionSummary : undefined,
        profile,
        chart,
        horoscope,
        selectedDate,
      });
      const currentModel = res.modelUsed ?? getAiGatewayConfig().model;

      if (res.ok && res.reply) {
        if (res.abuseDetected) {
          const strikeRes = recordMasterAbuseStrike(moderationScopeKey);
          setModerationState(strikeRes.state);
        }
        const assistantMsg = await appendAiChatMessage(
          familyId,
          memberKey,
          'assistant',
          res.reply,
          activeSessionId
        );
        const updatedMsgs = [...historyMsgs, assistantMsg];
        setMessages(updatedMsgs);
        await persistSessionSnapshot(
          activeSessionId,
          activeSessionTitle || buildSessionTitle(text),
          activeSessionCreatedAt,
          updatedMsgs
        );
        scrollToBottom();
      } else {
        setGatewayError({
          message: res.gatewayError || 'Không thể kết nối AI Gateway.',
          category: res.errorCategory || 'system',
          model: currentModel,
          retryAction: { question: text },
        });
      }
    } catch (err) {
      console.error('[MasterTuViAI] Send chat error:', err);
      setGatewayError({
        message: err instanceof Error ? err.message : String(err),
        category: 'system',
        model: getAiGatewayConfig().model,
        retryAction: { question: text },
      });
    } finally {
      setThinking(false);
    }
  };

  const handleSendQuestion = async (customPrompt?: string) => {
    const text = (customPrompt ?? question).trim();
    if (!text || thinking) return;
    if (getMasterModerationState(moderationScopeKey).lockedUntil > Date.now()) return;
    if (!customPrompt) setQuestion('');
    setShowHistoryPanel(false);

    try {
      const userMsg = await appendAiChatMessage(
        familyId,
        memberKey,
        'user',
        text,
        activeSessionId
      );
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      await persistSessionSnapshot(
        activeSessionId,
        activeSessionTitle || buildSessionTitle(text),
        activeSessionCreatedAt,
        nextHistory
      );
      scrollToBottom();
      await sendQuestionWithHistory(text, nextHistory);
    } catch (err) {
      console.error('[MasterTuViAI] Append user chat error:', err);
      setGatewayError({
        message: err instanceof Error ? err.message : String(err),
        category: 'system',
        model: getAiGatewayConfig().model,
        retryAction: { question: text },
      });
    }
  };

  const handleRetryGatewayError = async () => {
    if (!gatewayError || thinking) return;
    if (gatewayError.retryAction === 'auto') {
      await triggerAutoMasterReading(false);
      return;
    }
    await sendQuestionWithHistory(gatewayError.retryAction.question, messages);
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
              onClick={() => setShowHistoryPanel((v) => !v)}
              disabled={thinking}
              title="Xem lại 5 cuộc hội thoại gần nhất trong 7 ngày"
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 ${
                showHistoryPanel
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border-slate-700'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử ({recentSessions.length}/5)</span>
            </button>

            <button
              type="button"
              onClick={startFreshSession}
              disabled={thinking || isLocked}
              title="Bắt đầu cuộc hội thoại mới"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Phiên mới</span>
            </button>

            <button
              type="button"
              onClick={() => void triggerAutoMasterReading(true)}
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

        {/* Nội dung chính: Lịch sử 5 phiên + Hội thoại */}
        <div className="flex-1 min-h-0 flex flex-col">
          {isLocked && (
            <div className="mx-6 mt-3 px-4 py-3 rounded-xl bg-red-950/55 border border-red-500/45 flex items-start gap-2.5 text-xs text-red-100 shrink-0">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <p className="font-bold text-amber-300">Phiên trò chuyện đang tạm dừng</p>
                <p className="text-red-100 mt-0.5">
                  Để giữ không gian trao đổi lịch sự và tôn trọng, phiên trò chuyện và tính năng
                  tạo phiên mới tạm khóa đến{' '}
                  <strong className="text-amber-200">
                    {formatSessionTime(new Date(moderationState.lockedUntil).toISOString())}
                  </strong>
                  . Bạn vui lòng quay lại sau thời gian trên.
                </p>
              </div>
            </div>
          )}
          {showHistoryPanel && (
            <div className="mx-6 mt-3 p-3.5 rounded-xl bg-slate-950/85 border border-amber-500/35 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-300">
                  📜 5 cuộc hội thoại gần nhất (lưu trong 7 ngày)
                </span>
                <button
                  type="button"
                  onClick={() => setShowHistoryPanel(false)}
                  className="text-slate-400 hover:text-slate-200"
                >
                  Đóng
                </button>
              </div>
              {recentSessions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Chưa có cuộc hội thoại nào được lưu trong 7 ngày qua.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {recentSessions.map((sess) => {
                    const isCurrent = sess.id === activeSessionId;
                    return (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => void handleOpenHistorySession(sess)}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                          isCurrent
                            ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                            : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-200'
                        }`}
                      >
                        <span className="text-xs font-medium truncate">{sess.title}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatSessionTime(sess.updatedAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {gatewayError && (
            <div className="mx-6 mt-3 px-4 py-3 rounded-xl bg-red-950/50 border border-red-500/45 flex items-start justify-between gap-3 text-xs text-red-100 shrink-0">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1 leading-relaxed break-words">
                  {gatewayError.category === 'api_or_model' ? (
                    <>
                      <p className="font-bold text-amber-300">
                        Lỗi API Key hoặc cấu hình kết nối AI
                      </p>
                      <p className="whitespace-pre-wrap text-red-200">{gatewayError.message}</p>
                      <p className="text-slate-300">
                        Vui lòng kiểm tra lại API Key hoặc cấu hình kết nối tại{' '}
                        <strong className="text-amber-300">
                          Cài Đặt Tài Khoản → Tài Khoản &amp; Gateway AI
                        </strong>
                        .
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-red-300">
                        Lỗi hệ thống / phản hồi từ Gateway
                      </p>
                      <p className="text-amber-200">
                        Đã xảy ra lỗi không liên quan đến API Key hoặc Model. Vui lòng liên hệ
                        tác giả qua email{' '}
                        <strong className="underline text-amber-300">tuns2k@gmail.com</strong> để
                        được hỗ trợ.
                      </p>
                      <p className="whitespace-pre-wrap text-[11px] text-slate-300 font-mono">
                        Chi tiết kỹ thuật: {gatewayError.message}
                      </p>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={thinking}
                onClick={() => void handleRetryGatewayError()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`} />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {/* Khung hiển thị nội dung luận giải & hội thoại */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 && !thinking && (
              <div className="flex justify-start">
                <div className="max-w-[88%] rounded-2xl px-5 py-4 text-sm leading-relaxed bg-slate-800/75 border border-slate-700/60 text-slate-200 shadow-lg">
                  <p className="text-amber-300 font-semibold mb-1.5">
                    🧙‍♂️ Chào {profile.name}, thầy đã mở sẵn lá số của bạn.
                  </p>
                  <p className="text-slate-300">
                    Bạn đang băn khoăn về công việc, tài chính, gia đạo hay vận hạn sắp tới cứ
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
                        ? isT
                          ? 'whitespace-pre-wrap bg-amber-500/20 border border-amber-500/40 text-amber-100'
                          : 'whitespace-pre-wrap bg-rose-500/20 border border-rose-500/40 text-rose-100'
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
                  <span>
                    Đại sư Tử Vi đang bấm độn 12 cung &amp; sao Lưu Nhật...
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
                disabled={thinking || isLocked}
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
              disabled={isLocked}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendQuestion();
                }
              }}
              placeholder={
                isLocked
                  ? 'Phiên trò chuyện đang tạm dừng. Vui lòng quay lại sau...'
                  : `Hỏi Đại Sư Tử Vi về vận mệnh, tài lộc, phong thủy của ${profile.name}... (Enter để gửi)`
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
        </div>
    </ModalShell>
  );
};

export default MasterTuViChatModal;
