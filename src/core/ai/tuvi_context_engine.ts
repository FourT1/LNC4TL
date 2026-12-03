// ============================================================================
// ai/tuvi_context_engine.ts — Engine bơm dữ liệu Tử Vi động 2 lớp cho Đại Sư AI
// Lớp 1: Tam Hợp Mệnh, Đại Vận hiện tại/kế tiếp, Lưu Niên năm hiện tại, Tạp diệu chọn lọc
// Lớp 2: Tự động tính Lưu Niên & Lưu Nguyệt 12 tháng cho mọi năm user hỏi (sinh -> 2100)
// ============================================================================

import type { NatalChart, PalaceData, PersonProfile } from '../types';
import { getLunarDateInfo } from '../calendar_engine';
import { canonicalStarKey, getDailyHoroscope, getHoroscopeForDate } from '../tuvi_engine';
import {
  analyzePalaceRelations,
  computePhiHoaFromPalace,
  detectStarFormations,
  findPalaceIndexByQuery,
  rotatePalacesTaiChi,
} from '../tuvi_palace_analysis';
import {
  formatTimingOverlapSummary,
  getSolarMonthLunarSpan,
  getYearlyExtendedStars,
  resolveLunarMonthToSolarMidDate,
} from '../tuvi_timing';
import { formatBirthTimeRectificationContext } from '../tuvi_birth_time';

const MUTAGEN_ORDER = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];

/** Danh sách tạp diệu có giá trị luận giải cao (dùng canonicalStarKey để khớp chuẩn chính tả) */
const IMPORTANT_ADJECTIVE_STAR_KEYS = new Set(
  [
    'Hồng Loan',
    'Đào Hoa',
    'Thiên Hỉ',
    'Cô Thần',
    'Quả Tú',
    'Thiên Hình',
    'Thiên Riêu',
    'Thiên Y',
    'Thiên Mã',
    'Thiên Đức',
    'Nguyệt Đức',
    'Thiên Quan',
    'Thiên Phúc',
    'Thiên Không',
    'Phá Toái',
    'Tang Môn',
    'Bạch Hổ',
    'Thiên Khốc',
    'Thiên Hư',
  ].map(canonicalStarKey)
);

/** Cache kết quả tính Lưu Niên / Lưu Nguyệt theo năm để tránh gọi iztro lặp lại */
const dynamicYearCache = new Map<string, string>();

/** Chuẩn hóa tiếng Việt không dấu để bắt chuẩn từ khóa dù user gõ không dấu hoặc viết tắt */
export function normalizeViText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Lọc tạp diệu trọng yếu trong một cung */
export function formatImportantAdjectiveStars(palace: PalaceData): string {
  if (!Array.isArray(palace.adjectiveStars) || palace.adjectiveStars.length === 0) return '';
  const picked = palace.adjectiveStars
    .map((s) => s.name)
    .filter((name) => IMPORTANT_ADJECTIVE_STAR_KEYS.has(canonicalStarKey(name)));
  return picked.slice(0, 6).join(', ');
}

/**
 * Nếu người dùng hỏi đích danh một sao cụ thể (kể cả tạp diệu ngoài danh sách ưu tiên),
 * tìm và trả về vị trí chính xác trên 12 cung để AI không bao giờ bỏ sót.
 */
export function findMentionedStarsOnChart(chart: NatalChart, question: string): string {
  const normQ = normalizeViText(question);
  if (!normQ) return '';

  const foundLines: string[] = [];
  const seen = new Set<string>();

  for (const p of chart.palaces) {
    const allStars = [...p.majorStars, ...p.minorStars, ...p.adjectiveStars];
    for (const s of allStars) {
      const name = (s.name || '').trim();
      const normName = normalizeViText(name);
      if (normName.length < 4 || seen.has(normName)) continue;
      if (normQ.includes(normName)) {
        seen.add(normName);
        foundLines.push(
          `  • Sao "${name}" đang đóng tại cung ${p.name} (Can Chi cung: ${p.ganZhi})${
            s.brightness ? ` (${s.brightness})` : ''
          }${s.mutagen ? ` [Hóa ${s.mutagen}]` : ''}`
        );
      }
    }
  }

  if (foundLines.length === 0) return '';
  return [`=== VỊ TRÍ SAO ĐƯỢC HỎI TRÊN LÁ SỐ ===`, ...foundLines.slice(0, 6)].join('\n');
}

