// ============================================================================
// synastry_engine.ts — Đối chiếu hợp duyên cặp đôi & đối tượng so sánh
// So sánh 2 lá số Tử Vi để đánh giá tương hợp
// ============================================================================

import type {
  SynastryResult,
  SinglePersonSynastryView,
  SynastryPersonInput,
  FamilyMember,
  FamilySynastryContext,
  PersonProfile,
  PersonId,
  NatalChart,
  WuxingRelation,
} from './types';
import { DEFAULT_FAMILY_ID, MAX_FAMILY_MEMBERS } from './auth';
import { getNatalChart, findPalaceByName, getAllStarsInPalace } from './tuvi_engine';
import profilesData from '../data/profiles.json';
import rulesData from '../data/rules_dictionary.json';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Chuyển SynastryPersonInput sang PersonProfile tương thích với tuvi_engine */
function toPersonProfile(input: SynastryPersonInput, slotId: PersonId): PersonProfile {
  return {
    id: slotId,
    name: input.name,
    gender: input.gender,
    solarBirthDate: input.solarBirthDate,
    birthTimeIndex: input.birthTimeIndex,
    avatar: input.avatar,
  };
}

/** Trích xuất hành (Kim/Mộc/Thủy/Hỏa/Thổ) từ chuỗi Ngũ Hành Cục */
function extractElement(fiveElement: string): string {
  const elements = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'];
  for (const el of elements) {
    if (fiveElement.includes(el)) return el;
  }
  return fiveElement;
}

// ---------------------------------------------------------------------------
// Nhận diện trạng thái Gia đình cho tính năng Duyên Phận
// ---------------------------------------------------------------------------

/**
 * Nhận diện bản ghi "Bạn Đời" giữ chỗ (placeholder) do luồng đăng ký cũ tự tạo
 * khi người dùng bỏ qua nhập bạn đời. Gia đình gốc T & L luôn được xem là thật.
 */
export function isPlaceholderPartnerMember(member: FamilyMember): boolean {
  if (member.familyId === DEFAULT_FAMILY_ID) return false;
  if (member.role !== 'partner') return false;
  const normName = (member.name || '').trim().toLowerCase();
  return (
    normName === 'bạn đời' &&
    member.solarBirthDate === (profilesData.L as PersonProfile).solarBirthDate
  );
}

/**
 * Phân giải ngữ cảnh Duyên Phận từ tài khoản hiện tại và danh sách thành viên gia đình:
 * - Nếu người dùng hiện tại có bạn đời (owner <-> partner) thật trong gia đình -> tự động đối chiếu cặp đó.
 * - Nếu chưa có (độc thân 1 thành viên, placeholder cũ, hoặc thành viên phụ 'member') -> mở chế độ nhập đối tượng.
 */
export function resolveFamilySynastryContext(
  currentMemberId: string,
  members: FamilyMember[]
): FamilySynastryContext {
  const list = Array.isArray(members) ? members : [];
  const fallbackSelf: FamilyMember = {
    ...(profilesData.T as PersonProfile),
    id: 'T',
    familyId: DEFAULT_FAMILY_ID,
    slotKey: 'T',
    role: 'owner',
  };

  const selfMember =
    list.find((m) => m.id === currentMemberId) || list[0] || fallbackSelf;

  const placeholder = list.find(
    (m) => m.id !== selfMember.id && isPlaceholderPartnerMember(m)
  );
  const realMembers = list.filter((m) => !isPlaceholderPartnerMember(m));

  let partnerMember: FamilyMember | null = null;
  if (selfMember.role === 'owner') {
    partnerMember =
      realMembers.find((m) => m.id !== selfMember.id && m.role === 'partner') || null;
  } else if (selfMember.role === 'partner') {
    partnerMember =
      realMembers.find((m) => m.id !== selfMember.id && m.role === 'owner') || null;
  }

  if (partnerMember) {
    return {
      mode: 'family_couple',
      selfMember,
      partnerMember,
      canPromoteToPartner: false,
    };
  }

  const canPromoteToPartner =
    selfMember.role === 'owner' &&
    (Boolean(placeholder) || list.length < MAX_FAMILY_MEMBERS);

  return {
    mode: 'custom_target',
    selfMember,
    partnerMember: null,
    placeholderPartnerId: placeholder?.id,
    canPromoteToPartner,
  };
}

