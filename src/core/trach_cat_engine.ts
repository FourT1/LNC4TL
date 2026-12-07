// ============================================================================
// trach_cat_engine.ts — Trạch Cát engine: Chấm điểm ngày cho hồ sơ cá nhân 1–1
// Phân loại ngày thành 4 màu: excellent / good / neutral / caution
// ============================================================================

import type {
  PersonProfile,
  DayScore,
  DayCategory,
  LunarDateInfo,
} from './types';
import { hasFullNatalProfile } from './auth';
import { getLunarDateInfo } from './calendar_engine';
import { getDailyHoroscope, getNatalChart, findPalaceByName } from './tuvi_engine';
import rulesData from '../data/rules_dictionary.json';

/** Kết quả chấm điểm 1 ngày kèm chuỗi ngày chuẩn ISO 'YYYY-MM-DD' */
export interface DatedDayScore {
  date: string;
  score: DayScore;
}

// ---------------------------------------------------------------------------
// Cấu hình trọng số & ngưỡng phân loại từ rules_dictionary.json
// ---------------------------------------------------------------------------

const trachCat = rulesData.trachCatConfig;
const zhiScores: Record<string, number> = trachCat.zhiScores;
const xiuScores: Record<string, number> = trachCat.xiuScores;
const HUANG_DAO_BONUS = trachCat.huangDaoBonus; // +15
const HAC_DAO_PENALTY = trachCat.hacDaoPenalty; // -10
const THRESHOLDS = trachCat.categoryThresholds;

