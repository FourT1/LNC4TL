// ============================================================================
// supabase/config.ts — Hằng kết nối & đọc/lưu cấu hình Supabase (localStorage,
// biến môi trường Vite, mặc định project `luunhatcac`). Không import React.
// ============================================================================

import type { SupabaseAuthConfig } from '../types';

/** Hằng kết nối mặc định của project Supabase `luunhatcac` (`awqzedkkgdyjfsdwmfgf`) */
export const DEFAULT_SUPABASE_URL = 'https://awqzedkkgdyjfsdwmfgf.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF3cXplZGtrZ2R5amZzZHdtZmdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1ODg0MjAsImV4cCI6MjExMjE2NDQyMH0.qHYuK-cLPbDnDyNzgionXJKco43tSoYiEpRmjoOLapQ';

export const SUPABASE_CFG_KEY = 'lnc4tl:supabase_auth_config_v1';

/** Đọc cấu hình Supabase (mặc định trỏ vào project `luunhatcac` nếu chưa tuỳ chỉnh) */
export function getSupabaseConfig(): SupabaseAuthConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SUPABASE_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseAuthConfig>;
        const customUrl = (parsed.url || '').trim().replace(/\/+$/, '');
        const customKey = (parsed.anonKey || '').trim();
        if (customUrl && customKey && parsed.enabled !== false) {
          return {
            url: customUrl,
            anonKey: customKey,
            enabled: true,
            lastSyncedAt: parsed.lastSyncedAt,
          };
        }
      }
    }
  } catch {
    // ignore
  }

  const envUrl = ((import.meta as any).env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const envKey = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const url = envUrl || DEFAULT_SUPABASE_URL;
  const anonKey = envKey || DEFAULT_SUPABASE_ANON_KEY;

  return {
    url,
    anonKey,
    enabled: true,
  };
}

/** Lưu cấu hình Supabase (nếu để trống sẽ tự khôi phục về project mặc định `luunhatcac`) */
export function saveSupabaseConfig(cfg: SupabaseAuthConfig): SupabaseAuthConfig {
  const cleanUrl = (cfg.url || '').trim().replace(/\/+$/, '') || DEFAULT_SUPABASE_URL;
  const cleanKey = (cfg.anonKey || '').trim() || DEFAULT_SUPABASE_ANON_KEY;
  const normalized: SupabaseAuthConfig = {
    url: cleanUrl,
    anonKey: cleanKey,
    enabled: cfg.enabled !== false,
    lastSyncedAt: cfg.lastSyncedAt,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore
  }
  return normalized;
}
