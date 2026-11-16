// ============================================================================
// synastry_engine.ts — Đối chiếu hợp duyên cặp đôi (T & L)
// So sánh 2 lá số Tử Vi để đánh giá tương hợp
// ============================================================================

import type {
  SynastryResult,
  SinglePersonSynastryView,
  PersonId,
  NatalChart,
  PalaceData,
  StarData,
  WuxingRelation,
} from './types';
import { getNatalChart, findPalaceByName, getAllStarsInPalace } from './tuvi_engine';
import profilesData from '../data/profiles.json';
import rulesData from '../data/rules_dictionary.json';

// ---------------------------------------------------------------------------
// Internal: Extract Ngũ Hành from fiveElement string
// ---------------------------------------------------------------------------

/** Trích xuất hành (Kim/Mộc/Thủy/Hỏa/Thổ) từ chuỗi Ngũ Hành Cục */
function extractElement(fiveElement: string): string {
  const elements = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'];
  for (const el of elements) {
    if (fiveElement.includes(el)) return el;
  }
  // If can't extract, return the full string
  return fiveElement;
}

// ---------------------------------------------------------------------------
// Sub-analysis 1: Ngũ Hành Tương Hợp
// ---------------------------------------------------------------------------

/** Phân tích tương hợp Ngũ Hành Cục giữa T và L */
function analyzeWuxingCompatibility(
  chartT: NatalChart,
  chartL: NatalChart,
): SynastryResult['wuxingCompatibility'] {
  const elementT = extractElement(chartT.fiveElement);
  const elementL = extractElement(chartL.fiveElement);

  const wuxingRelations = rulesData.wuxingRelations as unknown as WuxingRelation[];

  // Find matching relation (try both directions)
  let relation = wuxingRelations.find(
    (r) => r.from === elementT && r.to === elementL,
  );
  if (!relation) {
    relation = wuxingRelations.find(
      (r) => r.from === elementL && r.to === elementT,
    );
  }

  const score = relation?.score ?? 50;
  const relType = relation?.relation ?? 'bình hòa';

  // Generate Vietnamese description
  let description: string;
  switch (relType) {
    case 'tương sinh':
      description = `${elementT} và ${elementL} tương sinh — mối quan hệ nuôi dưỡng, ` +
        `hỗ trợ lẫn nhau. Đây là tổ hợp rất thuận lợi, hai người bổ sung năng lượng cho nhau.`;
      break;
    case 'tương khắc':
      description = `${elementT} và ${elementL} tương khắc — có thể xuất hiện mâu thuẫn ` +
        `và thử thách. Cần sự thấu hiểu và nhường nhịn để hóa giải xung đột.`;
      break;
    case 'bình hòa':
    default:
      description = `${elementT} và ${elementL} bình hòa — mối quan hệ ổn định, ` +
        `không quá nổi bật nhưng bền vững. Hai người có nhịp sống tương đồng.`;
      break;
  }

  return {
    elementT,
    elementL,
    relationship: relType,
    score,
    description,
  };
}

// ---------------------------------------------------------------------------
// Sub-analysis 2: Cung Mệnh – Thê tương tác
// ---------------------------------------------------------------------------

