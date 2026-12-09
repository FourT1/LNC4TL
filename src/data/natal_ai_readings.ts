// ============================================================================
// natal_ai_readings.ts — Engine Luận Giải Lá Số AI & Nhật Vận Cá Nhân (1–1)
// Sinh 100% động từ Tinh Bàn 12 cung, Sao Lưu Nguyệt & Sao Lưu Nhật của chủ tài khoản.
// ============================================================================

import type {
  DailyHoroscope,
  LunarDateInfo,
  NatalChart,
  PalaceData,
  PersonProfile,
  StarData,
} from '../core/types';
import { getBirthHourLabel, hasFullNatalProfile } from '../core/auth';
import { getLunarDateInfo } from '../core/calendar_engine';
import { findPalaceByName, getDailyHoroscope, getNatalChart } from '../core/tuvi_engine';
import { scoreDayForPerson } from '../core/trach_cat_engine';
import { callMasterGatewayCompletion } from '../core/ai_chat_service';
import { monthKey, pad2, toIsoDate } from '../core/shared/date_format';
import { safeTrim } from '../core/shared/text';
import { getProfileFingerprint } from './profile_store';
import { getDailyAiCache, saveDailyAiCache } from './db/daily_ai_cache_repo';
import rulesData from './rules_dictionary.json';

export interface AiReadingSection {
  heading: string;
  paragraphs: string[];
}

export interface NatalAiReadingPayload {
  accountId: string;
  periodKey: string;
  title: string;
  subtitle: string;
  sections: AiReadingSection[];
}

export interface DailyAiPersonReading {
  accountId: string;
  name: string;
  avatar: string;
  score: number;
  menhSummary: string;
  workFinance: string;
  emotionHealth: string;
  actionTip: string;
}

export interface DailyAiReadingResult {
  dateStr: string;
  dayCanChi: string;
  overallEnergy: string;
  reading: DailyAiPersonReading;
  personalAdvice: string;
}

const starDescs = rulesData.starDescriptions as Record<
  string,
  { name: string; shortDesc: string; nature: 'cát' | 'hung' | 'trung tính' }
>;

function formatStarTag(s: StarData): string {
  const parts = [s.brightness, s.mutagen ? `Hóa ${s.mutagen}` : ''].filter(Boolean);
  return parts.length > 0 ? `${s.name} (${parts.join(', ')})` : s.name;
}

/** Lấy danh sách chính tinh của một cung; nếu Vô Chính Diệu thì mượn chính tinh cung xung chiếu */
function describePalaceMajors(chart: NatalChart, palace: PalaceData | undefined): string {
  if (!palace) return 'chưa xác định chính tinh';
  if (palace.majorStars.length > 0) {
    return `tọa thủ ${palace.majorStars.map(formatStarTag).join(', ')}`;
  }
  const opp = chart.palaces[(palace.position + 6) % 12];
  if (opp && opp.majorStars.length > 0) {
    return `Vô Chính Diệu (mượn ${opp.majorStars.map(formatStarTag).join(', ')} từ cung ${opp.name} xung chiếu)`;
  }
  return 'Vô Chính Diệu';
}

/** Tóm tắt sao lưu & Tứ Hóa lưu tại một cung cụ thể trong HoroscopeOverlay */
function summarizeOverlayAtPalace(
  horoScope: DailyHoroscope['monthly'] | DailyHoroscope['daily'] | undefined,
  palace: PalaceData | undefined,
): { stars: string[]; mutagens: string[]; catCount: number; hungCount: number } {
  if (!horoScope || !palace) {
    return { stars: [], mutagens: [], catCount: 0, hungCount: 0 };
  }
  const ov = horoScope.palaceOverlays.find((o) => o.palaceIndex === palace.position);
  if (!ov) {
    return { stars: [], mutagens: [], catCount: 0, hungCount: 0 };
  }

  let catCount = 0;
  let hungCount = 0;
  const stars = ov.stars.map((s) => s.name).filter(Boolean);
  for (const s of ov.stars) {
    const nature = starDescs[s.name]?.nature;
    if (nature === 'cát') catCount += 1;
    else if (nature === 'hung') hungCount += 1;
  }
  for (const m of ov.mutagens) {
    if (m.includes('Lộc') || m.includes('Quyền') || m.includes('Khoa')) catCount += 2;
    else if (m.includes('Kỵ')) hungCount += 2;
  }
  return {
    stars,
    mutagens: ov.mutagens.filter(Boolean),
    catCount,
    hungCount,
  };
}

