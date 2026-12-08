// ============================================================================
// db.ts — Barrel Facade cho tầng cơ sở dữ liệu cá nhân 1–1 & Supabase Sync
// ============================================================================

export {
  isTauriRuntime,
  openExternalUrl,
  getActiveAuthSessionSync,
  getCurrentAccountId,
  accountScopedKey,
} from './db/connection';

export { initDatabase } from './db/init';

export {
  getNatalAiReadingFromDb,
  getAiChatMessages,
  appendAiChatMessage,
  clearAiChatMessages,
  listAiChatSessions,
  upsertAiChatSession,
  pruneAiChatSessions,
  getDailyAiCache,
  saveDailyAiCache,
  syncAiDataWithSupabase,
} from './db/ai_cache_repo';

export {
  getEvents,
  getEventsByDate,
  getEventsByMonth,
  addEvent,
  updateEvent,
  deleteEvent,
  getJournals,
  getRecentJournals,
  getJournalsByDate,
  getJournalsByMonth,
  addJournal,
  updateJournal,
  saveJournal,
  deleteJournal,
  getUpcomingSpecialEvents,
  getUpcomingAnniversaries,
  notifyAnniversaries,
  syncEventsAndJournalsWithSupabase,
  type CalendarEventInput,
  type JournalEntryInput,
  type UpcomingSpecialEvent,
} from './db/events_journals_repo';

export { exportDatabase, importDatabase } from './db/backup_service';

export {
  getRememberedAccounts,
  saveRememberedAccount,
  removeRememberedAccount,
} from './db/auth_storage';

export {
  EMAIL_NOT_CONFIRMED_CODE,
  isEmailNotConfirmedError,
  registerWithEmail,
  loginWithEmail,
  verifySignupOtp,
  resendSignupOtp,
  requestPasswordRecoveryOtp,
  verifyRecoveryOtp,
  completePasswordResetWithRecovery,
  registerPersonalAccount,
  loginWithPassword,
  loginWithCredentials,
  getCurrentAuthSession,
  getCurrentPersonalProfile,
  updatePersonalProfile,
  changeAccountPassword,
  changeCurrentAccountPassword,
  logoutAuthSession,
  syncUserDataFromSupabase,
  syncAllUserDataFromSupabase,
} from './db/auth_repo';
