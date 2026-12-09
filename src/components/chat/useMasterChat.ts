import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  AiChatMessage,
  AiChatSession,
} from '../../core/types';
import {
  buildSessionTitle,
  buildConversationSummary,
  getMasterModerationState,
  recordMasterAbuseStrike,
  autoGenerateMasterChartReading,
  sendChatToMasterAi,
  type MasterModerationState,
} from '../../core/ai_chat_service';
import {
  getAiChatMessages,
  appendAiChatMessage,
  clearAiChatMessages,
  listAiChatSessions,
  upsertAiChatSession,
  pruneAiChatSessions,
} from '../../data/db';
import { createNewSessionId, type ModalGatewayError } from './chat_utils';

interface UseMasterChatParams {
  isOpen: boolean;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}

/**
 * State + luồng xử lý hội thoại Đại Sư Tử Vi AI: phiên chat, lịch sử 5 phiên,
 * kiểm duyệt (khoá phiên), gửi câu hỏi, luận tổng quan và thử lại khi lỗi Gateway.
 */
export function useMasterChat({
  isOpen,
  profile,
  chart,
  horoscope,
  selectedDate,
}: UseMasterChatParams) {
  const accountId = profile.id;
  const moderationScopeKey = accountId || profile.name;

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
      if (allMsgs.length === 0 || !accountId) return;
      const resolvedTitle =
        titleHint || buildSessionTitle(allMsgs[0]?.content || 'Luận giải Tử Vi');
      const summary = buildConversationSummary(
        allMsgs.map((m) => ({ role: m.role, content: m.content }))
      );
      await upsertAiChatSession({
        id: sessId,
        accountId,
        title: resolvedTitle,
        summary,
        createdAt,
        updatedAt: new Date().toISOString(),
      });
      await pruneAiChatSessions(accountId);
      setActiveSessionTitle(resolvedTitle);
      setActiveSessionSummary(summary);
      const updatedList = await listAiChatSessions(accountId);
      setRecentSessions(updatedList);
    },
    [accountId]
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
  }, [moderationScopeKey]);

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
        if (resetFirst && accountId) {
          await clearAiChatMessages(accountId, targetSessionId);
        }
        const autoRes = await autoGenerateMasterChartReading({
          profile,
          chart,
          horoscope,
          selectedDate,
        });
        const currentModel = autoRes.modelUsed || '';

        if (autoRes.ok && autoRes.content) {
          const savedMsg = await appendAiChatMessage(
            accountId,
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
          model: '',
          retryAction: 'auto',
        });
      } finally {
        setThinking(false);
      }
    },
    [
      accountId,
      moderationScopeKey,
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

  // Khi người dùng bấm mở "Đại Sư Tử Vi AI": kiểm tra khoá, dọn phiên cũ và nạp 5 phiên gần nhất
  useEffect(() => {
    if (!isOpen) return;
    const latestMod = getMasterModerationState(moderationScopeKey);
    setModerationState(latestMod);
    if (latestMod.lockedUntil <= Date.now()) {
      startFreshSession();
    }

    let cancelled = false;
    (async () => {
      try {
        await pruneAiChatSessions(accountId);
        const sessions = await listAiChatSessions(accountId);
        if (!cancelled) setRecentSessions(sessions);
      } catch {
        if (!cancelled) setRecentSessions([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, accountId, moderationScopeKey, startFreshSession]);

  const handleOpenHistorySession = async (sess: AiChatSession) => {
    if (thinking) return;
    setGatewayError(null);
    setShowHistoryPanel(false);
    const loaded = await getAiChatMessages(accountId, sess.id);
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
      const currentModel = res.modelUsed || '';

      if (res.ok && res.reply) {
        if (res.abuseDetected) {
          const strikeRes = recordMasterAbuseStrike(moderationScopeKey);
          setModerationState(strikeRes.state);
        }
        const assistantMsg = await appendAiChatMessage(
          accountId,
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
        model: '',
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
        accountId,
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
        model: '',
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

  return {
    messages,
    question,
    setQuestion,
    thinking,
    gatewayError,
    moderationState,
    isLocked,
    activeSessionId,
    recentSessions,
    showHistoryPanel,
    setShowHistoryPanel,
    chatEndRef,
    startFreshSession,
    triggerAutoMasterReading,
    handleOpenHistorySession,
    handleSendQuestion,
    handleRetryGatewayError,
  };
}
