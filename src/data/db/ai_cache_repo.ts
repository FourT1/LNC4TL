// ============================================================================
// db/ai_cache_repo.ts — Entry re-export: Lưu & đọc lịch sử Chuyên Gia Tử Vi AI + Đồng bộ Supabase
// Mã nguồn đã tách:
// - ai_cache_internal.ts      : hằng số, kiểu hàng & helper đẩy/xoá Supabase (nội bộ)
// - ai_sync_repo.ts           : đồng bộ dữ liệu AI Supabase → SQLite
// - natal_ai_reading_repo.ts  : cache luận giải lá số AI theo tháng
// - ai_chat_sessions_repo.ts  : phiên hội thoại (dọn / liệt kê / upsert)
// - ai_chat_messages_repo.ts  : tin nhắn hội thoại (đọc / thêm / xoá)
// ============================================================================

// Cache Nhật Vận AI tách sang daily_ai_cache_repo.ts (phá import vòng); giữ re-export
export { getDailyAiCache, saveDailyAiCache } from './daily_ai_cache_repo';

export { syncAiDataWithSupabase } from './ai_sync_repo';

export { getNatalAiReadingFromDb } from './natal_ai_reading_repo';

export {
  pruneAiChatSessions,
  listAiChatSessions,
  upsertAiChatSession,
} from './ai_chat_sessions_repo';

export {
  getAiChatMessages,
  appendAiChatMessage,
  clearAiChatMessages,
} from './ai_chat_messages_repo';