/** Phân tích tương tác giữa cung Mệnh và cung Phu Thê */
function analyzePalaceInteraction(
  chartT: NatalChart,
  chartL: NatalChart,
): SynastryResult['palaceInteraction'] {
  const highlights: string[] = [];
  let score = 60; // Base score

  const starDescs = rulesData.starDescriptions as Record<string, { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }>;

  // T's Mệnh vs L's Phu Thê
  const menhT = findPalaceByName(chartT, 'Mệnh');
  const theL = findPalaceByName(chartL, 'Phu') ?? findPalaceByName(chartL, 'Thê');

  // L's Mệnh vs T's Phu Thê
  const menhL = findPalaceByName(chartL, 'Mệnh');
  const theT = findPalaceByName(chartT, 'Phu') ?? findPalaceByName(chartT, 'Thê');

  // Analyze T's Mệnh stars appearing in L's Thê context
  if (menhT && theL) {
    const starsInMenhT = getAllStarsInPalace(menhT);
    const starsInTheL = getAllStarsInPalace(theL);

    // Check for auspicious stars in Phu Thê palace
    for (const star of starsInTheL) {
      const desc = starDescs[star.name];
      if (desc) {
        if (desc.nature === 'cát') {
          score += 3;
          highlights.push(`Cung Phu Thê của L có ${star.name} (${desc.shortDesc}) — thuận lợi tình duyên`);
        } else if (desc.nature === 'hung') {
          score -= 3;
          highlights.push(`Cung Phu Thê của L có ${star.name} (${desc.shortDesc}) — cần lưu ý`);
        }
      }

      // Check brightness bonus
      if (star.brightness === '旺' || star.brightness === '庙' ||
          star.brightness === 'Vượng' || star.brightness === 'Miếu') {
        score += 2;
      } else if (star.brightness === '陷' || star.brightness === 'Hãm') {
        score -= 2;
      }
    }

    // Look for common stars between T's Mệnh and L's Thê → extra harmony
    const commonStars = starsInMenhT.filter((s) =>
      starsInTheL.some((t) => t.name === s.name),
    );
    if (commonStars.length > 0) {
      score += commonStars.length * 4;
      highlights.push(
        `Sao trùng hợp giữa Mệnh T và Phu Thê L: ${commonStars.map((s) => s.name).join(', ')} — duyên phận tiền định`,
      );
    }
  }

  // Analyze L's Mệnh stars appearing in T's Thê context
  if (menhL && theT) {
    const starsInTheT = getAllStarsInPalace(theT);

    for (const star of starsInTheT) {
      const desc = starDescs[star.name];
      if (desc) {
        if (desc.nature === 'cát') {
          score += 3;
          highlights.push(`Cung Phu Thê của T có ${star.name} (${desc.shortDesc}) — thuận lợi`);
        } else if (desc.nature === 'hung') {
          score -= 3;
          highlights.push(`Cung Phu Thê của T có ${star.name} (${desc.shortDesc}) — cần chú ý`);
        }
      }
    }
  }

  // Check special positive combos in both Thê palaces
  const specialPositive = ['Hồng Loan', 'Thiên Hỉ', 'Đào Hoa', 'Thiên Phúc'];
  for (const palace of [theT, theL]) {
    if (palace) {
      const allStars = getAllStarsInPalace(palace);
      for (const star of allStars) {
        if (specialPositive.includes(star.name)) {
          score += 5;
          highlights.push(`${palace.name} có ${star.name} — rất tốt cho tình duyên`);
        }
      }
    }
  }

  // Clamp score
  score = Math.max(0, Math.min(100, score));

  const description = highlights.length > 0
    ? `Phân tích tương tác giữa cung Mệnh và cung Phu Thê cho thấy ${highlights.length > 3 ? 'nhiều' : 'một số'} điểm đáng chú ý.`
    : 'Không tìm thấy tương tác đặc biệt giữa cung Mệnh và Phu Thê.';

  return { description, highlights, score };
}

// ---------------------------------------------------------------------------
// Sub-analysis 3: Phi Tinh Tứ Hóa liên cung
// ---------------------------------------------------------------------------