const starDescs = rulesData.starDescriptions as Record<
  string,
  { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
>;

/** Các cung trọng yếu dùng để chấm điểm sao Lưu Nhật cá nhân */
const KEY_PALACES = ['Mệnh', 'Tài', 'Quan', 'Thiên Di'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Phân loại ngày dựa trên điểm số tổng hợp (0..100) */
function classifyDay(score: number): { category: DayCategory; colorClass: string; label: string } {
  if (score >= THRESHOLDS.excellent) {
    return { category: 'excellent', colorClass: 'cal-excellent', label: 'Ngày Đại Cát' };
  }
  if (score >= THRESHOLDS.good) {
    return { category: 'good', colorClass: 'cal-good', label: 'Ngày Tốt' };
  }
  if (score >= THRESHOLDS.neutral) {
    return { category: 'neutral', colorClass: 'cal-neutral', label: 'Ngày Bình' };
  }
  return { category: 'caution', colorClass: 'cal-caution', label: 'Ngày Cần Tránh' };
}

/** Tạo câu nhận xét ngắn gọn bằng tiếng Việt theo nhóm điểm */
function buildDaySummary(category: DayCategory, label: string, overall: number, personalized: boolean): string {
  const modeTag = personalized ? '' : ' (thiên khí chung)';
  switch (category) {
    case 'excellent':
      return `${label} (${overall} điểm)${modeTag} — Thuận lợi khởi sự, gặp gỡ và quyết định việc quan trọng.`;
    case 'good':
      return `${label} (${overall} điểm)${modeTag} — Ngày hanh thông, phù hợp triển khai công việc trọng tâm.`;
    case 'neutral':
      return `${label} (${overall} điểm)${modeTag} — Nhịp khí bình ổn, phù hợp duy trì công việc thường nhật.`;
    case 'caution':
    default:
      return `${label} (${overall} điểm)${modeTag} — Nên cẩn trọng, hạn chế khởi sự lớn hoặc quyết định vội.`;
  }
}

/**
 * Chấm điểm một ngày từ dữ liệu Âm lịch đã tính sẵn.
 * Công thức:
 * - Đủ ngày sinh + giờ sinh (0..12): 12 Trực 30% + 28 Sao 20% + Hoàng Đạo 15% + Lưu Nhật 35%.
 * - Chưa đủ ngày/giờ sinh (hoặc giờ sinh -1): chuẩn hoá 3 thành phần lịch chung
 *   (zhiScore * 0.30 + xiuScore * 0.20 + huangDaoScore * 0.15) / 0.65.
 */
function scorePersonWithLunarInfo(
  lunarInfo: LunarDateInfo,
  year: number,
  month: number,
  day: number,
  profile?: PersonProfile | null,
): DayScore {
  const details: string[] = [];

  // 1. Điểm 12 Trực (trọng số 30%)
  const zhiScore = zhiScores[lunarInfo.zhi] ?? 50;
  details.push(`Trực ${lunarInfo.zhi || '?'}: ${zhiScore} điểm`);

  // 2. Điểm 28 Sao Nhị Thập Bát Tú (trọng số 20%)
  const xiuScore = xiuScores[lunarInfo.xiu] ?? 50;
  details.push(`Sao ${lunarInfo.xiu || '?'}: ${xiuScore} điểm`);

  // 3. Điểm Hoàng Đạo / Hắc Đạo (trọng số 15%)
  let huangDaoScore: number;
  if (lunarInfo.isHuangDao) {
    huangDaoScore = 50 + HUANG_DAO_BONUS; // 65
    details.push('Ngày Hoàng Đạo (+15)');
  } else {
    huangDaoScore = 50 + HAC_DAO_PENALTY; // 40
    details.push('Ngày Hắc Đạo (-10)');
  }

  // Trường hợp chưa đủ hồ sơ lá số (thiếu ngày sinh hoặc giờ sinh = -1): chấm điểm lịch chung chuẩn hoá
  if (!profile || !hasFullNatalProfile(profile)) {
    details.push('Lưu Nhật: nhập ngày & giờ sinh để cá nhân hoá');
    const rawGeneral = (zhiScore * 0.30 + xiuScore * 0.20 + huangDaoScore * 0.15) / 0.65;
    const overall = Math.max(0, Math.min(100, Math.round(rawGeneral)));
    const { category, colorClass, label } = classifyDay(overall);
    return {
      overall,
      category,
      colorClass,
      summary: buildDaySummary(category, label, overall, false),
      details,
    };
  }

  // 4. Điểm sao Lưu Nhật cá nhân trên 4 cung trọng yếu (trọng số 35%)
  let liuNhatScore = 50;
  try {
    const dateStr = `${year}-${month}-${day}`;
    const horoscope = getDailyHoroscope(profile, dateStr);
    const dailyOverlay = horoscope.daily;

    let catCount = 0;
    let hungCount = 0;

    if (dailyOverlay?.palaceOverlays?.length > 0) {
      const natalChart = getNatalChart(profile);

      for (const palaceName of KEY_PALACES) {
        const natalPalace = findPalaceByName(natalChart, palaceName);
        if (!natalPalace) continue;

        const palaceIdx = natalPalace.position;
        const overlay = dailyOverlay.palaceOverlays.find((o) => o.palaceIndex === palaceIdx);
        if (!overlay) continue;

        for (const star of overlay.stars) {
          const desc = starDescs[star.name];
          if (desc) {
            if (desc.nature === 'cát') catCount++;
            else if (desc.nature === 'hung') hungCount++;
          }

          // Cộng/trừ trọng số Tứ Hóa đi kèm sao lưu
          if (star.mutagen) {
            if (star.mutagen.includes('Lộc') || star.mutagen.includes('禄')) {
              catCount += 2;
            } else if (star.mutagen.includes('Kỵ') || star.mutagen.includes('忌')) {
              hungCount += 2;
            }
          }
        }

        // Tứ Hóa lưu kích hoạt trên chính tinh/phụ tinh gốc tại cung
        for (const mutagen of overlay.mutagens) {
          if (mutagen.includes('Lộc') || mutagen.includes('Quyền') || mutagen.includes('Khoa')) {
            catCount++;
          } else if (mutagen.includes('Kỵ')) {
            hungCount++;
          }
        }
      }
    }

    // Quy đổi tỷ lệ cát / (cát + hung) sang thang điểm 0..100
    const total = catCount + hungCount;
    if (total > 0) {
      liuNhatScore = Math.round((catCount / total) * 100);
    }

    if (catCount > hungCount) {
      details.push(`Lưu Nhật: ${catCount} sao cát, ${hungCount} sao hung — tốt`);
    } else if (hungCount > catCount) {
      details.push(`Lưu Nhật: ${catCount} sao cát, ${hungCount} sao hung — cần lưu ý`);
    } else {
      details.push(`Lưu Nhật: ${catCount} sao cát, ${hungCount} sao hung — bình`);
    }
  } catch (error) {
    console.warn(`[trach_cat] Không thể phân tích Lưu Nhật cho ${profile.id}:`, error);
    details.push('Lưu Nhật: chưa xác định');
  }

  // Điểm tổng hợp cá nhân hoá (30% Trực + 20% Sao + 15% Hoàng Đạo + 35% Lưu Nhật)
  const rawPersonal =
    zhiScore * 0.30 +
    xiuScore * 0.20 +
    huangDaoScore * 0.15 +
    liuNhatScore * 0.35;
  const overall = Math.max(0, Math.min(100, Math.round(rawPersonal)));
  const { category, colorClass, label } = classifyDay(overall);

  return {
    overall,
    category,
    colorClass,
    summary: buildDaySummary(category, label, overall, true),
    details,
  };
}

/**
 * Chấm điểm một ngày dương lịch cho chủ tài khoản (hoặc điểm lịch chung khi chưa đủ ngày giờ sinh).
 */
export function scoreDayForPerson(
  year: number,
  month: number,
  day: number,
  profile?: PersonProfile | null,
): DayScore {
  const lunarInfo = getLunarDateInfo(year, month, day);
  return scorePersonWithLunarInfo(lunarInfo, year, month, day, profile);
}

/**
 * Chấm điểm tất cả các ngày trong một tháng dương lịch (month: 1..12).
 */
export function scoreMonth(
  year: number,
  month: number,
  profile?: PersonProfile | null,
): DatedDayScore[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const results: DatedDayScore[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    results.push({
      date: formatDateKey(year, month, day),
      score: scoreDayForPerson(year, month, day, profile),
    });
  }

  return results;
}

/**
 * Chấm điểm tháng kèm 6–7 ngày đệm trước/sau (dùng cho lưới lịch tháng, month0: 0..11).
 */
export function scorePaddedMonth(
  year: number,
  month0: number,
  profile?: PersonProfile | null,
): DatedDayScore[] {
  const results: DatedDayScore[] = [];
  const end = new Date(year, month0 + 1, 7);

  for (let d = new Date(year, month0, -6); d <= end; d.setDate(d.getDate() + 1)) {
    try {
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const day = d.getDate();
      results.push({
        date: formatDateKey(y, m, day),
        score: scoreDayForPerson(y, m, day, profile),
      });
    } catch {
      // Bỏ qua ngày lỗi để không gián đoạn toàn bộ lưới lịch
    }
  }

  return results;
}

/**
 * Chấm điểm một dải ngày liên tiếp tính từ `startDate` trong `days` ngày.
 */
export function scoreDateRange(
  startDate: Date,
  days: number,
  profile?: PersonProfile | null,
): DatedDayScore[] {
  const results: DatedDayScore[] = [];
  const totalDays = Math.max(0, Math.floor(days));
  const base = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());

  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    try {
      const y = cur.getFullYear();
      const m = cur.getMonth() + 1;
      const day = cur.getDate();
      results.push({
        date: formatDateKey(y, m, day),
        score: scoreDayForPerson(y, m, day, profile),
      });
    } catch {
      // Bỏ qua ngày lỗi
    }
  }

  return results;
}