/** Dựng mục V "Vận Hạn Tháng Hiện Tại" 100% động dựa trên sao Lưu Nguyệt giữa tháng */
function buildDynamicMonthlySection(
  profile: PersonProfile,
  chart: NatalChart,
  year: number,
  month: number,
): AiReadingSection {
  const monthLabel = `Tháng ${pad2(month)}/${year}`;
  const midDay = 15;
  const midDateStr = `${year}-${month}-${midDay}`;

  try {
    const lunarMid = getLunarDateInfo(year, month, midDay);
    const horo = getDailyHoroscope(profile, midDateStr);
    const monthly = horo.monthly;

    const luuMenhPalace = chart.palaces[monthly.soulPalaceIndex];
    const quanPalace = findPalaceByName(chart, 'Quan');
    const taiPalace = findPalaceByName(chart, 'Tài');
    const phuThePalace = findPalaceByName(chart, 'Phu Thê');
    const phucPalace = findPalaceByName(chart, 'Phúc');

    const menhOv = summarizeOverlayAtPalace(monthly, luuMenhPalace);
    const quanOv = summarizeOverlayAtPalace(monthly, quanPalace);
    const taiOv = summarizeOverlayAtPalace(monthly, taiPalace);
    const phuTheOv = summarizeOverlayAtPalace(monthly, phuThePalace);
    const phucOv = summarizeOverlayAtPalace(monthly, phucPalace);

    const focusLine = luuMenhPalace
      ? `• Trọng tâm Lưu Nguyệt (tháng Âm lịch ${lunarMid.monthCanChi}): Cung Mệnh Lưu Nguyệt nhập vào cung ${luuMenhPalace.name} (${luuMenhPalace.ganZhi}), ${describePalaceMajors(chart, luuMenhPalace)}.${
          menhOv.stars.length || menhOv.mutagens.length
            ? ` Sao lưu hội tụ: ${[...menhOv.mutagens, ...menhOv.stars.slice(0, 4)].join(', ')}.`
            : ''
        }`
      : `• Trọng tâm Lưu Nguyệt (tháng Âm lịch ${lunarMid.monthCanChi}): Khí vận tháng vận chuyển điều hòa trên nền ${chart.fiveElement || 'bản mệnh'}.`;

    const workSignals = [...quanOv.mutagens, ...quanOv.stars.slice(0, 3)];
    const workCatDelta = quanOv.catCount - quanOv.hungCount;
    const workLine =
      workCatDelta > 0
        ? `• Công danh & Sự nghiệp: Cung Quan Lộc đón tín hiệu cát lợi${
            workSignals.length ? ` (${workSignals.join(', ')})` : ''
          }, thuận lợi để triển khai kế hoạch trọng tâm, khẳng định năng lực chuyên môn và mở rộng kết nối.`
        : workCatDelta < 0
        ? `• Công danh & Sự nghiệp: Cung Quan Lộc có sao lưu cần lưu tâm${
            workSignals.length ? ` (${workSignals.join(', ')})` : ''
          }; nên rà soát kỹ giấy tờ, giữ tiến độ chắc chắn và tránh quyết định nóng vội.`
        : `• Công danh & Sự nghiệp: Nhịp độ công việc duy trì ổn định${
            workSignals.length ? ` (sao lưu: ${workSignals.join(', ')})` : ''
          }; thích hợp củng cố nền tảng và hoàn thiện từng mục tiêu theo kế hoạch.`;

    const finSignals = [...taiOv.mutagens, ...taiOv.stars.slice(0, 3)];
    const finCatDelta = taiOv.catCount - taiOv.hungCount;
    const financeLine =
      finCatDelta > 0
        ? `• Tài bạch & Tích lũy: Cung Tài Bạch sáng khí${
            finSignals.length ? ` (${finSignals.join(', ')})` : ''
          }, dòng tiền hanh thông, phù hợp cân đối ngân sách và gia tăng khoản dự phòng bền vững.`
        : finCatDelta < 0
        ? `• Tài bạch & Tích lũy: Cung Tài Bạch nhắc nhở thận trọng chi tiêu${
            finSignals.length ? ` (${finSignals.join(', ')})` : ''
          }; ưu tiên giữ an toàn dòng vốn, hạn chế khoản chi phát sinh ngoài dự kiến.`
        : `• Tài bạch & Tích lũy: Tài vận tháng ở thế cân bằng${
            finSignals.length ? ` (${finSignals.join(', ')})` : ''
          }; duy trì kỷ luật thu chi giúp nguồn lực cá nhân vững vàng.`;

    const lifeSignals = [
      ...phuTheOv.mutagens,
      ...phucOv.mutagens,
      ...phuTheOv.stars.slice(0, 2),
      ...phucOv.stars.slice(0, 2),
    ];
    const lifeDelta = phuTheOv.catCount + phucOv.catCount - (phuTheOv.hungCount + phucOv.hungCount);
    const lifeLine =
      lifeDelta > 0
        ? `• Tình cảm & Đời sống tinh thần: Trục Phu Thê – Phúc Đức đón cát khí${
            lifeSignals.length ? ` (${lifeSignals.slice(0, 4).join(', ')})` : ''
          }, tâm thế thư thái, nhân duyên và gia đạo êm ấm.`
        : lifeDelta < 0
        ? `• Tình cảm & Đời sống tinh thần: Trục Phu Thê – Phúc Đức có biến chuyển nhẹ${
            lifeSignals.length ? ` (${lifeSignals.slice(0, 4).join(', ')})` : ''
          }; nên lắng nghe, chia sẻ chân thành và dành thời gian nghỉ ngơi tái tạo năng lượng.`
        : `• Tình cảm & Đời sống tinh thần: Gia đạo và cảm xúc giữ nhịp ôn hòa; duy trì sinh hoạt điều độ giúp tinh thần luôn minh mẫn.`;

    return {
      heading: `📅 V. Vận Hạn Tháng Hiện Tại (${monthLabel})`,
      paragraphs: [
        focusLine,
        workLine,
        financeLine,
        lifeLine,
        '💡 Lưu ý: Vận hạn tháng được tính động trực tiếp từ sao Lưu Nguyệt trên lá số cá nhân của bạn và tự động cập nhật khi sang tháng mới hoặc khi bạn chỉnh sửa ngày giờ sinh.',
      ],
    };
  } catch {
    return {
      heading: `📅 V. Vận Hạn Tháng Hiện Tại (${monthLabel})`,
      paragraphs: [
        `• Trong ${monthLabel}, nên phát huy điểm mạnh của ${chart.fiveElement || 'bản mệnh'}, ưu tiên hoàn thành các mục tiêu cốt lõi và giữ nhịp sinh hoạt cân bằng.`,
      ],
    };
  }
}

