// ============================================================================
// db.ts — Barrel Facade giữ 100% tương thích đường dẫn import toàn ứng dụng
// (Tách thành các module chuyên biệt trong src/data/db/*)
// ============================================================================

export {
  isTauriRuntime,
  openExternalUrl,
  getActiveAuthSessionSync,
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
} from './db/ai_cache_repo';

export {
  getEvents,
  getEventsByDate,
  getEventsByMonth,
  addEvent,
  updateEvent,
  deleteEvent,
  getJournals,
  getJournalsByDate,
  getJournalsByMonth,
  addJournal,
  updateJournal,
  deleteJournal,
  getUpcomingSpecialEvents,
  getUpcomingAnniversaries,
  type UpcomingSpecialEvent,
} from './db/events_journals_repo';

export { exportDatabase, importDatabase } from './db/backup_service';

export {
  GOOGLE_DRIVE_FOLDER_BROWSER_URL,
  DEFAULT_GOOGLE_DRIVE_URL,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from './db/gas_template';

export {
  getCloudSyncConfig,
  saveCloudSyncConfig,
  setCloudSyncFolderOrUrl,
  pickCloudSyncFolder,
  isAppsScriptUrl,
  isGoogleDriveFolderWebUrl,
  syncExpensesWithCloud,
  autoSyncExpensesOnMorningCycle,
} from './db/cloud_sync_service';

export {
  getDeviceOwner,
  getAllTransactions,
  getTransactionsByMonth,
  upsertTransaction,
  getGoldVaultLogs,
  addGoldVaultLog,
  deleteTransaction,
} from './db/expenses_gold_repo';

export {
  getRememberedAccounts,
  saveRememberedAccount,
  removeRememberedAccount,
} from './db/auth_storage';

export {
  getFamilyMembersByFamilyId,
  getFamilyById,
  upsertFamilyMemberInDb,
  deleteFamilyMemberFromDb,
} from './db/family_repo';

export {
  seedDefaultFamilyAndAccounts,
  getCurrentAuthSession,
  logoutAuthSession,
  loginWithCredentials,
  registerNewFamilyAndAccount,
  joinFamilyWithInviteCode,
  changeCurrentAccountPassword,
} from './db/auth_repo';