function getBirthYear(profile: PersonProfile): number {
  const parts = String(profile.solarBirthDate || '').split('/');
  const y = parseInt(parts[2] || '', 10);
  return Number.isFinite(y) && y >= 1900 ? y : 1995;
}

function summarizeYearHoroscope(
  profile: PersonProfile,
  chart: NatalChart,
  targetYear: number,
  includeMonthly: boolean
): string {
  const cacheKey = `${profile.id}|${profile.solarBirthDate}|${profile.birthTimeIndex}|${targetYear}|${
    includeMonthly ? 'M' : 'Y'
  }`;
  const cached = dynamicYearCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const lines: string[] = [];
  const nominalAge = targetYear - getBirthYear(profile) + 1;

  // Tìm cung Đại Vận ứng với targetYear dựa trên khoảng tuổi [min, max]
  const decadalPalace = chart.palaces.find((p) => {
    if (!p.decadalAge) return false;
    const m = /(\d+)\s*,\s*(\d+)/.exec(String(p.decadalAge));
    if (!m) return false;
    const minAge = parseInt(m[1], 10);
    const maxAge = parseInt(m[2], 10);
    return nominalAge >= minAge && nominalAge <= maxAge;
  });

  try {
    const midYearDate = `${targetYear}-06-15`;
    const horo = getDailyHoroscope(profile, midYearDate);
    const rawHoro = getHoroscopeForDate(profile, midYearDate, profile.birthTimeIndex);
    const yearlyPalace = chart.palaces[horo.yearly.soulPalaceIndex];
    const agePalace =
      horo.age && typeof horo.age.soulPalaceIndex === 'number'
        ? chart.palaces[horo.age.soulPalaceIndex]
        : undefined;

    const yearlyMutagens: string[] = [];
    for (const ov of horo.yearly.palaceOverlays) {
      const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
      for (const mu of ov.mutagens) {
        yearlyMutagens.push(`${mu} (cung ${pName})`);
      }
    }
    const yearlyKeyStars = getYearlyExtendedStars(profile, chart, targetYear)
      .slice(0, 12)
      .map((st) => `${st.name} (cung ${st.palaceName})`);

    // Tứ Hóa Đại Vận của năm targetYear (nếu iztro trả về)
    let decadalMutagenText = '';
    const decadalMutagenArr: string[] = Array.isArray(rawHoro?.decadal?.mutagen)
      ? rawHoro.decadal.mutagen
      : [];
    if (decadalMutagenArr.length > 0) {
      decadalMutagenText = decadalMutagenArr
        .map((star, idx) => (star ? `${star} Hóa ${MUTAGEN_ORDER[idx] || idx}` : ''))
        .filter(Boolean)
        .join(', ');
    }

    lines.push(
      `• Năm ${targetYear} (${nominalAge} tuổi mụ):`,
      decadalPalace
        ? `  - Đại Vận: Cung ${decadalPalace.name} (${decadalPalace.ganZhi}, tuổi ${decadalPalace.decadalAge})${
            decadalMutagenText ? ` | Tứ Hóa Đại Vận: [${decadalMutagenText}]` : ''
          }`
        : '',
      yearlyPalace
        ? `  - Lưu Niên (Thái Tuế): Cung ${yearlyPalace.name} (${yearlyPalace.ganZhi})`
        : '',
      agePalace
        ? `  - Tiểu vận (${nominalAge} tuổi): Cung ${agePalace.name} (${agePalace.ganZhi})`
        : '',
      yearlyMutagens.length > 0 ? `  - Lưu Tứ Hóa năm ${targetYear}: ${yearlyMutagens.join('; ')}` : '',
      yearlyKeyStars.length > 0 ? `  - Sao Lưu Niên nổi bật: ${yearlyKeyStars.join(', ')}` : ''
    );

    if (includeMonthly) {
      lines.push(`  - Chi tiết Lưu Nguyệt 12 tháng Dương lịch năm ${targetYear} (kèm tháng Âm lịch tương ứng):`);
      for (let month = 1; month <= 12; month++) {
        const mHoro = getDailyHoroscope(profile, `${targetYear}-${month}-15`);
        const lunarSpan = getSolarMonthLunarSpan(targetYear, month);
        const mPalace = chart.palaces[mHoro.monthly.soulPalaceIndex];
        const mMutagens: string[] = [];
        for (const ov of mHoro.monthly.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) {
            mMutagens.push(`${mu}@${pName}`);
          }
        }
        lines.push(
          `    + Tháng ${month}/${targetYear} DL (${lunarSpan}): Cung ${mPalace?.name || '?'} (${mPalace?.ganZhi || ''})${
            mMutagens.length > 0 ? ` | Lưu Tứ Hóa: ${mMutagens.join(', ')}` : ''
          }`
        );
      }
    }
  } catch {
    // Fallback tối thiểu nếu năm nằm ngoài biên
    if (decadalPalace) {
      lines.push(
        `• Năm ${targetYear} (${nominalAge} tuổi mụ): Đang ở Đại Vận cung ${decadalPalace.name} (${decadalPalace.ganZhi}, tuổi ${decadalPalace.decadalAge}).`
      );
    }
  }

  const out = lines.filter(Boolean).join('\n');
  dynamicYearCache.set(cacheKey, out);
  return out;
}

