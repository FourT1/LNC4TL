// ============================================================================
// ai/tuvi_context_engine.ts — Engine bơm dữ liệu Tử Vi động 2 lớp cho Đại Sư AI
// Lớp 1: Tam Hợp Mệnh, Đại Vận hiện tại/kế tiếp, Lưu Niên năm hiện tại, Tạp diệu chọn lọc
// Lớp 2: Tự động tính Lưu Niên & Lưu Nguyệt 12 tháng cho mọi năm user hỏi (sinh -> 2100)
// ============================================================================

import type { NatalChart, PalaceData, PersonProfile } from '../types';
import { getDailyHoroscope, getHoroscopeForDate } from '../tuvi_engine';

const MUTAGEN_ORDER = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];

/** Danh sách tạp diệu có giá trị luận giải cao (lọc gọn để không loãng token) */
const IMPORTANT_ADJECTIVE_STARS = new Set([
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
]);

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
    .filter((name) => IMPORTANT_ADJECTIVE_STARS.has(name));
  return picked.slice(0, 6).join(', ');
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

    const yearlyMutagens: string[] = [];
    const yearlyKeyStars: string[] = [];
    for (const ov of horo.yearly.palaceOverlays) {
      const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
      for (const mu of ov.mutagens) {
        yearlyMutagens.push(`${mu} (cung ${pName})`);
      }
      for (const st of ov.stars) {
        if (
          /(Lộc Tồn|Thiên Mã|Kình Dương|Đà La|Thái Tuế|Tang Môn|Bạch Hổ|Hóa)/.test(st.name) &&
          yearlyKeyStars.length < 8
        ) {
          yearlyKeyStars.push(`${st.name} (cung ${pName})`);
        }
      }
    }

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
        ? `  - Lưu Niên: Tiểu hạn/Lưu Mệnh tại cung ${yearlyPalace.name} (${yearlyPalace.ganZhi})`
        : '',
      yearlyMutagens.length > 0 ? `  - Lưu Tứ Hóa năm ${targetYear}: ${yearlyMutagens.join('; ')}` : '',
      yearlyKeyStars.length > 0 ? `  - Sao Lưu Niên nổi bật: ${yearlyKeyStars.join(', ')}` : ''
    );

    if (includeMonthly) {
      lines.push(`  - Chi tiết Lưu Nguyệt 12 tháng Dương lịch năm ${targetYear}:`);
      for (let month = 1; month <= 12; month++) {
        const mHoro = getDailyHoroscope(profile, `${targetYear}-${month}-15`);
        const mPalace = chart.palaces[mHoro.monthly.soulPalaceIndex];
        const mMutagens: string[] = [];
        for (const ov of mHoro.monthly.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) {
            mMutagens.push(`${mu}@${pName}`);
          }
        }
        lines.push(
          `    + Tháng ${month}/${targetYear}: Cung ${mPalace?.name || '?'} (${mPalace?.ganZhi || ''})${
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

  // Tam hợp & Đối cung của cung Mệnh
  const menhIdx = chart.palaces.findIndex((p) => p.name.toLowerCase().includes('mệnh'));
  const tamHopText =
    menhIdx >= 0
      ? `Tam hợp Mệnh: [${chart.palaces[menhIdx]?.name}, ${
          chart.palaces[(menhIdx + 4) % 12]?.name
        }, ${chart.palaces[(menhIdx + 8) % 12]?.name}] | Xung chiếu: [${
          chart.palaces[(menhIdx + 6) % 12]?.name
        }]`
      : '';

  // Xác định Đại Vận kế tiếp
  const nextDecadalAge = nominalAge + 10;
  const nextDecadalPalace = chart.palaces.find((p) => {
    if (!p.decadalAge) return false;
    const m = /(\d+)\s*,\s*(\d+)/.exec(String(p.decadalAge));
    if (!m) return false;
    return nextDecadalAge >= parseInt(m[1], 10) && nextDecadalAge <= parseInt(m[2], 10);
  });

  const currentYearSummary = summarizeYearHoroscope(profile, chart, currentYear, false);

  return [
    `=== ĐẠI VẬN & LƯU NIÊN HIỆN TẠI (${currentYear}) ===`,
    tamHopText ? `• ${tamHopText}` : '',
    currentYearSummary,
    nextDecadalPalace
      ? `• Đại Vận kế tiếp: Cung ${nextDecadalPalace.name} (${nextDecadalPalace.ganZhi}, tuổi ${nextDecadalPalace.decadalAge})`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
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

  // Chống đẩy mất năm mục tiêu: tách năm hiện tại ra khỏi giới hạn 2 năm động và ưu tiên giữ năm tương lai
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
        const mPalace = chart.palaces[mHoro.monthly.soulPalaceIndex];
        const mMutagens: string[] = [];
        for (const ov of mHoro.monthly.palaceOverlays) {
          const pName = chart.palaces[ov.palaceIndex]?.name || '';
          for (const mu of ov.mutagens) mMutagens.push(`${mu}@${pName}`);
        }
        monthLines.push(
          `  - Tháng ${m}/${y}: Cung ${mPalace?.name || '?'} (${mPalace?.ganZhi || ''})${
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
