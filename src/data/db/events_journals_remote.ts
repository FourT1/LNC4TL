// ============================================================================
// db/events_journals_remote.ts — Đẩy / xoá ngầm `public.events` & `public.journals` trên Supabase
// (Helper nội bộ; lỗi mạng được nuốt êm để không chặn thao tác cục bộ)
// ============================================================================

import { callSupabaseRest } from '../../core/auth';

export async function pushEventToSupabase(
  userId: string,
  payload: {
    clientId: string;
    title: string;
    description: string;
    solarDate: string;
    type: string;
    isRecurring: boolean;
  }
): Promise<void> {
  if (!userId || !payload.clientId) return;
  await callSupabaseRest('events?on_conflict=user_id,client_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      client_id: payload.clientId,
      title: payload.title,
      description: payload.description || '',
      solar_date: payload.solarDate,
      type: payload.type || 'event',
      is_recurring: Boolean(payload.isRecurring),
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

export async function deleteEventFromSupabase(userId: string, clientId: string): Promise<void> {
  if (!userId || !clientId) return;
  const uid = encodeURIComponent(userId);
  const cid = encodeURIComponent(clientId);
  await callSupabaseRest(`events?user_id=eq.${uid}&client_id=eq.${cid}`, {
    method: 'DELETE',
  }).catch(() => {});
}

export async function pushJournalToSupabase(
  userId: string,
  payload: {
    clientId: string;
    solarDate: string;
    content: string;
    mood: string;
    tags: string;
  }
): Promise<void> {
  if (!userId || !payload.clientId) return;
  await callSupabaseRest('journals?on_conflict=user_id,client_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      client_id: payload.clientId,
      solar_date: payload.solarDate,
      content: payload.content,
      mood: payload.mood || '',
      tags: payload.tags || '',
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

export async function deleteJournalFromSupabase(userId: string, clientId: string): Promise<void> {
  if (!userId || !clientId) return;
  const uid = encodeURIComponent(userId);
  const cid = encodeURIComponent(clientId);
  await callSupabaseRest(`journals?user_id=eq.${uid}&client_id=eq.${cid}`, {
    method: 'DELETE',
  }).catch(() => {});
}