/**
 * Lớp 1: Bổ sung thông tin nền còn thiếu (Tam Hợp Mệnh, Đại Vận hiện tại/kế tiếp, Lưu Niên năm nay).
 */
export function buildEnrichedNatalSupplement(
  profile: PersonProfile,
  chart: NatalChart,
  selectedDate: Date
): string {
  const currentYear = selectedDate.getFullYear();
  const birthYear = getBirthYear(profile);
  const nominalAge = currentYear - birthYear + 1;

  // Tam hợp & Đối cung của các cung trọng yếu (Mệnh, Quan Lộc, Tài Bạch, Phu Thê)
  const menhIdx = chart.palaces.findIndex((p) => p.name.toLowerCase().includes('mệnh'));
  const tamHopText =
    menhIdx >= 0
      ? `Tam hợp Mệnh: [${chart.palaces[menhIdx]?.name}, ${
          chart.palaces[(menhIdx + 4) % 12]?.name
        }, ${chart.palaces[(menhIdx + 8) % 12]?.name}]`
      : '';
  const oppositePairs: string[] = [];
  for (const [label, kw] of [
    ['Mệnh', 'mệnh'],
    ['Quan Lộc', 'quan'],
    ['Tài Bạch', 'tài'],
    ['Phu Thê', 'phu thê'],
  ] as const) {
    const idx = chart.palaces.findIndex((p) => p.name.toLowerCase().includes(kw));
    if (idx >= 0) {
      const opp = chart.palaces[(idx + 6) % 12];
      if (opp) oppositePairs.push(`${label} ↔ ${opp.name}`);
    }
  }
  const oppositeText =
    oppositePairs.length > 0 ? `Đối cung (Xung chiếu): ${oppositePairs.join(' | ')}` : '';

  // Xác định Đại Vận kế tiếp
  const nextDecadalAge = nominalAge + 10;
  const nextDecadalPalace = chart.palaces.find((p) => {
    if (!p.decadalAge) return false;
    const m = /(\d+)\s*,\s*(\d+)/.exec(String(p.decadalAge));
    if (!m) return false;
    return nextDecadalAge >= parseInt(m[1], 10) && nextDecadalAge <= parseInt(m[2], 10);
  });

  const currentYearSummary = summarizeYearHoroscope(profile, chart, currentYear, false);
  const formations = detectStarFormations(chart);
  const formationLine =
    formations.length > 0
      ? `• Cách cục nổi bật trên lá số:\n${formations.map((f) => `  - ${f.summary}`).join('\n')}`
      : '';

  return [
    `=== ĐẠI VẬN & LƯU NIÊN HIỆN TẠI (${currentYear}) ===`,
    tamHopText ? `• ${tamHopText}` : '',
    oppositeText ? `• ${oppositeText}` : '',
    formationLine,
    currentYearSummary,
    nextDecadalPalace
      ? `• Đại Vận kế tiếp: Cung ${nextDecadalPalace.name} (${nextDecadalPalace.ganZhi}, tuổi ${nextDecadalPalace.decadalAge})`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Lớp 2B (Đợt 3): Tự động bơm Quan hệ cung (Tam Phương Tứ Chính, Giáp cung, Nhị hợp),
 * Phi cung Tứ Hóa / Tự Hóa và Lập Thái Cực khi người dùng hỏi tới cung chức năng hoặc kỹ thuật liên quan.
 */
export function buildDynamicPalaceAnalysisContext(
  chart: NatalChart,
  question: string,
  contextTexts: string[] = []
): string {
  const normQ = normalizeViText(question);
  const normCtx = normalizeViText([question, ...contextTexts.slice(0, 2)].join(' '));
  if (!normQ) return '';

  const asksTechnique =
    /(phi hoa|phi cung|tu hoa|ly tam|huong tam|giap cung|nhi hop|tam phuong|tu chinh|xung chieu|lap thai cuc|chuyen cung)/.test(
      normQ
    );
  const asksTaiChi =
    /(lap thai cuc|chuyen cung|phu the lam menh|menh tam thoi)/.test(normCtx);

  let targetIndices = findPalaceIndexByQuery(chart, question);
  if (targetIndices.length === 0 && (asksTechnique || asksTaiChi)) {
    // Nếu hỏi chung về Phi Hóa / Tự Hóa mà không nêu tên cung → lấy cung Mệnh; nếu hỏi Lập Thái Cực → ưu tiên Phu Thê nếu có nhắc vợ/chồng
    const prefersPhuThe = asksTaiChi && /(vo|chong|phu the|hon nhan)/.test(normCtx);
    const defaultIdx = chart.palaces.findIndex((p) =>
      normalizeViText(p.name).includes(prefersPhuThe ? 'phu the' : 'menh')
    );
    if (defaultIdx >= 0) targetIndices = [defaultIdx];
  }

  if (!asksTechnique && !asksTaiChi && targetIndices.length === 0) {
    return '';
  }

  const lines: string[] = [];

  for (const idx of targetIndices.slice(0, 2)) {
    const rel = analyzePalaceRelations(chart, idx);
    if (rel) {
      lines.push(
        `• Quan hệ cung ${rel.base.name} (${rel.base.ganZhi}): Tam hợp [${rel.tamHop
          .map((p) => `${p.name} (${p.ganZhi})`)
          .join(', ')}] | Xung chiếu [${rel.opposite.name} (${rel.opposite.ganZhi})] | Giáp cung [${rel.flanking
          .map((p) => p.name)
          .join(', ')}]${
          rel.nhiHop ? ` | Nhị hợp [${rel.nhiHop.name} (${rel.nhiHop.ganZhi})]` : ''
        }`
      );
    }

    const phi = computePhiHoaFromPalace(chart, idx);
    if (phi && phi.paths.length > 0) {
      const pathText = phi.paths
        .map((p) => {
          const tag =
            p.selfTransform === 'ly_tam'
              ? ' [Tự Hóa Ly tâm]'
              : p.selfTransform === 'huong_tam'
                ? ' [Tự Hóa Hướng tâm]'
                : '';
          return `Hóa ${p.mutagen} (${p.starName}) → ${p.targetPalaceName}${tag}`;
        })
        .join(' | ');
      lines.push(`• Phi cung Tứ Hóa từ ${phi.sourcePalace.name} (Can ${phi.stem}): ${pathText}`);
    }
  }

  if (asksTaiChi && targetIndices.length > 0) {
    const baseIdx = targetIndices[0];
    const basePalace = chart.palaces[baseIdx];
    const mappings = rotatePalacesTaiChi(chart, baseIdx);
    const keyTempNames = new Set([
      'Mệnh',
      'Quan Lộc',
      'Tài Bạch',
      'Thiên Di',
      'Phúc Đức',
      'Điền Trạch',
    ]);
    const picked = mappings
      .filter((m) => keyTempNames.has(m.tempName))
      .map((m) => {
        const majors =
          m.originalPalace.majorStars.map((s) => s.name).join(', ') || 'Vô Chính Diệu';
        return `${m.tempName} tạm thời = ${m.originalPalace.name} gốc [${majors}]`;
      });
    if (picked.length > 0) {
      lines.push(
        `• Lập Thái Cực lấy cung ${basePalace?.name || '?'} làm Mệnh tạm thời: ${picked.join(' | ')}`
      );
    }
  }

  if (lines.length === 0) return '';
  return [
    `=== PHÂN TÍCH QUAN HỆ CUNG, PHI HÓA & THÁI CỰC (ENGINE ĐỢT 3) ===`,
    ...lines,
  ].join('\n');
}

/**
 * Lớp 2: Tự động nhận diện mốc năm/tháng/hậu vận xuyên suốt cuộc hội thoại (câu hỏi hiện tại + history)
 * để giữ liền mạch dữ liệu Lưu Niên & Lưu Nguyệt qua các lượt hỏi–đáp.
 */
export function buildDynamicTimeContext(
  profile: PersonProfile,
  chart: NatalChart,
  question: string,
  selectedDate: Date,
  contextTexts: string[] = []
): string {
  const orderedTexts = [question, ...contextTexts]
    .map((t) => (t || '').trim())
    .filter(Boolean);
  if (orderedTexts.length === 0) return '';

  const normalizedList = orderedTexts.map(normalizeViText);
  const combinedNorm = normalizedList.join('\n');

  const currentYear = selectedDate.getFullYear();
  const birthYear = getBirthYear(profile);
  const collectedYears: number[] = [];
  const pushYear = (y: number) => {
    if (y >= birthYear && y <= 2100 && !collectedYears.includes(y)) {
      collectedYears.push(y);
    }
  };

  for (const norm of normalizedList) {
    // Bắt mọi năm 4 chữ số trong câu hỏi/ngữ cảnh (VD: 2024, 2027, 2035...)
    const yearMatches = norm.match(/\b(19\d{2}|20\d{2}|2100)\b/g);
    if (yearMatches) {
      for (const ym of yearMatches) {
        pushYear(parseInt(ym, 10));
      }
    }
    if (/(nam sau|nam toi|sang nam)/.test(norm)) pushYear(currentYear + 1);
    if (/(nam ngoai|nam truoc)/.test(norm)) pushYear(currentYear - 1);
    if (/2 nam toi/.test(norm)) {
      pushYear(currentYear + 1);
      pushYear(currentYear + 2);
    }
  }

  const asksAboutMonths =
    /(thang|\bthg\b|\bt(?:1[0-2]|[1-9])\b|khi nao|luc nao|thoi diem|quy\s*[1-4]|3 thang|6 thang|nua nam|dau nam|cuoi nam)/.test(
      combinedNorm
    );
  const blocks: string[] = [];

  // Trường hợp 0: Người dùng hỏi ngày cụ thể (dd/mm/yyyy hoặc "ngay d thang m nam yyyy") khác ngày đang mở
  const specificDateMatch =
    /\b(\d{1,2})[/\-](\d{1,2})[/\-](19\d{2}|20\d{2}|2100)\b/.exec(combinedNorm) ||
    /\bngay\s+(\d{1,2})\s+thang\s+(\d{1,2})\s+nam\s+(19\d{2}|20\d{2}|2100)\b/.exec(combinedNorm);
  if (specificDateMatch) {
    const qDay = parseInt(specificDateMatch[1], 10);
    const qMonth = parseInt(specificDateMatch[2], 10);
    const qYear = parseInt(specificDateMatch[3], 10);
    const sameAsScreen =
      qDay === selectedDate.getDate() &&
      qMonth === selectedDate.getMonth() + 1 &&
      qYear === currentYear;
    if (!sameAsScreen && qMonth >= 1 && qMonth <= 12 && qDay >= 1 && qDay <= 31) {
      try {
        const qLunar = getLunarDateInfo(qYear, qMonth, qDay);
        const qHoro = getDailyHoroscope(profile, `${qYear}-${qMonth}-${qDay}`);
        const dPalace = chart.palaces[qHoro.daily.soulPalaceIndex];
        const dMutagens: string[] = [];
        for (const ov of qHoro.daily.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) dMutagens.push(`${mu}@${pName}`);
        }
        blocks.push(
          `• Ngày được hỏi riêng (${String(qDay).padStart(2, '0')}/${String(qMonth).padStart(
            2,
            '0'
          )}/${qYear}): Âm lịch ${qLunar.lunarDayName} ${qLunar.lunarMonthName}, Ngày ${
            qLunar.dayCanChi
          } (${qLunar.isHuangDao ? 'Hoàng Đạo' : 'Hắc Đạo'}) | Lưu Nhật tại cung ${
            dPalace?.name || '?'
          } (${dPalace?.ganZhi || ''})${
            dMutagens.length > 0 ? ` | Lưu Tứ Hóa ngày: ${dMutagens.join(', ')}` : ''
          }`
        );
      } catch {
        // ignore invalid date
      }
    }
  }

  // Trường hợp 0B: Người dùng hỏi đích danh một tháng Âm lịch (VD: "tháng 8 âm năm 2026", "tháng Giêng âm")
  const lunarMonthMatch =
    /\bthang\s+(gieng|chap|1[0-2]|[1-9])\s*(nhuan)?\s*(?:am|al|am lich)(?:\s*(?:nam\s*)?(19\d{2}|20\d{2}|2100))?\b/.exec(
      combinedNorm
    );
  if (lunarMonthMatch) {
    const rawM = lunarMonthMatch[1];
    const lunarM = rawM === 'gieng' ? 1 : rawM === 'chap' ? 12 : parseInt(rawM, 10);
    const isLeapReq = Boolean(lunarMonthMatch[2]);
    const lunarY = lunarMonthMatch[3]
      ? parseInt(lunarMonthMatch[3], 10)
      : collectedYears[0] ?? currentYear;
    const resolved = resolveLunarMonthToSolarMidDate(lunarY, lunarM, isLeapReq);
    if (resolved) {
      try {
        const lHoro = getDailyHoroscope(profile, resolved.iso, profile.birthTimeIndex);
        const lPalace = chart.palaces[lHoro.monthly.soulPalaceIndex];
        const lMutagens: string[] = [];
        for (const ov of lHoro.monthly.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) lMutagens.push(`${mu}@${pName}`);
        }
        blocks.push(
          `• Mốc Tháng ${lunarM}${resolved.usedLeap ? ' Nhuận' : ''} Âm lịch năm ${lunarY} (giữa tháng ứng ngày ${resolved.label} DL): Lưu Nguyệt tại cung ${
            lPalace?.name || '?'
          } (${lPalace?.ganZhi || ''})${
            lMutagens.length > 0 ? ` | Lưu Tứ Hóa tháng: ${lMutagens.join(', ')}` : ''
          }`
        );
      } catch {
        // ignore
      }
    }
  }

  // Trường hợp 1: Người dùng nêu năm cụ thể (VD: "năm 2027 tháng nào tốt") -> tối đa 2 năm/lượt
  const nonCurrentYears = collectedYears.filter((y) => y !== currentYear);
  const futureYears = nonCurrentYears.filter((y) => y > currentYear);
  const pastYears = nonCurrentYears.filter((y) => y < currentYear);
  const selectedDynamicYears = [...futureYears, ...pastYears].slice(0, 2);

  if (collectedYears.includes(currentYear) && asksAboutMonths) {
    blocks.push(summarizeYearHoroscope(profile, chart, currentYear, true));
  }
  for (const yr of selectedDynamicYears) {
    blocks.push(summarizeYearHoroscope(profile, chart, yr, asksAboutMonths));
  }

  // Trường hợp 1B (Đợt 4): Phân tích Trùng điệp 4 tầng & Ứng kỳ khi hỏi về thời điểm tốt/xấu, biến động hoặc năm cụ thể
  const asksTimingOverlap =
    /(ung ky|trung diep|thang nao|tot|xau|thuan|ky|bien dong|khi nao|luc nao|thoi diem|co hoi|rui ro)/.test(
      combinedNorm
    );
  if (asksTimingOverlap || selectedDynamicYears.length > 0) {
    const focusYear = selectedDynamicYears[0] ?? collectedYears[0] ?? currentYear;
    const focusPalaceIdx = findPalaceIndexByQuery(chart, question)[0];
    blocks.push(formatTimingOverlapSummary(profile, chart, focusYear, focusPalaceIdx));
  }

  // Trường hợp 2: Không nêu năm cụ thể nhưng hỏi "3 tháng tới / 6 tháng tới / tháng sau"
  if (selectedDynamicYears.length === 0 && !collectedYears.includes(currentYear) && asksAboutMonths) {
    const horizonMonths = /6 thang/.test(combinedNorm) ? 6 : /3 thang/.test(combinedNorm) ? 3 : 4;
    const monthLines: string[] = [
      `• Lưu Nguyệt ${horizonMonths} tháng tới (tính từ tháng ${
        selectedDate.getMonth() + 1
      }/${currentYear}):`,
    ];
    for (let offset = 0; offset < horizonMonths; offset++) {
      const d = new Date(currentYear, selectedDate.getMonth() + offset, 15);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      try {
        const mHoro = getDailyHoroscope(profile, `${y}-${m}-15`);
        const mLunar = getLunarDateInfo(y, m, 15);
        const mPalace = chart.palaces[mHoro.monthly.soulPalaceIndex];
        const mMutagens: string[] = [];
        for (const ov of mHoro.monthly.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) mMutagens.push(`${mu}@${pName}`);
        }
        monthLines.push(
          `  - Tháng ${m}/${y} DL (${mLunar.lunarMonthName} ÂL): Cung ${mPalace?.name || '?'} (${mPalace?.ganZhi || ''})${
            mMutagens.length > 0 ? ` | Lưu Tứ Hóa: ${mMutagens.join(', ')}` : ''
          }`
        );
      } catch {
        // ignore
      }
    }
    blocks.push(monthLines.join('\n'));
  }

  // Trường hợp 3: Hỏi tầm nhìn xa ("5 năm tới", "10 năm tới", "hậu vận", "đại vận sau")
  if (/(5 nam|10 nam|hau van|ve gia|dai van sau|tuong lai xa)/.test(combinedNorm)) {
    const nominalAge = currentYear - birthYear + 1;
    const futureDecadals: string[] = [];
    for (const step of [10, 20]) {
      const probeAge = nominalAge + step;
      const pal = chart.palaces.find((p) => {
        if (!p.decadalAge) return false;
        const m = /(\d+)\s*,\s*(\d+)/.exec(String(p.decadalAge));
        if (!m) return false;
        return probeAge >= parseInt(m[1], 10) && probeAge <= parseInt(m[2], 10);
      });
      if (pal) {
        const majors =
          pal.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`).join(', ') ||
          'Vô Chính Diệu';
        futureDecadals.push(
          `  - Đại Vận tuổi ${pal.decadalAge}: Cung ${pal.name} (${pal.ganZhi}) [${majors}]`
        );
      }
    }
    if (futureDecadals.length > 0) {
      blocks.push(`• Tầm nhìn các Đại Vận xa hơn:\n${futureDecadals.join('\n')}`);
    }
  }

  if (blocks.length === 0) return '';
  return [
    `=== DỮ LIỆU LƯU NIÊN / LƯU NGUYỆT THEO CÂU HỎI ===`,
    ...blocks,
  ].join('\n');
}

/**
 * Lớp 2C (Đợt 5): Bơm bảng đối chiếu đa giờ sinh & quy đổi múi giờ IANA khi người dùng hỏi định giờ sinh.
 */
export function buildDynamicBirthTimeContext(
  profile: PersonProfile,
  question: string,
  contextTexts: string[] = []
): string {
  return formatBirthTimeRectificationContext(profile, question, contextTexts);
}
