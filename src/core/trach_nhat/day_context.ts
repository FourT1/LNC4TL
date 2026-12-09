// ============================================================================
// trach_nhat/day_context.ts — Cache dữ liệu ngày: mỗi ngày chỉ dựng Solar/Lunar
// một lần cho cả phiên quét
// ============================================================================
import { Solar } from 'lunar-typescript';
import { getLunarDateInfo } from '../calendar_engine';
import type { LunarDateInfo } from '../types';
import { toDateKey } from './date_helpers';

export interface DayContext {
  info: LunarDateInfo;
  /** Danh sách việc Nghi (宜) gốc chữ Hán */
  nghi: string[];
  /** Danh sách việc Kỵ (忌) gốc chữ Hán */
  ky: string[];
}

const CONTEXT_CACHE_LIMIT = 2200;
const contextCache = new Map<string, DayContext>();

export function getDayContext(date: Date): DayContext {
  const key = toDateKey(date);
  const hit = contextCache.get(key);
  if (hit) return hit;

  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();

  const info = getLunarDateInfo(y, m, d);
  let nghi: string[] = [];
  let ky: string[] = [];
  try {
    const lunar = Solar.fromYmd(y, m, d).getLunar();
    nghi = lunar.getDayYi() || [];
    ky = lunar.getDayJi() || [];
  } catch {
    // Không có dữ liệu Nghi/Kỵ → vẫn chấm theo các tiêu chí khác
  }

  const ctx: DayContext = { info, nghi, ky };
  if (contextCache.size >= CONTEXT_CACHE_LIMIT) contextCache.clear();
  contextCache.set(key, ctx);
  return ctx;
}
