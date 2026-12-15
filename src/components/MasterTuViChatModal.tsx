import React from 'react';
import type { PersonProfile, NatalChart, DailyHoroscope } from '../core/types';
import { getActiveAuthSessionSync } from '../data/db';
import ModalShell from './shared/ModalShell';
import ChatHeader from './chat/ChatHeader';
import ChatSessionList from './chat/ChatSessionList';
import { ChatLockBanner, ChatGatewayErrorBanner } from './chat/ChatBanners';
import ChatMessageList from './chat/ChatMessageList';
import ChatComposer from './chat/ChatComposer';
import { useMasterChat } from './chat/useMasterChat';

export interface MasterTuViChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
  isAdmin?: boolean;
}

/** Modal hội thoại Đại Sư Tử Vi AI — toàn màn hình 100dvh trên Mobile (Màn 5B), modal giữa trên Desktop. */
const MasterTuViChatModal: React.FC<MasterTuViChatModalProps> = ({
  isOpen,
  onClose,
  profile,
  chart,
  horoscope,
  selectedDate,
  isAdmin,
}) => {
  const resolvedIsAdmin =
    typeof isAdmin === 'boolean'
      ? isAdmin
      : getActiveAuthSessionSync()?.role === 'admin';

  const chat = useMasterChat({ isOpen, profile, chart, horoscope, selectedDate });

  if (!isOpen) return null;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      mobileVariant="fullscreen"
      maxWidthClass="max-w-none md:max-w-4xl"
      backdropClassName="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-ink/40 backdrop-blur-md"
      panelClassName="relative bg-paper md:bg-paper-rail border-0 md:border md:border-accent/45 rounded-none md:rounded-2xl shadow-2xl h-[100dvh] md:h-[88vh] max-w-none md:max-w-4xl flex flex-col overflow-hidden"
    >
      {/* Header Đại Sư Tử Vi AI */}
      <ChatHeader
        profile={profile}
        chart={chart}
        thinking={chat.thinking}
        isLocked={chat.isLocked}
        showHistoryPanel={chat.showHistoryPanel}
        recentSessionCount={chat.recentSessions.length}
        onToggleHistory={() => chat.setShowHistoryPanel((v) => !v)}
        onStartFreshSession={chat.startFreshSession}
        onAutoReading={() => void chat.triggerAutoMasterReading(true)}
        onClose={onClose}
      />

      {/* Nội dung chính: Lịch sử 5 phiên + Hội thoại */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col">
        {chat.isLocked && <ChatLockBanner lockedUntil={chat.moderationState.lockedUntil} />}
        {chat.showHistoryPanel && (
          <ChatSessionList
            sessions={chat.recentSessions}
            activeSessionId={chat.activeSessionId}
            onSelect={(sess) => void chat.handleOpenHistorySession(sess)}
            onClose={() => chat.setShowHistoryPanel(false)}
          />
        )}
        {chat.gatewayError && (
          <ChatGatewayErrorBanner
            error={chat.gatewayError}
            isAdmin={resolvedIsAdmin}
            thinking={chat.thinking}
            onRetry={() => void chat.handleRetryGatewayError()}
          />
        )}

        {/* Khung hiển thị nội dung luận giải & hội thoại */}
        <ChatMessageList
          profileName={profile.name}
          messages={chat.messages}
          thinking={chat.thinking}
          chatEndRef={chat.chatEndRef}
        />

        <ChatComposer
          profileName={profile.name}
          question={chat.question}
          thinking={chat.thinking}
          isLocked={chat.isLocked}
          onQuestionChange={chat.setQuestion}
          onSend={(customPrompt) => void chat.handleSendQuestion(customPrompt)}
        />
      </div>
    </ModalShell>
  );
};

export default MasterTuViChatModal;