/** Phân tích Phi Tinh Tứ Hóa giữa 2 lá số */
function analyzePhiTinh(
  chartT: NatalChart,
  chartL: NatalChart,
): SynastryResult['phiTinhAnalysis'] {
  const highlights: string[] = [];
  let score = 60; // Base

  const tuHoa = ['Hóa Lộc', 'Lộc', '化禄'];
  const tuQuyen = ['Hóa Quyền', 'Quyền', '化权'];
  const tuKhoa = ['Hóa Khoa', 'Khoa', '化科'];
  const tuKy = ['Hóa Kỵ', 'Kỵ', '化忌'];

  function hasMutagen(mutagen: string, targets: string[]): boolean {
    return targets.some((t) => mutagen.includes(t));
  }

  // Check each person's stars for Tứ Hóa
  function analyzeChartMutagens(
    sourceChart: NatalChart,
    targetChart: NatalChart,
    sourceLabel: string,
    targetLabel: string,
  ) {
    for (const palace of sourceChart.palaces) {
      const allStars = getAllStarsInPalace(palace);
      for (const star of allStars) {
        if (!star.mutagen) continue;

        // Find if the same star exists in target's Phu Thê palace
        const targetThe = findPalaceByName(targetChart, 'Phu') ?? findPalaceByName(targetChart, 'Thê');

        if (targetThe) {
          const targetStars = getAllStarsInPalace(targetThe);
          const matchInThePalace = targetStars.find((s) => s.name === star.name);

          if (matchInThePalace) {
            if (hasMutagen(star.mutagen, tuHoa)) {
              score += 12;
              highlights.push(
                `${star.name} Hóa Lộc từ ${sourceLabel} chiếu vào cung Phu Thê ${targetLabel} — cực kỳ tốt đẹp, tài lộc dồi dào trong hôn nhân`,
              );
            }
            if (hasMutagen(star.mutagen, tuQuyen)) {
              score += 8;
              highlights.push(
                `${star.name} Hóa Quyền từ ${sourceLabel} liên kết cung Thê ${targetLabel} — quyền lực, chủ động trong tình cảm`,
              );
            }
            if (hasMutagen(star.mutagen, tuKhoa)) {
              score += 6;
              highlights.push(
                `${star.name} Hóa Khoa từ ${sourceLabel} chiếu cung Thê ${targetLabel} — danh tiếng, được mọi người ngưỡng mộ`,
              );
            }
            if (hasMutagen(star.mutagen, tuKy)) {
              score -= 10;
              highlights.push(
                `${star.name} Hóa Kỵ từ ${sourceLabel} xung vào cung Thê ${targetLabel} — thử thách, cần kiên nhẫn hóa giải`,
              );
            }
          }
        }

        // Also check cross-activation with Mệnh palace
        const targetMenh = findPalaceByName(targetChart, 'Mệnh');
        if (targetMenh) {
          const targetMenhStars = getAllStarsInPalace(targetMenh);
          const matchInMenh = targetMenhStars.find((s) => s.name === star.name);

          if (matchInMenh) {
            if (hasMutagen(star.mutagen, tuHoa)) {
              score += 8;
              highlights.push(
                `${star.name} Hóa Lộc từ ${sourceLabel} kết nối Mệnh cung ${targetLabel} — quý nhân tương phùng`,
              );
            }
            if (hasMutagen(star.mutagen, tuKy)) {
              score -= 6;
              highlights.push(
                `${star.name} Hóa Kỵ từ ${sourceLabel} xung Mệnh ${targetLabel} — cần thấu hiểu sâu sắc`,
              );
            }
          }
        }
      }
    }
  }

  analyzeChartMutagens(chartT, chartL, 'T', 'L');
  analyzeChartMutagens(chartL, chartT, 'L', 'T');

  // If no special Tứ Hóa interactions found, give neutral assessment
  if (highlights.length === 0) {
    highlights.push('Không phát hiện Tứ Hóa liên cung đặc biệt — mối duyên bình ổn, ít biến động lớn.');
  }

  score = Math.max(0, Math.min(100, score));

  const description = score >= 70
    ? 'Phi tinh Tứ Hóa cho thấy mối liên kết mạnh mẽ giữa hai lá số.'
    : score >= 50
      ? 'Phi tinh Tứ Hóa ở mức trung bình — có kết nối nhưng không quá nổi bật.'
      : 'Phi tinh Tứ Hóa cho thấy một số thử thách cần vượt qua.';

  return { description, highlights, score };
}

// ---------------------------------------------------------------------------
// Main: analyzeSynastry
// ---------------------------------------------------------------------------

/**
 * Phân tích tổng hợp hợp duyên giữa T và L.
 * Tính điểm tổng hợp và xếp loại.
 */
