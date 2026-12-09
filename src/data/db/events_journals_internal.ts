// ============================================================================
// db/events_journals_internal.ts — Kiểu hàng dữ liệu & helper nội bộ dùng chung
// cho events_repo / journals_repo / events_journals_sync (không qua barrel db.ts)
// ============================================================================

import type { CalendarEvent, JournalEntry } from '../../core/types';
import { getActiveProfile } from '../profile_store';
import { getCurrentAccountId } from './connection';

export interface EventRow {
  id: number;
  account_id: string;
  client_id: string;
  title: string;
  description: string;
  solar_date: string;
  type: string;
  is_recurring: number;
  created_at: string;
  updated_at?: string;
}

export interface JournalRow {
  id: number;
  account_id: string;
  client_id: string;
  solar_date: string;
  content: string;
  mood: string;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface RemoteEventRow {
  client_id: string;
  title: string;
  description?: string;
  solar_date: string;
  type?: string;
  is_recurring?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface RemoteJournalRow {
  client_id: string;
  solar_date: string;
  content?: string;
  mood?: string;
  tags?: string;
  created_at?: string;
  updated_at?: string;
}

export type CalendarEventInput = Omit<CalendarEvent, 'accountId'> & { accountId?: string };
export type JournalEntryInput = Omit<JournalEntry, 'accountId'> & { accountId?: string };

/** Sinh `client_id` duy nhất (ưu tiên UUID, fallback thời gian + chuỗi ngẫu nhiên) */
export function generateClientId(prefix: 'ev' | 'jn'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function resolveActiveAccountId(explicitAccountId?: string): string | null {
  const id = explicitAccountId || getActiveProfile()?.id || getCurrentAccountId();
  return id && id.trim() ? id.trim() : null;
}

export function requireActiveAccountId(explicitAccountId?: string): string {
  const id = resolveActiveAccountId(explicitAccountId);
  if (!id) {
    throw new Error('Vui lòng đăng nhập để lưu sự kiện hoặc nhật ký cá nhân.');
  }
  return id;
}

export function mapRowToEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    clientId: row.client_id || undefined,
    accountId: row.account_id,
    title: row.title,
    description: row.description,
    solarDate: row.solar_date,
    type: row.type as CalendarEvent['type'],
    isRecurring: row.is_recurring === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    clientId: row.client_id || undefined,
    accountId: row.account_id,
    solarDate: row.solar_date,
    content: row.content,
    mood: row.mood,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
