// ============================================================================
// trach_cat_engine.ts — Trạch Cát engine: Chấm điểm ngày cho hồ sơ cá nhân 1–1
// Phân loại ngày thành 4 màu: excellent / good / neutral / caution
// ============================================================================

import type {
  PersonProfile,
  DayScore,
  DayCategory,
  DayScoreFactor,
  LunarDateInfo,
} from './types';
import { DAY_CATEGORY_LABEL } from './day_labels';
import { hasFullNatalProfile } from './auth';
import { getLunarDateInfo } from './calendar_engine';
import { toIsoDate } from './shared/date_format';
import { getDailyHoroscope, getNatalChart } from './tuvi_engine';
import { overlayAtPalace, palacePositionsByName } from './tuvi/liu_nhat';
import { STAR_DESCRIPTIONS, isCatMutagen, isKyMutagen } from './tuvi/star_rules';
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

/** Trọng số 4 yếu tố của điểm ngày (tổng = 1) */
const WEIGHT = { zhi: 0.30, xiu: 0.20, huangDao: 0.15, liuNhat: 0.35 };
/** Điểm trung tính của mỗi yếu tố: cao hơn là kéo lên, thấp hơn là kéo xuống */
const NEUTRAL_SCORE = 50;

/** Các cung trọng yếu dùng để chấm điểm sao Lưu Nhật cá nhân */
const KEY_PALACES = ['Mệnh', 'Tài', 'Quan', 'Thiên Di'];

/** Phân loại ngày dựa trên điểm số tổng hợp (0..100) */
function classifyDay(score: number): { category: DayCategory; colorClass: string } {
  if (score >= THRESHOLDS.excellent) return { category: 'excellent', colorClass: 'cal-excellent' };
  if (score >= THRESHOLDS.good) return { category: 'good', colorClass: 'cal-good' };
  if (score >= THRESHOLDS.neutral) return { category: 'neutral', colorClass: 'cal-neutral' };
  return { category: 'caution', colorClass: 'cal-caution' };
}

/** Câu khuyên ngắn theo nhóm điểm */
const DAY_ADVICE: Record<DayCategory, string> = {
  excellent: 'Thuận lợi khởi sự, gặp gỡ và quyết định việc quan trọng.',
  good: 'Ngày hanh thông, phù hợp triển khai công việc trọng tâm.',
  neutral: 'Nhịp khí bình ổn, phù hợp duy trì công việc thường nhật.',
  caution: 'Nên cẩn trọng, hạn chế khởi sự lớn hoặc quyết định vội.',
};

/** Câu nhận xét đầy đủ: nhãn, điểm và câu khuyên */
function buildDaySummary(category: DayCategory, overall: number, personalized: boolean): string {
  const modeTag = personalized ? '' : ' (thiên khí chung)';
  return `Ngày ${DAY_CATEGORY_LABEL[category]} (${overall} điểm)${modeTag} — ${DAY_ADVICE[category]}`;
}

/**
 * Yếu tố giải thích rõ nhất cho nhãn của ngày: ngày Tốt trở lên lấy điều kéo điểm lên nhiều
 * nhất, ngày còn lại lấy điều kéo xuống nhiều nhất. Không có thì lấy chiều kia; null khi mọi
 * yếu tố đều trung tính.
 */
export function strongestFactor(score: DayScore): DayScoreFactor | null {
  const byImpact = score.factors.filter((f) => f.impact !== 0).sort((a, b) => b.impact - a.impact);
  if (byImpact.length === 0) return null;
  const isGoodDay = score.category === 'excellent' || score.category === 'good';
  return isGoodDay ? byImpact[0] : byImpact[byImpact.length - 1];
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

  const factors: DayScoreFactor[] = [
    { label: `Trực ${lunarInfo.zhi || '?'}`, impact: WEIGHT.zhi * (zhiScore - NEUTRAL_SCORE) },
    { label: `Sao ${lunarInfo.xiu || '?'}`, impact: WEIGHT.xiu * (xiuScore - NEUTRAL_SCORE) },
    {
      label: lunarInfo.isHuangDao ? 'Ngày Hoàng Đạo' : 'Ngày Hắc Đạo',
      impact: WEIGHT.huangDao * (huangDaoScore - NEUTRAL_SCORE),
    },
  ];

  // Trường hợp chưa đủ hồ sơ lá số (thiếu ngày sinh hoặc giờ sinh = -1): chấm điểm lịch chung chuẩn hoá
  if (!profile || !hasFullNatalProfile(profile)) {
    details.push('Lưu Nhật: nhập ngày & giờ sinh để cá nhân hoá');
    const rawGeneral = (zhiScore * WEIGHT.zhi + xiuScore * WEIGHT.xiu + huangDaoScore * WEIGHT.huangDao) / 0.65;
    const overall = Math.max(0, Math.min(100, Math.round(rawGeneral)));
    const { category, colorClass } = classifyDay(overall);
    return {
      overall,
      category,
      colorClass,
      summary: buildDaySummary(category, overall, false),
      advice: DAY_ADVICE[category],
      details,
      factors,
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

      for (const palaceIdx of palacePositionsByName(natalChart, KEY_PALACES)) {
        const overlay = overlayAtPalace(dailyOverlay.palaceOverlays, palaceIdx);
        if (!overlay) continue;

        for (const star of overlay.stars) {
          const desc = STAR_DESCRIPTIONS[star.name];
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
          if (isCatMutagen(mutagen)) {
            catCount++;
          } else if (isKyMutagen(mutagen)) {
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

    factors.push({
      label: `Lưu Nhật (${catCount} sao cát, ${hungCount} sao hung)`,
      impact: WEIGHT.liuNhat * (liuNhatScore - NEUTRAL_SCORE),
    });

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
    zhiScore * WEIGHT.zhi +
    xiuScore * WEIGHT.xiu +
    huangDaoScore * WEIGHT.huangDao +
    liuNhatScore * WEIGHT.liuNhat;
  const overall = Math.max(0, Math.min(100, Math.round(rawPersonal)));
  const { category, colorClass } = classifyDay(overall);

  return {
    overall,
    category,
    colorClass,
    summary: buildDaySummary(category, overall, true),
    advice: DAY_ADVICE[category],
    details,
    factors,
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
        date: toIsoDate(y, m, day),
        score: scoreDayForPerson(y, m, day, profile),
      });
    } catch {
      // Bỏ qua ngày lỗi để không gián đoạn toàn bộ lưới lịch
    }
  }

  return results;
}