/**
 * Tạo nội dung Luận giải Lá số AI theo tháng 100% động từ lá số cá nhân `profile`.
 * Nếu hồ sơ chưa đủ ngày sinh hoặc giờ sinh Âm lịch (0..12), trả về payload hướng dẫn an toàn không crash.
 */
export function buildNatalMonthlyReading(
  profile: PersonProfile | null | undefined,
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1,
): NatalAiReadingPayload {
  const accountId = profile?.id ?? '';
  const displayName = safeTrim(profile?.name) || 'Đương số';
  const periodKey = monthKey(year, month);

  if (!profile || !hasFullNatalProfile(profile)) {
    const hasDateOnly = Boolean(profile?.solarBirthDate?.trim());
    return {
      accountId,
      periodKey,
      title: `Luận Giải Lá Số AI — ${displayName}`,
      subtitle: hasDateOnly
        ? `Sinh ngày ${profile?.solarBirthDate} • Chưa cập nhật Giờ sinh Âm lịch`
        : 'Chưa cập nhật Ngày sinh Dương lịch & Giờ sinh Âm lịch',
      sections: [
        {
          heading: '🔮 Hướng Dẫn Khởi Tạo Tinh Bàn 12 Cung',
          paragraphs: [
            '• Để hệ thống an đúng 12 cung Tử Vi Đẩu Số (Mệnh, Thân, Quan Lộc, Tài Bạch, Phu Thê, Phúc Đức...) và luận giải vận hạn tháng cá nhân hóa, bạn cần cập nhật đầy đủ Ngày sinh Dương lịch và Giờ sinh Âm lịch (1 trong 13 khung giờ).',
            '• Bạn có thể mở mục "Hồ sơ cá nhân" ở góc dưới thanh bên trái để bổ sung thông tin bất cứ lúc nào. Ngay sau khi lưu, bản luận giải Tiên Thiên và Vận Hạn Tháng sẽ được lập tức khởi tạo.',
          ],
        },
      ],
    };
  }

  const chart = getNatalChart(profile);
  if (!chart.palaces.length) {
    return {
      accountId,
      periodKey,
      title: `Luận Giải Lá Số AI — ${displayName}`,
      subtitle: `Sinh ngày ${profile.solarBirthDate} • ${getBirthHourLabel(profile.birthTimeIndex)}`,
      sections: [
        {
          heading: '🔮 Thông Báo Hồ Sơ Lá Số',
          paragraphs: [
            '• Không thể an Tinh Bàn từ thông tin ngày giờ sinh hiện tại. Vui lòng kiểm tra lại định dạng ngày sinh Dương lịch (dd/mm/yyyy) và khung giờ sinh Âm lịch trong mục Hồ sơ cá nhân.',
          ],
        },
      ],
    };
  }

  const menhPalace = findPalaceByName(chart, 'Mệnh');
  const bodyPalace = chart.palaces.find((p) => p.isBodyPalace);
  const quanPalace = findPalaceByName(chart, 'Quan');
  const taiPalace = findPalaceByName(chart, 'Tài');
  const phuThePalace = findPalaceByName(chart, 'Phu Thê');
  const phucPalace = findPalaceByName(chart, 'Phúc');

  const interp = chart.interpretation;
  const personalityLines: string[] = [];
  if (menhPalace) {
    personalityLines.push(
      `• Cấu trúc Mệnh – Thân: Cung Mệnh tại ${menhPalace.ganZhi || menhPalace.name} ${describePalaceMajors(chart, menhPalace)}${
        bodyPalace ? `; Thân cư ${bodyPalace.name} (${bodyPalace.ganZhi}) ${describePalaceMajors(chart, bodyPalace)}` : ''
      }. Ngũ hành cục: ${chart.fiveElement || 'Chưa rõ'}.`,
    );
  }
  for (const line of interp?.personality ?? []) {
    personalityLines.push(`• ${line}`);
  }

  const careerFinanceLines: string[] = [];
  if (quanPalace || taiPalace) {
    const parts: string[] = [];
    if (quanPalace) parts.push(`Cung Quan Lộc (${quanPalace.ganZhi}) ${describePalaceMajors(chart, quanPalace)}`);
    if (taiPalace) parts.push(`Cung Tài Bạch (${taiPalace.ganZhi}) ${describePalaceMajors(chart, taiPalace)}`);
    careerFinanceLines.push(`• Trục Quan – Tài: ${parts.join('; ')}.`);
  }
  for (const line of [...(interp?.career ?? []), ...(interp?.finance ?? [])]) {
    careerFinanceLines.push(`• ${line}`);
  }

  const loveLines: string[] = [];
  if (phuThePalace) {
    loveLines.push(
      `• Tọa độ cung phối ngẫu: Cung Phu Thê (${phuThePalace.ganZhi}) ${describePalaceMajors(chart, phuThePalace)}.`,
    );
  }
  for (const line of interp?.love ?? []) {
    loveLines.push(`• ${line}`);
  }

  const lifestyleLines: string[] = [];
  if (phucPalace) {
    lifestyleLines.push(
      `• Gốc rễ tinh thần: Cung Phúc Đức (${phucPalace.ganZhi}) ${describePalaceMajors(chart, phucPalace)}.`,
    );
  }
  for (const line of interp?.lifestyle ?? []) {
    lifestyleLines.push(`• ${line}`);
  }

  const hourLabel = getBirthHourLabel(profile.birthTimeIndex);
  const subtitleParts = [
    `Sinh ngày ${chart.solarDate || profile.solarBirthDate}${chart.lunarDate ? ` (ÂL: ${chart.lunarDate})` : ''}`,
    hourLabel,
    chart.soul ? `Mệnh chủ ${chart.soul}` : '',
    chart.body ? `Thân chủ ${chart.body}` : '',
    chart.fiveElement || '',
  ].filter(Boolean);

  return {
    accountId,
    periodKey,
    title: `Luận Giải Lá Số AI — ${displayName}`,
    subtitle: subtitleParts.join(' • '),
    sections: [
      {
        heading: '🔮 I. Tổng Quan Cách Cục & Khí Chất Bản Mệnh',
        paragraphs:
          personalityLines.length > 0
            ? personalityLines
            : [`• Bản mệnh thuộc ${chart.fiveElement || 'Tử Vi Đẩu Số'}, Mệnh chủ ${chart.soul || '?'}, Thân chủ ${chart.body || '?'}.`],
      },
      {
        heading: '💼 II. Công Danh, Sự Nghiệp & Tài Bạch',
        paragraphs:
          careerFinanceLines.length > 0
            ? careerFinanceLines
            : ['• Sự nghiệp và tài chính phát triển theo năng lực chuyên môn cùng vận trình từng đại hạn.'],
      },
      {
        heading: '💖 III. Tình Duyên & Cung Phu Thê',
        paragraphs:
          loveLines.length > 0
            ? loveLines
            : ['• Trọng chữ tín và sự thấu hiểu chân thành trong đời sống tình cảm, gia đạo.'],
      },
      {
        heading: '🌿 IV. Phúc Đức, Sức Khỏe & Lời Khuyên Tu Dưỡng',
        paragraphs:
          lifestyleLines.length > 0
            ? lifestyleLines
            : ['• Giữ nhịp sinh hoạt điều độ, cân bằng giữa công việc và nghỉ ngơi để bồi đắp phúc khí lâu dài.'],
      },
      buildDynamicMonthlySection(profile, chart, year, month),
    ],
  };
}

