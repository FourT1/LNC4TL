// ============================================================================
// db/ai_cache_internal.ts — Hằng số, kiểu hàng & helper đẩy/xoá Supabase dùng chung
// cho ai_sync_repo / natal_ai_reading_repo / ai_chat_*_repo (không qua barrel db.ts)
// ============================================================================

import { callSupabaseRest } from '../../core/auth';
import type { AiChatSession } from '../../core/types';

export const LOCAL_AI_CHAT_FALLBACK_KEY = 'lnc4tl:ai_chat_messages_fallback_v3';
export const LOCAL_AI_SESSIONS_FALLBACK_KEY = 'lnc4tl:ai_chat_sessions_fallback_v3';

/** Giữ tối đa 5 phiên chat gần nhất */
export const MAX_RECENT_AI_SESSIONS = 5;
/** Chỉ giữ phiên chat cập nhật trong 7 ngày gần nhất */
export const AI_SESSION_RETENTION_DAYS = 7;

export interface AiChatMessageRow {
  id: number;
  account_id: string;
  session_id?: string;
  role: string;
  content: string;
  created_at: string;
}

export interface AiChatSessionRow {
  id: string;
  account_id: string;
  title: string;
  summary: string;
  created_at: string;
  updated_at: string;
}

export interface RemoteAiReadingRow {
  reading_type: string;
  period_key: string;
  profile_hash?: string;
  title?: string;
  content: string;
  updated_at?: string;
}

export interface RemoteAiChatSessionRow {
  id: string;
  title: string;
  summary?: string;
  created_at: string;
  updated_at: string;
}

export interface RemoteAiChatMessageRow {
  id: number;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

/** Mốc ISO cắt giữ phiên chat: hiện tại − 7 ngày (86 400 000 ms/ngày) */
export function aiSessionCutoffIso(): string {
  return new Date(Date.now() - AI_SESSION_RETENTION_DAYS * 86400_000).toISOString();
}

// ---------------------------------------------------------------------------
// Supabase Cloud Sync Helpers (`ai_readings`, `ai_chat_sessions`, `ai_chat_messages`)
// ---------------------------------------------------------------------------

export async function pushAiReadingToSupabase(
  userId: string,
  payload: {
    readingType: string;
    periodKey: string;
    profileHash: string;
    title: string;
    content: string;
  }
): Promise<void> {
  if (!userId) return;
  await callSupabaseRest('ai_readings?on_conflict=user_id,reading_type,period_key', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: userId,
      reading_type: payload.readingType,
      period_key: payload.periodKey,
      profile_hash: payload.profileHash,
      title: payload.title,
      content: payload.content,
      updated_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

export async function pushAiChatSessionToSupabase(session: AiChatSession): Promise<void> {
  if (!session.accountId || !session.id) return;
  await callSupabaseRest('ai_chat_sessions?on_conflict=user_id,id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      id: session.id,
      user_id: session.accountId,
      title: session.title,
      summary: session.summary || '',
      created_at: session.createdAt,
      updated_at: session.updatedAt,
    },
  }).catch(() => {});
}

export async function pushAiChatMessageToSupabase(msg: {
  accountId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}): Promise<void> {
  if (!msg.accountId) return;
  await callSupabaseRest('ai_chat_messages', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      user_id: msg.accountId,
      session_id: msg.sessionId || '',
      role: msg.role,
      content: msg.content,
      created_at: msg.createdAt,
    },
  }).catch(() => {});
}

export async function deleteAiChatFromSupabase(userId: string, sessionId?: string): Promise<void> {
  if (!userId) return;
  const uid = encodeURIComponent(userId);
  if (sessionId) {
    const sid = encodeURIComponent(sessionId);
    await Promise.all([
      callSupabaseRest(`ai_chat_messages?user_id=eq.${uid}&session_id=eq.${sid}`, {
        method: 'DELETE',
      }).catch(() => {}),
      callSupabaseRest(`ai_chat_sessions?user_id=eq.${uid}&id=eq.${sid}`, {
        method: 'DELETE',
      }).catch(() => {}),
    ]);
    return;
  }
  await Promise.all([
    callSupabaseRest(`ai_chat_messages?user_id=eq.${uid}`, {
      method: 'DELETE',
    }).catch(() => {}),
    callSupabaseRest(`ai_chat_sessions?user_id=eq.${uid}`, {
      method: 'DELETE',
    }).catch(() => {}),
  ]);
}
