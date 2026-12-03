// ============================================================================
// tuvi_birth_time.ts — Engine Hiệu chỉnh giờ sinh, Múi giờ IANA tùy chọn
// & Đối chiếu mốc sự kiện đã qua (thuần TypeScript, không import React)
// ============================================================================

import type { PersonProfile } from './types';
import { getDailyHoroscope, getNatalChart } from './tuvi_engine';
import { getYearlyExtendedStars } from './tuvi_timing';
import { BIRTH_HOUR_LABELS } from './ai/tuvi_birth_meta';

export type LifeEventCategory = 'career' | 'finance' | 'love' | 'health' | 'education';

export interface LifeEventMilestone {
  year: number;
  category: LifeEventCategory;
  label: string;
}

export interface BirthTimeCandidateEval {
  timeIndex: number;
  timeLabel: string;
  menhSummary: string;
  bodyPalaceName: string;
  score: number;
  matchedDetails: string[];
  missedYears: number[];
}

export interface ConvertedBirthTime {
  vnSolarBirthDate: string;
  vnTimeHHMM: string;
  birthTimeIndex: number;
  dateShifted: boolean;
  sourceSummary: string;
}

function normAscii(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Quy đổi giờ (0–23) sang chỉ số canh giờ `birthTimeIndex` (0–12) của iztro:
 * 0 = Tý sớm (00:00–00:59), 1..11 = Sửu..Hợi, 12 = Tý muộn (23:00–23:59).
 */
export function hourToBirthTimeIndex(hour: number): number {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h === 0) return 0;
  if (h === 23) return 12;
  return Math.floor((h + 1) / 2);
}

/** Lấy các thành phần thời gian của 1 UTC timestamp tại múi giờ IANA chỉ định */
function getZonedParts(utcMs: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, number> = {};
  for (const p of fmt.formatToParts(new Date(utcMs))) {
    if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
  };
}

/**
 * Quy đổi ngày/giờ sinh gốc tại múi giờ IANA (`ianaTimeZone`, tự xử lý DST)
 * sang giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7) và `birthTimeIndex` (0–12).
 */