// ---------------------------------------------------------------------------
// Luận Giải Nhật Vận AI Cá Nhân (Tab 1 — Chi tiết Nhật Vận 1 người)
// ---------------------------------------------------------------------------

/**
 * Tổng hợp Luận giải Nhật Vận AI 100% động cho 1 người từ Âm lịch, điểm Trạch Cát,
 * Lá số Tiên Thiên và sao Lưu Nhật trong ngày.
 */
export function buildDailyAiReading(
  date: Date,
  profile?: PersonProfile | null,
): DailyAiReadingResult {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const dateStr = toIsoDate(y, m, d);
  const dateIztro = `${y}-${m}-${d}`;

  const lunarInfo: LunarDateInfo = getLunarDateInfo(y, m, d);
  const dayScore = scoreDayForPerson(y, m, d, profile);

  const accountId = profile?.id ?? '';
  const displayName = safeTrim(profile?.name) || 'Tôi';
  const avatar = profile?.avatar || '🐉';
  const hasFull = Boolean(profile && hasFullNatalProfile(profile));

  let chart: NatalChart | null = null;
  let horoscope: DailyHoroscope | null = null;
  if (hasFull && profile) {
    try {
      chart = getNatalChart(profile);
      horoscope = getDailyHoroscope(profile, dateIztro);
    } catch {
      chart = null;
      horoscope = null;
    }
  }

  const dailyScope = horoscope?.daily;
  const menhPalace = chart ? findPalaceByName(chart, 'Mệnh') : undefined;
  const luuNhatMenhPalace =
    chart && dailyScope ? chart.palaces[dailyScope.soulPalaceIndex] : undefined;
  const quanPalace = chart ? findPalaceByName(chart, 'Quan') : undefined;
  const taiPalace = chart ? findPalaceByName(chart, 'Tài') : undefined;
  const phucPalace = chart ? findPalaceByName(chart, 'Phúc') : undefined;
  const tatPalace = chart ? findPalaceByName(chart, 'Tật') : undefined;

  // Thu thập các sao lưu & Tứ Hóa lưu nổi bật trong ngày
  const notableStars: string[] = [];
  const notableMutagens: string[] = [];
  if (dailyScope?.palaceOverlays?.length) {
    const priorityIndices = [
      dailyScope.soulPalaceIndex,
      menhPalace?.position,
      quanPalace?.position,
      taiPalace?.position,
    ].filter((idx): idx is number => typeof idx === 'number' && idx >= 0);

    for (const idx of priorityIndices) {
      const ov = dailyScope.palaceOverlays.find((o) => o.palaceIndex === idx);
      if (!ov) continue;
      for (const s of ov.stars) {
        if (s.name && !notableStars.includes(s.name) && notableStars.length < 4) {
          notableStars.push(s.name);
        }
      }
      for (const mu of ov.mutagens) {
        if (mu && !notableMutagens.includes(mu) && notableMutagens.length < 3) {
          notableMutagens.push(mu);
        }
      }
    }
  }

  let menhSummary: string;
  if (chart && chart.palaces.length > 0) {
    const menhDesc = menhPalace ? describePalaceMajors(chart, menhPalace) : 'Tinh Bàn 12 cung';
    const luuFocus = luuNhatMenhPalace ? `Mệnh Lưu Nhật lâm cung ${luuNhatMenhPalace.name}` : `Khí vận ngày ${lunarInfo.dayCanChi}`;
    const starClause =
      notableMutagens.length || notableStars.length
        ? `; sao lưu nổi bật: ${[...notableMutagens, ...notableStars].join(', ')}`
        : '';
    menhSummary = `${luuFocus}${starClause} (gốc cung Mệnh ${menhDesc}${
      chart.fiveElement ? ` • ${chart.fiveElement}` : ''
    }).`;
  } else {
    menhSummary = `Đang chấm theo thiên khí chung ngày ${lunarInfo.dayCanChi} (Trực ${lunarInfo.zhi}, Sao ${lunarInfo.xiu}). Bổ sung ngày & giờ sinh để cá nhân hóa theo sao Lưu Nhật 12 cung.`;
  }

  const quanOv = summarizeOverlayAtPalace(dailyScope, quanPalace);
  const taiOv = summarizeOverlayAtPalace(dailyScope, taiPalace);
  const workSignals = [...quanOv.mutagens, ...taiOv.mutagens, ...quanOv.stars.slice(0, 2), ...taiOv.stars.slice(0, 2)];
  const workSignalHint = workSignals.length > 0 ? ` (tín hiệu sao lưu: ${workSignals.slice(0, 3).join(', ')})` : '';

  const workFinance =
    dayScore.overall >= 75
      ? `Nhật vận hanh thông${workSignalHint}; thuận lợi để giải quyết đầu việc quan trọng, trao đổi hợp tác, chốt kế hoạch công việc hoặc rà soát tài chính cá nhân.`
      : dayScore.overall >= 55
      ? `Nhịp công việc và tài chính duy trì ổn định${workSignalHint}. Nên bám sát danh sách ưu tiên trong ngày, hoàn tất dứt điểm từng hạng mục và chi tiêu có kế hoạch.`
      : `Khí vận trong ngày nhắc nhở sự điềm tĩnh${workSignalHint}; nên kiểm tra kỹ số liệu, văn bản trước khi quyết định và hạn chế các giao dịch tài chính rủi ro.`;

  const healthOv = summarizeOverlayAtPalace(dailyScope, tatPalace ?? phucPalace);
  const healthHint =
    healthOv.mutagens.length || healthOv.stars.length
      ? ` Lưu ý cung ${tatPalace?.name || phucPalace?.name || 'Phúc – Tật'}: ${[
          ...healthOv.mutagens,
          ...healthOv.stars.slice(0, 2),
        ].join(', ')}.`
      : '';

  const emotionHealth = lunarInfo.isHuangDao
    ? `Ngày Hoàng Đạo mang lại tinh thần sáng suốt, dễ giữ tâm thế chủ động và hòa nhã trong giao tiếp.${healthHint}`
    : `Ngày Hắc Đạo nên giữ nhịp làm việc vừa sức, xen kẽ thời gian nghỉ ngơi ngắn để tránh căng thẳng và bảo dưỡng thể lực.${healthHint}`;

  const yiText =
    lunarInfo.yiList.length > 0
      ? `Việc thuận thiên thời: ${lunarInfo.yiList.slice(0, 3).join(', ')}.`
      : 'Ưu tiên giải quyết gọn các công việc thường nhật vào khung giờ đầu ngày.';
  const jiText =
    lunarInfo.jiList.length > 0
      ? ` Nên hạn chế: ${lunarInfo.jiList.slice(0, 2).join(', ')}.`
      : '';
  const actionTip = `${yiText}${jiText}`;

  const overallEnergy = `🧙‍♂️ Đại Sư Tử Vi bấm độn ngày ${lunarInfo.dayCanChi} (${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName}), Trực ${lunarInfo.zhi}, Sao ${lunarInfo.xiu} (${
    lunarInfo.isHuangDao
      ? 'Hoàng Đạo Cát Khánh — Thiên thời thuận hòa'
      : 'Hắc Đạo — Lấy tĩnh chế động, hành sự chừng mực'
  }). Chỉ số Nhật Vận đạt ${dayScore.overall}/100.`;

  const elementHint = chart?.fiveElement ? ` trên nền ${chart.fiveElement}` : '';
  const personalAdvice =
    dayScore.overall >= 75
      ? `Cát khí ngày ${lunarInfo.dayCanChi} đang nâng đỡ tốt cho bản mệnh${elementHint}. Bạn có thể chủ động thúc đẩy công việc trọng tâm vào buổi sáng và ghi nhận lại kết quả vào sổ Nhật ký nghiệm lý.`
      : dayScore.overall >= 55
      ? `Khí vận ngày ${lunarInfo.dayCanChi} ở thế bình hòa${elementHint}. Giữ sự tập trung, nói lời ôn hòa và sắp xếp thứ tự ưu tiên rõ ràng sẽ giúp mọi việc trôi chảy trọn vẹn.`
      : `Hôm nay sao lưu và tiết khí khuyên bản mệnh${elementHint} lấy sự cẩn trọng làm gốc: chậm lại một nhịp trước các quyết định lớn, giữ tâm an định sẽ tự khắc hóa giải vướng mắc nhỏ.`;

  return {
    dateStr,
    dayCanChi: lunarInfo.dayCanChi,
    overallEnergy,
    reading: {
      accountId,
      name: displayName,
      avatar,
      score: dayScore.overall,
      menhSummary,
      workFinance,
      emotionHealth,
      actionTip,
    },
    personalAdvice,
  };
}

