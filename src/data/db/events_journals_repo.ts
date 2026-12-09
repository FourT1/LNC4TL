// ============================================================================
// db/events_journals_repo.ts — Entry re-export: CRUD Sự kiện, Nhật ký & Đồng bộ 2 chiều Supabase
// (Cách ly theo `user_id` uuid của phiên đăng nhập cá nhân hiện tại)
// Mã nguồn đã tách:
// - events_journals_internal.ts : kiểu hàng & helper dùng chung (nội bộ)
// - events_journals_remote.ts   : đẩy / xoá ngầm trên Supabase (nội bộ)
// - events_journals_sync.ts     : đồng bộ 2 chiều SQLite ⇄ Supabase
// - events_repo.ts              : CRUD sự kiện
// - journals_repo.ts            : CRUD nhật ký
// - events_upcoming.ts          : sự kiện sắp tới, kỷ niệm & thông báo hệ thống
// ============================================================================

export type { CalendarEventInput, JournalEntryInput } from './events_journals_internal';

export { syncEventsAndJournalsWithSupabase } from './events_journals_sync';

export {
  getEvents,
  getEventsByDate,
  getEventsByMonth,
  addEvent,
  updateEvent,
  deleteEvent,
} from './events_repo';

export {
  getJournals,
  getRecentJournals,
  getJournalsByDate,
  getJournalsByMonth,
  addJournal,
  updateJournal,
  saveJournal,
  deleteJournal,
} from './journals_repo';

export {
  getUpcomingSpecialEvents,
  getUpcomingAnniversaries,
  notifyAnniversaries,
  type UpcomingSpecialEvent,
} from './events_upcoming';