export function convertBirthTimeToVietnamSlot(
  solarBirthDate: string,
  timeHHMM: string,
  ianaTimeZone: string
): ConvertedBirthTime | null {
  const dMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((solarBirthDate || '').trim());
  const tMatch = /^(\d{1,2}):(\d{1,2})$/.exec((timeHHMM || '').trim());
  if (!dMatch || !tMatch || !ianaTimeZone) return null;

  const day = parseInt(dMatch[1], 10);
  const month = parseInt(dMatch[2], 10);
  const year = parseInt(dMatch[3], 10);
  const hour = parseInt(tMatch[1], 10);
  const minute = parseInt(tMatch[2], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;

  try {
    // Ước lượng UTC ban đầu rồi hiệu chỉnh theo độ lệch thực tế của múi giờ IANA tại thời điểm đó (hỗ trợ DST)
    const targetWallUtcMs = Date.UTC(year, month - 1, day, hour, minute);
    let utcMs = targetWallUtcMs;
    for (let iter = 0; iter < 2; iter++) {
      const p = getZonedParts(utcMs, ianaTimeZone);
      const renderedUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
      utcMs += targetWallUtcMs - renderedUtcMs;
    }

    const vn = getZonedParts(utcMs, 'Asia/Ho_Chi_Minh');
    const vnSolarBirthDate = `${String(vn.day).padStart(2, '0')}/${String(vn.month).padStart(
      2,
      '0'
    )}/${vn.year}`;
    const vnTimeHHMM = `${String(vn.hour).padStart(2, '0')}:${String(vn.minute).padStart(2, '0')}`;
    const birthTimeIndex = hourToBirthTimeIndex(vn.hour);
    const dateShifted = vnSolarBirthDate !== solarBirthDate.trim();

    return {
      vnSolarBirthDate,
      vnTimeHHMM,
      birthTimeIndex,
      dateShifted,
      sourceSummary: `${timeHHMM} ngày ${solarBirthDate} (${ianaTimeZone}) → ${vnTimeHHMM} ngày ${vnSolarBirthDate} giờ Việt Nam (${
        BIRTH_HOUR_LABELS[birthTimeIndex] || `Slot ${birthTimeIndex}`
      })${dateShifted ? ' [Có chuyển ngày]' : ''}`,
    };
  } catch {
    return null;
  }
}

/**
 * Xây dựng danh sách tối đa 4 khung giờ ứng viên (`0–12`) từ câu hỏi của người dùng
 * hoặc lấy 3 khung giờ liền kề quanh `currentIndex` (xử lý đúng ranh giới giờ Tý 0 ↔ 12).
 */
export function buildCandidateTimeIndices(currentIndex: number, text: string): number[] {
  const picked: number[] = [];
  const pushIdx = (idx: number) => {
    if (idx >= 0 && idx <= 12 && !picked.includes(idx)) picked.push(idx);
  };

  const nfcLower = (text || '').normalize('NFC').toLowerCase();
  const norm = normAscii(text);

  // 1. Phân biệt Tý vs Tỵ dựa trên chuỗi có dấu trước khi bỏ dấu
  if (/\bgiờ\s+tý\b/.test(nfcLower)) {
    pushIdx(0);
    pushIdx(12);
  }
  if (/\bgiờ\s+tỵ\b/.test(nfcLower)) {
    pushIdx(5);
  }

  // 2. Các Địa Chi giờ khác (không trùng âm Tý/Tỵ)
  const chiSlots: Array<[RegExp, number]> = [
    [/\bgio\s+suu\b/, 1],
    [/\bgio\s+dan\b/, 2],
    [/\bgio\s+mao\b/, 3],
    [/\bgio\s+thin\b/, 4],
    [/\bgio\s+ngo\b/, 6],
    [/\bgio\s+mui\b/, 7],
    [/\bgio\s+than\b/, 8],
    [/\bgio\s+dau\b/, 9],
    [/\bgio\s+tuat\b/, 10],
    [/\bgio\s+hoi\b/, 11],
  ];
  for (const [re, idx] of chiSlots) {
    if (re.test(norm)) pushIdx(idx);
  }

  // 3. Khoảng giờ số (VD: "9h-13h", "từ 9 đến 13 giờ", "khoảng 10h")
  const rangeMatch =
    /\b(?:tu\s+)?(\d{1,2})\s*(?:h|gio|:00)?\s*(?:-|den|toi)\s*(\d{1,2})\s*(?:h|gio|:00)?\b/.exec(
      norm
    );
  if (rangeMatch) {
    const startH = parseInt(rangeMatch[1], 10);
    const endH = parseInt(rangeMatch[2], 10);
    if (startH >= 0 && startH <= 23 && endH >= 0 && endH <= 24) {
      let h = startH;
      for (let step = 0; step < 8; step++) {
        pushIdx(hourToBirthTimeIndex(h));
        if (h === (endH === 24 ? 0 : endH) || picked.length >= 4) break;
        h = (h + 2) % 24;
      }
    }
  }

  if (picked.length > 0) {
    return picked.slice(0, 4);
  }

  // Mặc định: xét [giờ trước, giờ hiện tại, giờ sau] quanh currentIndex
  const safeCur = currentIndex >= 0 && currentIndex <= 12 ? currentIndex : 0;
  const prev = safeCur === 0 ? 12 : safeCur - 1;
  const next = safeCur === 12 ? 0 : safeCur + 1;
  return [prev, safeCur, next];
}

const EVENT_RULES: Array<{
  category: LifeEventCategory;
  label: string;
  pattern: RegExp;
}> = [
  {
    category: 'career',
    label: 'Công việc / Chức vụ',
    pattern:
      /(doi viec|thang chuc|khoi nghiep|nghi viec|mat viec|cong viec|su nghiep|len chuc|mo cong ty|nham chuc)/,
  },
  {
    category: 'finance',
    label: 'Tài chính / Nhà đất',
    pattern: /(mua nha|mua dat|mat tien|no nan|pha san|kiem lon|dau tu|tai chinh|trung lon)/,
  },
  {
    category: 'love',
    label: 'Hôn nhân / Gia đạo',
    pattern: /(ket hon|cuoi|ly hon|chia tay|sinh con|co con|hon nhan|tinh cam|lap gia dinh)/,
  },
  {
    category: 'health',
    label: 'Sức khỏe / Tai nạn',
    pattern: /(tai nan|phau thuat|nhap vien|benh nang|chan thuong|suc khoe|om nang|bien co)/,
  },
  {
    category: 'education',
    label: 'Học tập / Thi cử',
    pattern: /(thi do|dau dai hoc|du hoc|tot nghiep|hoc bong|thi cu)/,
  },
];

/**
 * Trích xuất các mốc sự kiện đã qua (năm + loại sự kiện) từ hội thoại.
 */
export function extractLifeEventsFromTexts(
  texts: string[],
  birthYear: number
): LifeEventMilestone[] {
  const events: LifeEventMilestone[] = [];
  const seen = new Set<string>();

  for (const raw of texts) {
    const clauses = normAscii(raw).split(/[,.;!?\n]+/);
    for (const clause of clauses) {
      const yearMatches = clause.match(/\b(19\d{2}|20\d{2}|2100)\b/g);
      if (!yearMatches) continue;
      for (const rule of EVENT_RULES) {
        if (!rule.pattern.test(clause)) continue;
        for (const ym of yearMatches) {
          const y = parseInt(ym, 10);
          if (y < birthYear || y > 2100) continue;
          const key = `${y}:${rule.category}`;
          if (seen.has(key)) continue;
          seen.add(key);
          events.push({ year: y, category: rule.category, label: rule.label });
          if (events.length >= 5) return events;
        }
      }
    }
  }

  return events;
}

const CATEGORY_PALACE_KWS: Record<LifeEventCategory, string[]> = {
  career: ['quan loc', 'menh'],
  finance: ['tai bach', 'dien trach'],
  love: ['phu the', 'tu tuc'],
  health: ['tat ach', 'thien di', 'menh'],
  education: ['quan loc', 'phu mau', 'menh'],
};

/**
 * Đối chiếu các khung giờ ứng viên trên cùng một tập mốc sự kiện đã xảy ra.
 */
export function compareBirthTimeCandidates(
  profile: PersonProfile,
  candidateIndices: number[],
  events: LifeEventMilestone[]
): { evaluations: BirthTimeCandidateEval[]; isTied: boolean } {
  const evaluations: BirthTimeCandidateEval[] = [];

  for (const idx of candidateIndices) {
    const candProfile: PersonProfile = { ...profile, birthTimeIndex: idx };
    const chart = getNatalChart(candProfile);
    const menhPalace = chart.palaces.find((p) => normAscii(p.name).includes('menh'));
    const menhSummary =
      menhPalace?.majorStars
        .map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`)
        .join(', ') || 'Vô Chính Diệu';

    let score = 0;
    const matchedDetails: string[] = [];
    const missedYears: number[] = [];

    for (const ev of events) {
      const targetKws = CATEGORY_PALACE_KWS[ev.category];
      const targetPalaceSet = new Set<number>();
      chart.palaces.forEach((p, pIdx) => {
        if (targetKws.some((kw) => normAscii(p.name).includes(kw))) {
          targetPalaceSet.add(pIdx);
        }
      });

      try {
        const horo = getDailyHoroscope(candProfile, `${ev.year}-06-15`, idx);
        const extStars = getYearlyExtendedStars(candProfile, chart, ev.year);
        const reasons: string[] = [];

        if (targetPalaceSet.has(horo.yearly.soulPalaceIndex)) {
          score += 2;
          reasons.push(`Lưu Niên nhập ${chart.palaces[horo.yearly.soulPalaceIndex]?.name}`);
        }
        if (horo.age && targetPalaceSet.has(horo.age.soulPalaceIndex)) {
          score += 1;
          reasons.push(`Tiểu vận nhập ${chart.palaces[horo.age.soulPalaceIndex]?.name}`);
        }

        for (const ov of horo.decadal?.palaceOverlays || []) {
          if (targetPalaceSet.has(ov.palaceIndex) && ov.mutagens.length > 0) {
            score += 2;
            reasons.push(`ĐV ${ov.mutagens.join(', ')}@${chart.palaces[ov.palaceIndex]?.name}`);
          }
        }
        for (const ov of horo.yearly.palaceOverlays) {
          if (targetPalaceSet.has(ov.palaceIndex) && ov.mutagens.length > 0) {
            score += 2;
            reasons.push(`LN ${ov.mutagens.join(', ')}@${chart.palaces[ov.palaceIndex]?.name}`);
          }
        }

        for (const st of extStars) {
          if (!targetPalaceSet.has(st.palaceIndex)) continue;
          const matchStar =
            (ev.category === 'love' && /Hồng Loan|Thiên Hỉ/.test(st.name)) ||
            (ev.category === 'health' && /Kình Dương|Đà La|Tang Môn|Bạch Hổ/.test(st.name)) ||
            (ev.category === 'finance' && /Lộc Tồn|Thiên Mã/.test(st.name)) ||
            ((ev.category === 'career' || ev.category === 'education') &&
              /Văn Xương|Văn Khúc|Thiên Khôi|Thiên Việt/.test(st.name));
          if (matchStar) {
            score += 1;
            reasons.push(`${st.name}@${st.palaceName}`);
          }
        }

        if (reasons.length > 0) {
          matchedDetails.push(`${ev.year} (${ev.label}): ${reasons.slice(0, 3).join(', ')}`);
        } else {
          missedYears.push(ev.year);
        }
      } catch {
        missedYears.push(ev.year);
      }
    }

    evaluations.push({
      timeIndex: idx,
      timeLabel: BIRTH_HOUR_LABELS[idx] || `Khung giờ #${idx}`,
      menhSummary,
      bodyPalaceName: chart.bodyPalaceName || 'Chưa rõ',
      score,
      matchedDetails,
      missedYears,
    });
  }

  evaluations.sort((a, b) => b.score - a.score);
  const isTied =
    evaluations.length >= 2 &&
    events.length > 0 &&
    evaluations[0].score === evaluations[1].score;

  return { evaluations, isTied };
}