/**
 * Tự động luận giải Nhật Vận cá nhân qua AI Gateway (nếu đã cấu hình),
 * cache theo `accountId` + `dateStr` + `getProfileFingerprint(profile)` trong SQLite/localStorage,
 * và fallback mượt về `buildDailyAiReading(date, profile)` khi offline hoặc chưa cấu hình AI.
 */
export async function fetchMasterDailyAiReading(
  date: Date,
  profile: PersonProfile | null | undefined,
): Promise<DailyAiReadingResult> {
  const base = buildDailyAiReading(date, profile);
  if (!profile || !profile.id || !hasFullNatalProfile(profile)) {
    return base;
  }

  const cacheKey = `${base.dateStr}:${getProfileFingerprint(profile)}`;
  try {
    const cached = await getDailyAiCache(profile.id, cacheKey);
    if (cached) {
      const parsedCache = JSON.parse(cached) as Partial<DailyAiReadingResult>;
      if (parsedCache && parsedCache.reading && typeof parsedCache.personalAdvice === 'string') {
        return parsedCache as DailyAiReadingResult;
      }
    }
  } catch {
    // Bỏ qua lỗi đọc cache, tiếp tục tính mới
  }

  try {
    const prompt = [
      `Hãy bấm độn Nhật Vận ngày ${base.dateStr} (Ngày ${base.dayCanChi}) cho đương số cá nhân:`,
      `• Đương số: ${base.reading.name} — Sinh ngày ${profile.solarBirthDate} (${getBirthHourLabel(profile.birthTimeIndex)})`,
      `• Điểm Nhật Vận: ${base.reading.score}/100. ${base.reading.menhSummary}`,
      `Trả về đúng định dạng JSON thuần (không bọc markdown) gồm 5 trường ngắn gọn, sâu sắc cho riêng đương số này: {"overallEnergy":"...","workFinance":"...","emotionHealth":"...","actionTip":"...","personalAdvice":"..."}`,
    ].join('\n');

    const res = await callMasterGatewayCompletion({
      messages: [{ role: 'user', content: prompt }],
      skipSystemPrompt: true,
    });

    if (res.ok && res.content) {
      const cleaned = res.content
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as Record<string, unknown>;
      const strOr = (val: unknown, fallback: string): string =>
        typeof val === 'string' && val.trim() ? val.trim() : fallback;

      const upgraded: DailyAiReadingResult = {
        ...base,
        overallEnergy: strOr(parsed.overallEnergy, base.overallEnergy),
        reading: {
          ...base.reading,
          workFinance: strOr(parsed.workFinance, base.reading.workFinance),
          emotionHealth: strOr(parsed.emotionHealth, base.reading.emotionHealth),
          actionTip: strOr(parsed.actionTip, base.reading.actionTip),
        },
        personalAdvice: strOr(parsed.personalAdvice, base.personalAdvice),
      };

      await saveDailyAiCache(profile.id, cacheKey, JSON.stringify(upgraded));
      return upgraded;
    }
  } catch {
    // Fallback mượt về bản luận động thuần TS của hệ thống
  }

  return base;
}