export function analyzeSynastry(): SynastryResult {
  try {
    // Get natal charts
    const chartT = getNatalChart(profilesData.T as any);
    const chartL = getNatalChart(profilesData.L as any);

    // Run 3 sub-analyses
    const wuxing = analyzeWuxingCompatibility(chartT, chartL);
    const palaceInteraction = analyzePalaceInteraction(chartT, chartL);
    const phiTinh = analyzePhiTinh(chartT, chartL);

    // Calculate overall score (weighted average)
    // Ngũ hành: 30%, Cung Mệnh-Thê: 40%, Phi tinh: 30%
    const overallScore = Math.round(
      wuxing.score * 0.3 +
      palaceInteraction.score * 0.4 +
      phiTinh.score * 0.3,
    );

    // Determine grade
    let overallGrade: string;
    let overallDescription: string;

    if (overallScore >= 85) {
      overallGrade = 'Thiên Tác Chi Hợp';
      overallDescription =
        'Hai người có duyên phận rất sâu đậm, như trời đã sắp đặt. ' +
        'Mối quan hệ tràn đầy sự hòa hợp và hỗ trợ lẫn nhau.';
    } else if (overallScore >= 70) {
      overallGrade = 'Lương Duyên';
      overallDescription =
        'Đây là mối duyên tốt đẹp, hai người bổ sung cho nhau nhiều mặt. ' +
        'Với sự nỗ lực, tình cảm sẽ ngày càng bền chặt.';
    } else if (overallScore >= 55) {
      overallGrade = 'Hòa Hợp';
      overallDescription =
        'Mối quan hệ ổn định và hài hòa. Có một số khác biệt nhỏ nhưng ' +
        'hoàn toàn có thể hóa giải bằng sự thấu hiểu.';
    } else if (overallScore >= 40) {
      overallGrade = 'Cần Nỗ Lực';
      overallDescription =
        'Có một số thử thách trong mối quan hệ. Cả hai cần kiên nhẫn ' +
        'và nỗ lực để vun đắp tình cảm.';
    } else {
      overallGrade = 'Nhiều Thử Thách';
      overallDescription =
        'Mối quan hệ đối mặt nhiều thử thách. Tuy nhiên, tình yêu đích thực ' +
        'có thể vượt qua mọi trở ngại nếu cả hai cùng quyết tâm.';
    }

    return {
      wuxingCompatibility: wuxing,
      palaceInteraction,
      phiTinhAnalysis: phiTinh,
      overallScore,
      overallGrade,
      overallDescription,
    };
  } catch (error) {
    console.error('[synastry_engine] Lỗi khi phân tích hợp duyên:', error);

    // Return fallback result
    return {
      wuxingCompatibility: {
        elementT: '',
        elementL: '',
        relationship: 'bình hòa',
        score: 50,
        description: 'Không thể phân tích Ngũ Hành — vui lòng kiểm tra dữ liệu sinh.',
      },
      palaceInteraction: {
        description: 'Không thể phân tích tương tác cung.',
        highlights: [],
        score: 50,
      },
      phiTinhAnalysis: {
        description: 'Không thể phân tích Phi Tinh.',
        highlights: [],
        score: 50,
      },
      overallScore: 50,
      overallGrade: 'Hòa Hợp',
      overallDescription: 'Chưa thể phân tích chi tiết. Vui lòng kiểm tra lại thông tin sinh.',
    };
  }
}

// ---------------------------------------------------------------------------
// Góc nhìn tình duyên một phía (khi chỉ chọn T hoặc L)
// ---------------------------------------------------------------------------

/**
 * Phân tích góc nhìn tình duyên riêng của 1 người (Ngũ hành cục, cung Phu Thê,
 * và các sao Tứ Hóa tiên thiên trên lá số của người đó).
 */
export function analyzeSinglePersonSynastry(personId: PersonId): SinglePersonSynastryView {
  const profile = (personId === 'T' ? profilesData.T : profilesData.L) as any;
  const chart = getNatalChart(profile);
  const element = extractElement(chart.fiveElement);
  const starDescs = rulesData.starDescriptions as Record<
    string,
    { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
  >;

  const phuThe = findPalaceByName(chart, 'Phu') ?? findPalaceByName(chart, 'Thê');
  const phuTheHighlights: string[] = [];

  if (phuThe) {
    const allStars = getAllStarsInPalace(phuThe);
    for (const s of allStars) {
      const desc = starDescs[s.name];
      const bright = s.brightness ? ` (${s.brightness})` : '';
      const mut = s.mutagen ? ` [Hóa ${s.mutagen}]` : '';
      if (desc) {
        phuTheHighlights.push(`${s.name}${bright}${mut}: ${desc.shortDesc}`);
      } else if (s.type === 'major') {
        phuTheHighlights.push(`${s.name}${bright}${mut} tọa thủ cung ${phuThe.name}`);
      }
    }
  }
  if (phuTheHighlights.length === 0) {
    phuTheHighlights.push('Cung Phu Thê vô chính diệu hoặc không có sao đặc biệt — xem thêm cung xung chiếu Quan Lộc.');
  }

  // Các sao Tứ Hóa tiên thiên trên toàn lá số
  const mutagenHighlights: string[] = [];
  for (const palace of chart.palaces) {
    for (const s of getAllStarsInPalace(palace)) {
      if (!s.mutagen) continue;
      mutagenHighlights.push(`${s.name} Hóa ${s.mutagen} tại cung ${palace.name}`);
    }
  }
  if (mutagenHighlights.length === 0) {
    mutagenHighlights.push('Chưa ghi nhận sao Tứ Hóa tiên thiên.');
  }

  return {
    personId,
    fiveElement: chart.fiveElement,
    element,
    soul: chart.soul,
    body: chart.body,
    phuThePalaceName: phuThe?.name ?? 'Phu Thê',
    phuTheGanZhi: phuThe?.ganZhi ?? '',
    phuTheHighlights,
    mutagenHighlights,
    loveSummary: chart.interpretation?.love ?? [],
  };
}
