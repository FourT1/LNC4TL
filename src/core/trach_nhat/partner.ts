// ============================================================================
// trach_nhat/partner.ts — Đánh giá sao Lưu Nhật tại cung Mệnh & Phu Thê của
// đối phương (mục Hôn nhân)
// ============================================================================
import { isValidBirthTimeIndex, validateSolarBirthDate } from '../auth';
import { getDailyHoroscope, getNatalChart } from '../tuvi_engine';
import { overlayAtPalace, palacePositionsByName } from '../tuvi/liu_nhat';
import { STAR_DESCRIPTIONS, isCatMutagen, isKyMutagen } from '../tuvi/star_rules';
import { safeTrim } from '../shared/text';
import type { NatalChart, PersonProfile } from '../types';
import type { LyDoDiem, PartnerTempInput } from './types';

/** Điểm cộng/trừ từng sao & Tứ Hóa Lưu Nhật đối phương (giới hạn tổng trong [-12, +12]) */
const PARTNER_LIU_NHAT_WEIGHT = {
  catStar: 2,
  hungStar: -2,
  catMutagen: 3,
  kyMutagen: -4,
  minDelta: -12,
  maxDelta: 12,
} as const;

/** Hai cung được xét cho Hôn nhân */
const PARTNER_PALACES = ['Mệnh', 'Phu Thê'];

const PARTNER_CHART_CACHE_LIMIT = 24;
const partnerChartCache = new Map<string, { profile: PersonProfile; chart: NatalChart }>();

function getCachedPartnerChart(
  partner: PartnerTempInput,
): { profile: PersonProfile; chart: NatalChart } | null {
  const birthDate = safeTrim(partner.solarBirthDate);
  if (!validateSolarBirthDate(birthDate) || !isValidBirthTimeIndex(partner.birthTimeIndex)) {
    return null;
  }
  const gender: '男' | '女' = partner.gender === '女' ? '女' : '男';
  const partnerFingerprint = `${birthDate}|${gender}|${partner.birthTimeIndex}`;
  const hit = partnerChartCache.get(partnerFingerprint);
  if (hit) return hit;

  const profile: PersonProfile = {
    id: 'temp_partner',
    name: 'Đối phương',
    gender,
    solarBirthDate: birthDate,
    birthTimeIndex: partner.birthTimeIndex,
    avatar: '💍',
  };
  const chart = getNatalChart(profile);
  if (!chart.palaces.length) return null;

  const entry = { profile, chart };
  if (partnerChartCache.size >= PARTNER_CHART_CACHE_LIMIT) {
    partnerChartCache.clear();
  }
  partnerChartCache.set(partnerFingerprint, entry);
  return entry;
}

/**
 * Chấm điểm sao Lưu Nhật & Tứ Hóa Lưu Nhật tại 2 cung Mệnh và Phu Thê của đối phương.
 * Tổng điểm điều chỉnh được kẹp an toàn trong khoảng [-12, +12].
 */
export function evaluatePartnerMarriageLiuNhat(
  partner: PartnerTempInput,
  dateKey: string,
): LyDoDiem | null {
  const cached = getCachedPartnerChart(partner);
  if (!cached) return null;

  const horo = getDailyHoroscope(cached.profile, dateKey);
  const overlays = horo.daily?.palaceOverlays;
  if (!Array.isArray(overlays) || overlays.length === 0) return null;

  const targetIndices = palacePositionsByName(cached.chart, PARTNER_PALACES, true);
  if (targetIndices.length === 0) return null;

  let rawDelta = 0;
  const catHighlights: string[] = [];
  const hungHighlights: string[] = [];

  for (const palaceIdx of targetIndices) {
    const ov = overlayAtPalace(overlays, palaceIdx);
    if (!ov) continue;

    for (const star of ov.stars) {
      const desc = STAR_DESCRIPTIONS[star.name];
      if (desc?.nature === 'cát') {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.catStar;
        if (!catHighlights.includes(star.name)) catHighlights.push(star.name);
      } else if (desc?.nature === 'hung') {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.hungStar;
        if (!hungHighlights.includes(star.name)) hungHighlights.push(star.name);
      }

      if (star.mutagen) {
        if (isCatMutagen(star.mutagen)) {
          rawDelta += PARTNER_LIU_NHAT_WEIGHT.catMutagen;
          const tag = `${star.name} Hóa ${star.mutagen}`;
          if (!catHighlights.includes(tag)) catHighlights.push(tag);
        } else if (isKyMutagen(star.mutagen)) {
          rawDelta += PARTNER_LIU_NHAT_WEIGHT.kyMutagen;
          const tag = `${star.name} Hóa Kỵ`;
          if (!hungHighlights.includes(tag)) hungHighlights.push(tag);
        }
      }
    }

    for (const mutagen of ov.mutagens) {
      if (isCatMutagen(mutagen)) {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.catMutagen;
        if (!catHighlights.includes(mutagen)) catHighlights.push(mutagen);
      } else if (isKyMutagen(mutagen)) {
        rawDelta += PARTNER_LIU_NHAT_WEIGHT.kyMutagen;
        if (!hungHighlights.includes(mutagen)) hungHighlights.push(mutagen);
      }
    }
  }

  const diem = Math.max(
    PARTNER_LIU_NHAT_WEIGHT.minDelta,
    Math.min(PARTNER_LIU_NHAT_WEIGHT.maxDelta, rawDelta),
  );

  const summaryParts: string[] = [];
  if (catHighlights.length > 0) {
    summaryParts.push(`cát: ${catHighlights.slice(0, 3).join(', ')}`);
  }
  if (hungHighlights.length > 0) {
    summaryParts.push(`lưu ý: ${hungHighlights.slice(0, 3).join(', ')}`);
  }
  const detailSuffix = summaryParts.length > 0 ? ` (${summaryParts.join('; ')})` : '';

  if (diem > 0) {
    return {
      huong: 'cong',
      text: `Lưu Nhật cung Mệnh & Phu Thê đối phương cát lợi${detailSuffix}`,
      diem,
    };
  }
  if (diem < 0) {
    return {
      huong: 'tru',
      text: `Lưu Nhật cung Mệnh & Phu Thê đối phương vướng sát/kỵ${detailSuffix}`,
      diem,
    };
  }
  return {
    huong: 'cong',
    text: `Lưu Nhật cung Mệnh & Phu Thê đối phương cân bằng${detailSuffix}`,
    diem: 0,
  };
}
