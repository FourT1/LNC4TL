// ============================================================================
// trach_nhat/tuoi.ts — Tuổi cá nhân & đối phương: Can Chi năm sinh và quan hệ
// Xung / Hại / Hợp với Chi của ngày
// ============================================================================
import { validateSolarBirthDate } from '../auth';
import { getLunarDateInfo } from '../calendar_engine';
import { LUC_HAI, LUC_HOP, LUC_XUNG, TAM_HOP } from '../calendar/can_chi';
import { parseDmy } from '../shared/date_format';
import { safeTrim } from '../shared/text';
import type { LunarDateInfo } from '../types';
import type { QuanHeTuoi, TuoiInfo } from './types';

/** Lấy Chi của ngày từ chuỗi Can Chi tiếng Việt ("Kỷ Tỵ" → "Tỵ"). */
export function getDayChi(info: LunarDateInfo): string {
  const parts = String(info.dayCanChi || '').trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

/** Quan hệ giữa Chi tuổi và Chi ngày (ưu tiên: Xung → Hại → Lục Hợp → Tam Hợp). */
export function getQuanHeTuoi(tuoiChi: string, dayChi: string): QuanHeTuoi | null {
  if (!tuoiChi || !dayChi) return null;
  if (LUC_XUNG[tuoiChi] === dayChi) return 'lucXung';
  if (LUC_HAI[tuoiChi] === dayChi) return 'lucHai';
  if (LUC_HOP[tuoiChi] === dayChi) return 'lucHop';
  if ((TAM_HOP[tuoiChi] || []).includes(dayChi)) return 'tamHop';
  return null;
}

/**
 * Tính thông tin Can Chi năm sinh Âm lịch từ chuỗi ngày sinh Dương lịch `dd/mm/yyyy`.
 * Trả về `null` nếu ngày sinh rỗng hoặc không hợp lệ.
 */
export function buildTuoiInfoFromSolarDate(
  solarBirthDate: string,
  label = 'Bản mệnh',
): TuoiInfo | null {
  const trimmed = safeTrim(solarBirthDate);
  if (!validateSolarBirthDate(trimmed)) return null;
  const parts = parseDmy(trimmed);
  if (!parts || !parts.day || !parts.month || !parts.year) return null;
  try {
    const info = getLunarDateInfo(parts.year, parts.month, parts.day);
    const canChi = String(info.yearCanChi || '').trim();
    const chi = canChi.split(/\s+/).pop() || '';
    if (!canChi || !chi) return null;
    return {
      label: safeTrim(label) || 'Bản mệnh',
      canChi,
      chi,
    };
  } catch {
    return null;
  }
}