// ---------------------------------------------------------------------------
// Sub-analysis 1: Ngũ Hành Tương Hợp
// ---------------------------------------------------------------------------

/** Phân tích tương hợp Ngũ Hành Cục giữa hai lá số */
function analyzeWuxingCompatibility(
  chartA: NatalChart,
  chartB: NatalChart
): SynastryResult['wuxingCompatibility'] {
  const elementT = extractElement(chartA.fiveElement);
  const elementL = extractElement(chartB.fiveElement);

  const wuxingRelations = rulesData.wuxingRelations as unknown as WuxingRelation[];

  let relation = wuxingRelations.find(
    (r) => r.from === elementT && r.to === elementL
  );
  if (!relation) {
    relation = wuxingRelations.find(
      (r) => r.from === elementL && r.to === elementT
    );
  }

  const score = relation?.score ?? 50;
  const relType = relation?.relation ?? 'bình hòa';

  let description: string;
  switch (relType) {
    case 'tương sinh':
      description =
        `${elementT} và ${elementL} tương sinh — mối quan hệ nuôi dưỡng, ` +
        `hỗ trợ lẫn nhau. Đây là tổ hợp rất thuận lợi, hai người bổ sung năng lượng cho nhau.`;
      break;
    case 'tương khắc':
      description =
        `${elementT} và ${elementL} tương khắc — có thể xuất hiện mâu thuẫn ` +
        `và thử thách. Cần sự thấu hiểu và nhường nhịn để hóa giải xung đột.`;
      break;
    case 'bình hòa':
    default:
      description =
        `${elementT} và ${elementL} bình hòa — mối quan hệ ổn định, ` +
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

/** Phân tích tương tác giữa cung Mệnh và cung Phu Thê (giữ nguyên trọng số & quy tắc cộng/trừ điểm) */
function analyzePalaceInteraction(
  chartA: NatalChart,
  chartB: NatalChart,
  labelA: string,
  labelB: string
): SynastryResult['palaceInteraction'] {
  const highlights: string[] = [];
  let score = 60; // Điểm nền mặc định

  const starDescs = rulesData.starDescriptions as Record<
    string,
    { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
  >;

  const menhA = findPalaceByName(chartA, 'Mệnh');
  const theB = findPalaceByName(chartB, 'Phu') ?? findPalaceByName(chartB, 'Thê');

  const menhB = findPalaceByName(chartB, 'Mệnh');
  const theA = findPalaceByName(chartA, 'Phu') ?? findPalaceByName(chartA, 'Thê');

  if (menhA && theB) {
    const starsInMenhA = getAllStarsInPalace(menhA);
    const starsInTheB = getAllStarsInPalace(theB);

    for (const star of starsInTheB) {
      const desc = starDescs[star.name];
      if (desc) {
        if (desc.nature === 'cát') {
          score += 3;
          highlights.push(
            `Cung Phu Thê của ${labelB} có ${star.name} (${desc.shortDesc}) — thuận lợi tình duyên`
          );
        } else if (desc.nature === 'hung') {
          score -= 3;
          highlights.push(
            `Cung Phu Thê của ${labelB} có ${star.name} (${desc.shortDesc}) — cần lưu ý`
          );
        }
      }

      if (
        star.brightness === '旺' ||
        star.brightness === '庙' ||
        star.brightness === 'Vượng' ||
        star.brightness === 'Miếu'
      ) {
        score += 2;
      } else if (star.brightness === '陷' || star.brightness === 'Hãm') {
        score -= 2;
      }
    }

    const commonStars = starsInMenhA.filter((s) =>
      starsInTheB.some((t) => t.name === s.name)
    );
    if (commonStars.length > 0) {
      score += commonStars.length * 4;
      highlights.push(
        `Sao trùng hợp giữa Mệnh ${labelA} và Phu Thê ${labelB}: ${commonStars
          .map((s) => s.name)
          .join(', ')} — duyên phận tiền định`
      );
    }
  }

  if (menhB && theA) {
    const starsInTheA = getAllStarsInPalace(theA);

    for (const star of starsInTheA) {
      const desc = starDescs[star.name];
      if (desc) {
        if (desc.nature === 'cát') {
          score += 3;
          highlights.push(
            `Cung Phu Thê của ${labelA} có ${star.name} (${desc.shortDesc}) — thuận lợi`
          );
        } else if (desc.nature === 'hung') {
          score -= 3;
          highlights.push(
            `Cung Phu Thê của ${labelA} có ${star.name} (${desc.shortDesc}) — cần chú ý`
          );
        }
      }
    }
  }

  const specialPositive = ['Hồng Loan', 'Thiên Hỉ', 'Đào Hoa', 'Thiên Phúc'];
  for (const palace of [theA, theB]) {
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

  score = Math.max(0, Math.min(100, score));

  const description =
    highlights.length > 0
      ? `Phân tích tương tác giữa cung Mệnh và cung Phu Thê cho thấy ${
          highlights.length > 3 ? 'nhiều' : 'một số'
        } điểm đáng chú ý.`
      : 'Không tìm thấy tương tác đặc biệt giữa cung Mệnh và Phu Thê.';

  return { description, highlights, score };
}

// ---------------------------------------------------------------------------
// Sub-analysis 3: Phi Tinh Tứ Hóa liên cung
// ---------------------------------------------------------------------------

/** Phân tích Phi Tinh Tứ Hóa giữa 2 lá số */
function analyzePhiTinh(
  chartA: NatalChart,
  chartB: NatalChart,
  labelA: string,
  labelB: string
): SynastryResult['phiTinhAnalysis'] {
  const highlights: string[] = [];
  let score = 60; // Điểm nền mặc định

  const tuHoa = ['Hóa Lộc', 'Lộc', '化禄'];
  const tuQuyen = ['Hóa Quyền', 'Quyền', '化权'];
  const tuKhoa = ['Hóa Khoa', 'Khoa', '化科'];
  const tuKy = ['Hóa Kỵ', 'Kỵ', '化忌'];

  function hasMutagen(mutagen: string, targets: string[]): boolean {
    return targets.some((t) => mutagen.includes(t));
  }

  function analyzeChartMutagens(
    sourceChart: NatalChart,
    targetChart: NatalChart,
    sourceLabel: string,
    targetLabel: string
  ) {
    for (const palace of sourceChart.palaces) {
      const allStars = getAllStarsInPalace(palace);
      for (const star of allStars) {
        if (!star.mutagen) continue;

        const targetThe =
          findPalaceByName(targetChart, 'Phu') ?? findPalaceByName(targetChart, 'Thê');

        if (targetThe) {
          const targetStars = getAllStarsInPalace(targetThe);
          const matchInThePalace = targetStars.find((s) => s.name === star.name);

          if (matchInThePalace) {
            if (hasMutagen(star.mutagen, tuHoa)) {
              score += 12;
              highlights.push(
                `${star.name} Hóa Lộc từ ${sourceLabel} chiếu vào cung Phu Thê ${targetLabel} — cực kỳ tốt đẹp, tài lộc dồi dào trong hôn nhân`
              );
            }
            if (hasMutagen(star.mutagen, tuQuyen)) {
              score += 8;
              highlights.push(
                `${star.name} Hóa Quyền từ ${sourceLabel} liên kết cung Thê ${targetLabel} — quyền lực, chủ động trong tình cảm`
              );
            }
            if (hasMutagen(star.mutagen, tuKhoa)) {
              score += 6;
              highlights.push(
                `${star.name} Hóa Khoa từ ${sourceLabel} chiếu cung Thê ${targetLabel} — danh tiếng, được mọi người ngưỡng mộ`
              );
            }
            if (hasMutagen(star.mutagen, tuKy)) {
              score -= 10;
              highlights.push(
                `${star.name} Hóa Kỵ từ ${sourceLabel} xung vào cung Thê ${targetLabel} — thử thách, cần kiên nhẫn hóa giải`
              );
            }
          }
        }

        const targetMenh = findPalaceByName(targetChart, 'Mệnh');
        if (targetMenh) {
          const targetMenhStars = getAllStarsInPalace(targetMenh);
          const matchInMenh = targetMenhStars.find((s) => s.name === star.name);

          if (matchInMenh) {
            if (hasMutagen(star.mutagen, tuHoa)) {
              score += 8;
              highlights.push(
                `${star.name} Hóa Lộc từ ${sourceLabel} kết nối Mệnh cung ${targetLabel} — quý nhân tương phùng`
              );
            }
            if (hasMutagen(star.mutagen, tuKy)) {
              score -= 6;
              highlights.push(
                `${star.name} Hóa Kỵ từ ${sourceLabel} xung Mệnh ${targetLabel} — cần thấu hiểu sâu sắc`
              );
            }
          }
        }
      }
    }
  }

  analyzeChartMutagens(chartA, chartB, labelA, labelB);
  analyzeChartMutagens(chartB, chartA, labelB, labelA);

  if (highlights.length === 0) {
    highlights.push(
      'Không phát hiện Tứ Hóa liên cung đặc biệt — mối duyên bình ổn, ít biến động lớn.'
    );
  }

  score = Math.max(0, Math.min(100, score));

  const description =
    score >= 70
      ? 'Phi tinh Tứ Hóa cho thấy mối liên kết mạnh mẽ giữa hai lá số.'
      : score >= 50
      ? 'Phi tinh Tứ Hóa ở mức trung bình — có kết nối nhưng không quá nổi bật.'
      : 'Phi tinh Tứ Hóa cho thấy một số thử thách cần vượt qua.';

  return { description, highlights, score };
}

// ---------------------------------------------------------------------------
// Main: analyzeSynastryPair & analyzeSynastry
// ---------------------------------------------------------------------------

/**
 * Phân tích tổng hợp hợp duyên giữa 2 hồ sơ bất kỳ.
 * Công thức điểm tổng hợp giữ nguyên: 30% Ngũ hành + 40% Mệnh–Thê + 30% Phi tinh.
 */
export function analyzeSynastryPair(
  personA: SynastryPersonInput,
  personB: SynastryPersonInput
): SynastryResult {
  try {
    const chartA = getNatalChart(toPersonProfile(personA, 'T'));
    const chartB = getNatalChart(toPersonProfile(personB, 'L'));

    const wuxing = analyzeWuxingCompatibility(chartA, chartB);
    const palaceInteraction = analyzePalaceInteraction(
      chartA,
      chartB,
      personA.name,
      personB.name
    );
    const phiTinh = analyzePhiTinh(chartA, chartB, personA.name, personB.name);

    // Điểm tổng hợp có trọng số: Ngũ hành 30%, Cung Mệnh-Thê 40%, Phi tinh 30%
    const overallScore = Math.round(
      wuxing.score * 0.3 + palaceInteraction.score * 0.4 + phiTinh.score * 0.3
    );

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

/**
 * Phân tích tổng hợp hợp duyên giữa T và L (tương thích ngược).
 */
export function analyzeSynastry(): SynastryResult {
  return analyzeSynastryPair(
    profilesData.T as PersonProfile,
    profilesData.L as PersonProfile
  );
}

// ---------------------------------------------------------------------------
// Góc nhìn tình duyên một phía
// ---------------------------------------------------------------------------

/**
 * Phân tích góc nhìn tình duyên riêng của một hồ sơ bất kỳ (Ngũ hành cục, cung Phu Thê,
 * và các sao Tứ Hóa tiên thiên trên lá số).
 */
export function analyzeSingleProfileSynastry(
  profile: SynastryPersonInput,
  personSlotId: PersonId = 'T'
): SinglePersonSynastryView {
  const chart = getNatalChart(toPersonProfile(profile, personSlotId));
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
    phuTheHighlights.push(
      'Cung Phu Thê vô chính diệu hoặc không có sao đặc biệt — xem thêm cung xung chiếu Quan Lộc.'
    );
  }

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
    personId: personSlotId,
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

/**
 * Phân tích góc nhìn tình duyên riêng của T hoặc L (tương thích ngược).
 */
export function analyzeSinglePersonSynastry(personId: PersonId): SinglePersonSynastryView {
  const profile = (personId === 'T' ? profilesData.T : profilesData.L) as PersonProfile;
  return analyzeSingleProfileSynastry(profile, personId);
}
