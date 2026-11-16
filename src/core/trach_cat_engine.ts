// ============================================================================
// trach_cat_engine.ts — Trạch Cát engine: Chấm điểm ngày cho cặp đôi
// Phân loại ngày thành 4 màu: excellent / good / neutral / caution
// ============================================================================

import type {
  PersonProfile,
  CoupleDayScore,
  DayScore,
  DayCategory,
  StarData,
  LunarDateInfo,
} from './types';
import { getLunarDateInfo } from './calendar_engine';
import { getDailyHoroscope, getNatalChart, findPalaceByName } from './tuvi_engine';
import profilesData from '../data/profiles.json';
import rulesData from '../data/rules_dictionary.json';

// ---------------------------------------------------------------------------
// Config from rules_dictionary
// ---------------------------------------------------------------------------

const trachCat = rulesData.trachCatConfig;
const zhiScores: Record<string, number> = trachCat.zhiScores;
const xiuScores: Record<string, number> = trachCat.xiuScores;
const HUANG_DAO_BONUS = trachCat.huangDaoBonus;     // +15
const HAC_DAO_PENALTY = trachCat.hacDaoPenalty;       // -10
const THRESHOLDS = trachCat.categoryThresholds;

const starDescs = rulesData.starDescriptions as Record<
  string,
  { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
>;

// ---------------------------------------------------------------------------
// Category classification
// ---------------------------------------------------------------------------

/** Phân loại ngày dựa trên điểm số */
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

// ---------------------------------------------------------------------------
// Key palace names for Lưu Nhật star analysis
// ---------------------------------------------------------------------------

const KEY_PALACES = ['Mệnh', 'Tài', 'Quan', 'Thiên Di'];

// ---------------------------------------------------------------------------
// Score one person for a given day
// ---------------------------------------------------------------------------

/**
 * Chấm điểm một ngày cho một người.
 * Thuật toán:
 * 1. 12 Trực score — 30%
 * 2. 28 Sao score — 20%
 * 3. Hoàng Đạo / Hắc Đạo — 15%
 * 4. Lưu Nhật star analysis (cát vs hung) — 35%
 */
function scorePersonForDay(
  profile: PersonProfile,
  lunarInfo: LunarDateInfo,
  year: number,
  month: number,
  day: number,
): DayScore {
  const details: string[] = [];

  // --- Component 1: 12 Trực (30%) ---
  const zhiScore = zhiScores[lunarInfo.zhi] ?? 50;
  details.push(`Trực ${lunarInfo.zhi || '?'}: ${zhiScore} điểm`);

  // --- Component 2: 28 Sao (20%) ---
  const xiuScore = xiuScores[lunarInfo.xiu] ?? 50;
  details.push(`Sao ${lunarInfo.xiu || '?'}: ${xiuScore} điểm`);

  // --- Component 3: Hoàng Đạo / Hắc Đạo (15%) ---
  let huangDaoScore: number;
  if (lunarInfo.isHuangDao) {
    huangDaoScore = 50 + HUANG_DAO_BONUS; // 65
    details.push('Ngày Hoàng Đạo (+15)');
  } else {
    huangDaoScore = 50 + HAC_DAO_PENALTY; // 40
    details.push('Ngày Hắc Đạo (-10)');
  }

  // --- Component 4: Lưu Nhật star analysis (35%) ---
  let liuNhatScore = 50; // Start neutral
  try {
    const dateStr = `${year}-${month}-${day}`;
    const horoscope = getDailyHoroscope(profile, dateStr);

    // Count cát vs hung stars in key palaces from the daily overlay
    let catCount = 0;
    let hungCount = 0;
    const dailyOverlay = horoscope.daily;

    if (dailyOverlay?.palaceOverlays?.length > 0) {
      // Get natal chart to find key palace indices
      const natalChart = getNatalChart(profile);

      for (const palaceName of KEY_PALACES) {
        const natalPalace = findPalaceByName(natalChart, palaceName);
        if (!natalPalace) continue;

        const palaceIdx = natalPalace.position;
        const overlay = dailyOverlay.palaceOverlays.find(
          (o) => o.palaceIndex === palaceIdx,
        );

        if (overlay) {
          for (const star of overlay.stars) {
            const desc = starDescs[star.name];
            if (desc) {
              if (desc.nature === 'cát') catCount++;
              else if (desc.nature === 'hung') hungCount++;
            }

            // Tứ Hóa bonus/penalty
            if (star.mutagen) {
              if (star.mutagen.includes('Lộc') || star.mutagen.includes('禄')) {
                catCount += 2;
              } else if (star.mutagen.includes('Kỵ') || star.mutagen.includes('忌')) {
                hungCount += 2;
              }
            }
          }

          // Mutagens on the overlay itself
          for (const mutagen of overlay.mutagens) {
            if (mutagen.includes('Lộc') || mutagen.includes('Quyền') || mutagen.includes('Khoa')) {
              catCount++;
            } else if (mutagen.includes('Kỵ')) {
              hungCount++;
            }
          }
        }
      }
    }

    // Calculate liuNhat score based on cát vs hung ratio
    const total = catCount + hungCount;
    if (total > 0) {
      const ratio = catCount / total;
      liuNhatScore = Math.round(ratio * 100);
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

  // --- Weighted average ---
  const overall = Math.round(
    zhiScore * 0.30 +
    xiuScore * 0.20 +
    huangDaoScore * 0.15 +
    liuNhatScore * 0.35,
  );

  const { category, colorClass, label } = classifyDay(overall);

  return {
    overall,
    category,
    colorClass,
    summary: `${label} (${overall} điểm)`,
    details,
  };
}

// ---------------------------------------------------------------------------
// Main: scoreDayForCouple
// ---------------------------------------------------------------------------

/**
 * Chấm điểm một ngày cho cả cặp đôi T & L.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 * @param day - Ngày dương lịch
 */
export function scoreDayForCouple(
  year: number,
  month: number,
  day: number,
): CoupleDayScore {
  const profileT = profilesData.T as PersonProfile;
  const profileL = profilesData.L as PersonProfile;

  const lunarInfo = getLunarDateInfo(year, month, day);
  const scoreT = scorePersonForDay(profileT, lunarInfo, year, month, day);
  const scoreL = scorePersonForDay(profileL, lunarInfo, year, month, day);

  // Combined score: average of T & L, with bonus if both are good
  let combinedOverall = Math.round((scoreT.overall + scoreL.overall) / 2);

  // Synergy bonus: if both scores are ≥ 70, add bonus
  if (scoreT.overall >= 70 && scoreL.overall >= 70) {
    combinedOverall = Math.min(100, combinedOverall + 5);
  }
  // Synergy penalty: if both are < 40, extra penalty
  if (scoreT.overall < 40 && scoreL.overall < 40) {
    combinedOverall = Math.max(0, combinedOverall - 3);
  }

  const { category, colorClass, label } = classifyDay(combinedOverall);

  const combinedDetails = [
    `T: ${scoreT.overall} điểm (${scoreT.summary})`,
    `L: ${scoreL.overall} điểm (${scoreL.summary})`,
  ];

  // Generate brief Vietnamese summary
  let combinedSummary: string;
  switch (category) {
    case 'excellent':
      combinedSummary = `${label} — Ngày tuyệt vời cho cả hai! Phù hợp khởi sự, gặp gỡ, quyết định lớn.`;
      break;
    case 'good':
      combinedSummary = `${label} — Ngày thuận lợi, nên tận dụng làm việc quan trọng.`;
      break;
    case 'neutral':
      combinedSummary = `${label} — Ngày bình thường, tiến hành công việc bình ổn.`;
      break;
    case 'caution':
    default:
      combinedSummary = `${label} — Nên cẩn trọng, hạn chế khởi sự quan trọng.`;
      break;
  }

  const combined: DayScore = {
    overall: combinedOverall,
    category,
    colorClass,
    summary: combinedSummary,
    details: combinedDetails,
  };

  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    date: dateStr,
    scoreT,
    scoreL,
    combined,
  };
}

// ---------------------------------------------------------------------------
// Helper: scoreMonth
// ---------------------------------------------------------------------------

/**
 * Chấm điểm tất cả ngày trong một tháng.
 * @param year - Năm dương lịch
 * @param month - Tháng dương lịch (1-12)
 */
export function scoreMonth(year: number, month: number): CoupleDayScore[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const results: CoupleDayScore[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    results.push(scoreDayForCouple(year, month, day));
  }

  return results;
}

/**
 * Chấm điểm tháng kèm 6-7 ngày đệm trước/sau (dùng cho lưới lịch).
 * @param month0 - Tháng dương lịch (0-11)
 */
export function scorePaddedMonth(year: number, month0: number): CoupleDayScore[] {
  const results: CoupleDayScore[] = [];
  const end = new Date(year, month0 + 1, 7);
  for (let d = new Date(year, month0, -6); d <= end; d.setDate(d.getDate() + 1)) {
    try {
      results.push(scoreDayForCouple(d.getFullYear(), d.getMonth() + 1, d.getDate()));
    } catch {
      // Bỏ qua ngày lỗi
    }
  }
  return results;
}