/**
 * Tạo ngữ cảnh đối chiếu giờ sinh cho AI khi người dùng hỏi định giờ sinh / nghi ngờ sai giờ / hỏi múi giờ.
 */
export function formatBirthTimeRectificationContext(
  profile: PersonProfile,
  question: string,
  contextTexts: string[] = []
): string {
  const normQ = normAscii(question);
  const normRecent = normAscii(contextTexts[0] || '');
  const triggersRectification =
    /(dinh gio sinh|khong nho gio|quen gio|khong chac gio|sai gio sinh|kiem chung gio|doi chieu gio|gio nao dung|sinh o nuoc ngoai|mui gio|gio ty|le gio)/.test(
      normQ
    ) ||
    /(dinh gio sinh|khong chac gio|doi chieu gio)/.test(normRecent);

  if (!triggersRectification) return '';

  const birthYear = parseInt(String(profile.solarBirthDate || '').split('/')[2] || '1995', 10) || 1995;
  const lines: string[] = [`=== ĐỐI CHIẾU GIỜ SINH & MÚI GIỜ (ENGINE ĐỢT 5) ===`];

  if (profile.birthTimeExact && profile.birthTimeZone) {
    const conv = convertBirthTimeToVietnamSlot(
      profile.solarBirthDate,
      profile.birthTimeExact,
      profile.birthTimeZone
    );
    if (conv) {
      lines.push(`• Quy đổi múi giờ gốc: ${conv.sourceSummary}`);
    }
  }

  const candidates = buildCandidateTimeIndices(profile.birthTimeIndex, `${question}\n${contextTexts[0] || ''}`);
  const events = extractLifeEventsFromTexts([question, ...contextTexts], birthYear);
  const { evaluations, isTied } = compareBirthTimeCandidates(profile, candidates, events);

  lines.push(
    `• Giờ đang lưu trong hồ sơ: ${
      BIRTH_HOUR_LABELS[profile.birthTimeIndex] || `Slot ${profile.birthTimeIndex}`
    }${profile.birthTimeAccuracy ? ` (độ chắc: ${profile.birthTimeAccuracy})` : ''}`
  );

  for (const ev of evaluations) {
    const matchInfo =
      events.length > 0
        ? ` | Điểm khớp mốc: ${ev.score}${
            ev.matchedDetails.length > 0 ? ` [${ev.matchedDetails.join(' ; ')}]` : ' [Chưa khớp rõ]'
          }${ev.missedYears.length > 0 ? ` | Mốc chưa rõ: ${ev.missedYears.join(', ')}` : ''}`
        : '';
    lines.push(
      `  - ${ev.timeLabel}: Mệnh [${ev.menhSummary}], Thân tại ${ev.bodyPalaceName}${matchInfo}`
    );
  }

  if (events.length === 0) {
    lines.push(
      `• Ghi chú: Đương số chưa nêu mốc sự kiện có năm cụ thể; hãy hỏi thêm 1–2 mốc lớn đã qua (VD: năm đổi việc, kết hôn, mua nhà hoặc biến cố sức khỏe) để đối chiếu, KHÔNG tự đoán hay tự sửa giờ sinh.`
    );
  } else if (isTied) {
    lines.push(
      `• Ghi chú: Hai khung giờ đầu đang ĐỒNG HẠNG điểm khớp; hãy nêu rõ lý do đồng hạng và hỏi thêm 1 mốc sự kiện khác biệt (hoặc tính cách/ngoại hình thực tế) để phân biệt, KHÔNG tự sửa giờ sinh khi chưa có xác nhận.`
    );
  } else {
    lines.push(
      `• Ghi chú: Chỉ trình bày bảng so sánh và đề xuất khung giờ khớp nhất kèm căn cứ; KHÔNG tự ý khẳng định chắc chắn 100% hay tự sửa hồ sơ nếu người dùng chưa xác nhận.`
    );
  }

  return lines.join('\n');
}
