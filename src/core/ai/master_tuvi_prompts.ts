// ============================================================================
// ai/master_tuvi_prompts.ts — Đóng gói ngữ cảnh 12 cung & Luận giải Đại Sư AI
// ============================================================================

import type {
  DailyHoroscope,
  FamilyMember,
  GatewayErrorCategory,
  LunarDateInfo,
  NatalChart,
  PalaceData,
  PersonId,
  PersonProfile,
} from '../types';
import { getLunarDateInfo } from '../calendar_engine';
import { formatDMY } from '../date_utils';
import { getNatalChart } from '../tuvi_engine';
import { getFamilyMembers } from '../../data/profile_store';
import { getAiGatewayConfig } from './gateway_config';
import { callWithAutoFailover } from './gateway_transport';
import { getBirthAstroMeta } from './tuvi_birth_meta';
import {
  buildDynamicBirthTimeContext,
  buildDynamicPalaceAnalysisContext,
  buildDynamicTimeContext,
  buildEnrichedNatalSupplement,
  findMentionedStarsOnChart,
  formatImportantAdjectiveStars,
} from './tuvi_context_engine';
import { getOverviewKnowledgeSnippet, selectKnowledgeSnippets } from './tuvi_knowledge_base';

const FAMILY_CTX_STORAGE_KEY = 'lnc4tl:master_family_ctx_v2';
const LEGACY_FAMILY_CTX_STORAGE_KEY = 'lnc4tl:master_family_ctx_v1';
const MASTER_MODERATION_STORAGE_KEY = 'lnc4tl:master_moderation_v2';
const LEGACY_MODERATION_STORAGE_KEY = 'lnc4tl:master_moderation_v1';
const ABUSE_TAG_REGEX = /^\s*\[\[ABUSE_WARNING\]\]\s*/i;
// Thang thời gian tạm dừng tăng dần (1 giờ, 3 giờ, 12 giờ, 1 ngày, 3 ngày) khi lăng mạ tới lần thứ 3
const LOCKOUT_HOURS_LADDER = [1, 3, 12, 24, 72];
const familyCtxMemoryCache = new Map<string, string>();

export interface MasterModerationState {
  strikes: number;
  lockoutTier: number;
  lockedUntil: number;
}

function readModerationMap(): Record<string, MasterModerationState> {
  try {
    localStorage.removeItem(LEGACY_MODERATION_STORAGE_KEY);
    const raw = localStorage.getItem(MASTER_MODERATION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, MasterModerationState>) : {};
  } catch {
    return {};
  }
}

/** Lấy trạng thái kỷ luật hiện tại của người dùng trong khung chat Đại Sư */
export function getMasterModerationState(scopeKey: string): MasterModerationState {
  const map = readModerationMap();
  const cur = map[scopeKey];
  if (!cur) return { strikes: 0, lockoutTier: 0, lockedUntil: 0 };
  return {
    strikes: Number(cur.strikes) || 0,
    lockoutTier: Number(cur.lockoutTier) || 0,
    lockedUntil: Number(cur.lockedUntil) || 0,
  };
}

/** Ghi nhận 1 lần lăng mạ; đến lần thứ 3 sẽ tạm dừng phiên theo thang thời gian tăng dần */
export function recordMasterAbuseStrike(scopeKey: string): {
  state: MasterModerationState;
  justLocked: boolean;
  lockHours: number;
} {
  const map = readModerationMap();
  const cur = getMasterModerationState(scopeKey);
  const nextStrikes = cur.strikes + 1;

  if (nextStrikes >= 3) {
    const tierIdx = Math.min(cur.lockoutTier, LOCKOUT_HOURS_LADDER.length - 1);
    const lockHours = LOCKOUT_HOURS_LADDER[tierIdx];
    const nextState: MasterModerationState = {
      strikes: 0,
      lockoutTier: cur.lockoutTier + 1,
      lockedUntil: Date.now() + lockHours * 3600_000,
    };
    map[scopeKey] = nextState;
    try {
      localStorage.setItem(MASTER_MODERATION_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
    return { state: nextState, justLocked: true, lockHours };
  }

  const nextState: MasterModerationState = {
    strikes: nextStrikes,
    lockoutTier: cur.lockoutTier,
    lockedUntil: cur.lockedUntil,
  };
  map[scopeKey] = nextState;
  try {
    localStorage.setItem(MASTER_MODERATION_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return { state: nextState, justLocked: false, lockHours: 0 };
}

function formatKeyPalaceSummary(chart: NatalChart, keywords: string[], fallbackLabel: string): string {
  const palace = chart.palaces.find((p) =>
    keywords.some((kw) => p.name.toLowerCase().includes(kw))
  );
  if (!palace) return `${fallbackLabel}: Chưa rõ`;
  const majors =
    palace.majorStars.length > 0
      ? palace.majorStars
          .map(
            (s) =>
              `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`
          )
          .join(', ')
      : 'Vô Chính Diệu';
  const minorMutagens = palace.minorStars
    .filter((s) => Boolean(s.mutagen))
    .map((s) => `${s.name}[Hóa ${s.mutagen}]`)
    .join(', ');
  return `${palace.name} (${palace.ganZhi}): [${majors}]${
    minorMutagens ? ` | Phụ tinh Tứ Hóa: [${minorMutagens}]` : ''
  }`;
}

/**
 * Nạp & cache tóm tắt lá số các thành viên khác trong gia đình (chỉ tính 1 lần cho mỗi cấu hình gia đình).
 */
export function buildFamilyMembersContext(currentProfile: PersonProfile): string {
  let members: FamilyMember[] = [];
  try {
    members = getFamilyMembers();
  } catch {
    return '';
  }

  const others = members.filter(
    (m) => m.id !== currentProfile.id || m.name.trim() !== currentProfile.name.trim()
  );
  if (others.length === 0) return '';

  const fingerprint = `${currentProfile.id}::${others
    .map((m) => `${m.id}|${m.name}|${m.role}|${m.gender}|${m.solarBirthDate}|${m.birthTimeIndex}`)
    .join(';')}`;

  const memHit = familyCtxMemoryCache.get(fingerprint);
  if (memHit !== undefined) return memHit;

  try {
    localStorage.removeItem(LEGACY_FAMILY_CTX_STORAGE_KEY);
    const rawCached = localStorage.getItem(FAMILY_CTX_STORAGE_KEY);
    if (rawCached) {
      const parsed = JSON.parse(rawCached) as { fingerprint?: string; text?: string };
      if (parsed?.fingerprint === fingerprint && typeof parsed.text === 'string') {
        familyCtxMemoryCache.set(fingerprint, parsed.text);
        return parsed.text;
      }
    }
  } catch {
    // bỏ qua lỗi đọc cache
  }

  const blocks: string[] = [];
  for (const m of others) {
    try {
      const memberProfile: PersonProfile = {
        id: (m.slotKey === 'L' ? 'L' : 'T') as PersonId,
        name: m.name,
        gender: m.gender,
        solarBirthDate: m.solarBirthDate,
        birthTimeIndex: m.birthTimeIndex,
        avatar: m.avatar,
      };
      const memberChart = getNatalChart(memberProfile);
      const mMeta = getBirthAstroMeta(memberProfile, memberChart.fiveElement);
      blocks.push(
        [
          `• ${m.name} (${m.role || 'Thành viên'}, ${mMeta.yinYangGender}) — Sinh DL: ${memberChart.solarDate} (ÂL: ${memberChart.lunarDate}, ${mMeta.birthHourLabel})`,
          `  - Năm sinh: ${mMeta.yearCanChi || '?'} — Bản mệnh (Nạp âm): ${
            mMeta.naYinName ? `${mMeta.naYinName} (Hành ${mMeta.naYinElement})` : 'Chưa rõ'
          } | Cục: ${memberChart.fiveElement} (${mMeta.menhCucRelation}) | Mệnh chủ: ${memberChart.soul} | Thân chủ: ${memberChart.body}`,
          `  - ${formatKeyPalaceSummary(memberChart, ['mệnh'], 'Mệnh')}`,
          `  - ${formatKeyPalaceSummary(memberChart, ['quan'], 'Quan Lộc')}`,
          `  - ${formatKeyPalaceSummary(memberChart, ['tài'], 'Tài Bạch')}`,
          `  - ${formatKeyPalaceSummary(memberChart, ['phu thê', 'phối'], 'Phu Thê')}`,
          `  - ${formatKeyPalaceSummary(memberChart, ['phúc'], 'Phúc Đức')}`,
        ].join('\n')
      );
    } catch {
      blocks.push(
        `• ${m.name} (${m.role || 'Thành viên'}, ${m.gender === '男' ? 'Nam' : 'Nữ'}) — Sinh DL: ${m.solarBirthDate}`
      );
    }
  }

  const result =
    blocks.length > 0
      ? `=== HỒ SƠ & TÓM TẮT LÁ SỐ THÀNH VIÊN TRONG GIA ĐÌNH ===\n${blocks.join('\n')}`
      : '';

  familyCtxMemoryCache.set(fingerprint, result);
  try {
    localStorage.setItem(
      FAMILY_CTX_STORAGE_KEY,
      JSON.stringify({ fingerprint, text: result })
    );
  } catch {
    // bỏ qua lỗi ghi cache
  }
  return result;
}

function formatPalaceLine(p: PalaceData): string {
  const majors = p.majorStars
    .map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .join(', ');
  const minors = p.minorStars
    .map((s) => `${s.name}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .join(', ');
  const adj = formatImportantAdjectiveStars(p);
  const rings = [
    p.changsheng12 ? `Tràng Sinh: ${p.changsheng12}` : '',
    p.boshi12 ? `Bác Sĩ: ${p.boshi12}` : '',
    p.suiqian12 ? `Thái Tuế: ${p.suiqian12}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return `- Cung ${p.name}${p.isBodyPalace ? ' [CUNG THÂN]' : ''} (Can Chi cung: ${p.ganZhi}${
    p.decadalAge ? `, Đại vận: ${p.decadalAge}` : ''
  }): Chính tinh [${majors || 'Vô Chính Diệu'}] | Phụ tinh [${minors || 'Không'}]${
    adj ? ` | Tạp diệu [${adj}]` : ''
  }${rings ? ` | Vòng [${rings}]` : ''}`;
}

/**
 * Đóng gói toàn bộ dữ liệu 12 cung trên Tinh Bàn + Sao Lưu Nhật thành văn bản ngữ cảnh cho Đại Sư AI.
 */
export function buildFullAstroContext(
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  lunarInfo: LunarDateInfo,
  dateStr: string,
  selectedDate: Date = new Date()
): string {
  const palacesText = chart.palaces.map(formatPalaceLine).join('\n');

  const overlayLines: string[] = [];
  if (horoscope?.daily?.palaceOverlays) {
    for (const ov of horoscope.daily.palaceOverlays) {
      if (ov.stars.length > 0 || ov.mutagens.length > 0) {
        const st = ov.stars.map((s) => s.name).join(', ');
        const mu = ov.mutagens.join(', ');
        const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
        overlayLines.push(
          `  • Cung ${pName}: Sao lưu [${st || 'Không'}]${mu ? ` | Tứ hóa lưu [${mu}]` : ''}`
        );
      }
    }
  }

  const enrichedNatal = buildEnrichedNatalSupplement(profile, chart, selectedDate);
  const familyCtx = buildFamilyMembersContext(profile);
  const bodyPalace = chart.palaces.find((p) => p.isBodyPalace);
  const birthMeta = getBirthAstroMeta(profile, chart.fiveElement);

  // Tổng hợp 1 dòng Tứ Hóa Sinh Niên theo thứ tự Lộc - Quyền - Khoa - Kỵ
  const mutagenOrder = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];
  const natalMutagens: Array<{ kind: string; text: string }> = [];
  for (const p of chart.palaces) {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (s.mutagen) {
        natalMutagens.push({
          kind: s.mutagen,
          text: `Hóa ${s.mutagen}: ${s.name} tại ${p.name}`,
        });
      }
    }
  }
  natalMutagens.sort(
    (a, b) => mutagenOrder.indexOf(a.kind) - mutagenOrder.indexOf(b.kind)
  );
  const natalMutagensText = natalMutagens.map((m) => m.text).join(' | ');

  return [
    `=== HỒ SƠ ĐƯƠNG SỐ & LÁ SỐ TỬ VI ĐẨU SỐ ===`,
    `• Đương số: ${profile.name} (${birthMeta.yinYangGender})`,
    `• Ngày sinh Dương lịch: ${chart.solarDate} (${birthMeta.birthHourLabel})`,
    `• Ngày sinh Âm lịch: ${chart.lunarDate}${
      birthMeta.yearCanChi ? ` (Năm ${birthMeta.yearCanChi})` : ''
    }`,
    birthMeta.naYinName
      ? `• Bản mệnh (Nạp âm năm sinh ${birthMeta.yearCanChi}): ${birthMeta.naYinName} (Hành ${birthMeta.naYinElement})`
      : '',
    `• Ngũ hành Cục: ${chart.fiveElement} | Quan hệ Mệnh–Cục: ${birthMeta.menhCucRelation}${
      birthMeta.yearCanChi
        ? ` (Lưu ý: Bản mệnh tính theo Nạp âm năm sinh ${birthMeta.yearCanChi}, KHÔNG tính theo Can Chi của cung Mệnh)`
        : ''
    }`,
    `• Mệnh chủ: ${chart.soul} | Thân chủ: ${chart.body}${
      bodyPalace
        ? ` | Cung Thân (Hậu vận): ${bodyPalace.name} (Can Chi cung: ${bodyPalace.ganZhi})`
        : ''
    }`,
    natalMutagensText ? `• Tứ Hóa Sinh Niên: ${natalMutagensText}` : '',
    ``,
    `=== CHI TIẾT 12 CUNG TRÊN TINH BÀN ===`,
    palacesText,
    ...(enrichedNatal ? [``, enrichedNatal] : []),
    ``,
    `=== THÔNG TIN NHẬT VẬN / LƯU NHẬT NGÀY ĐANG XEM (${dateStr}) ===`,
    `• Âm lịch ngày xem: ${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName}, Năm ${lunarInfo.yearCanChi}, Tháng ${lunarInfo.monthCanChi}, Ngày ${lunarInfo.dayCanChi}`,
    `• Trực: ${lunarInfo.zhi} | Sao Nhị Thập Bát Tú: ${lunarInfo.xiu} (${lunarInfo.xiuLuck}) | ${
      lunarInfo.isHuangDao ? 'Ngày Hoàng Đạo (Cát)' : 'Ngày Hắc Đạo'
    }`,
    `• Việc Nghi (Nên làm): ${lunarInfo.yiList.slice(0, 8).join(', ') || 'Bình thường'}`,
    `• Việc Kỵ (Cần tránh): ${lunarInfo.jiList.slice(0, 6).join(', ') || 'Không đáng ngại'}`,
    overlayLines.length > 0
      ? `• Sao Lưu Nhật hội chiếu các cung:\n${overlayLines.join('\n')}`
      : `• Sao Lưu Nhật vận chuyển điều hòa trên 12 cung.`,
    ...(familyCtx ? [``, familyCtx] : []),
  ].join('\n');
}

const inFlightAutoReadingMap = new Map<
  string,
  Promise<{
    ok: boolean;
    content?: string;
    fromGateway: boolean;
    gatewayError?: string;
    errorCategory?: GatewayErrorCategory;
    modelUsed?: string;
  }>
>();

/** Tự động luận giải Lá Số Tiên Thiên + Nhật Vận Lưu Nhật ngay khi mở Pop-up */
export async function autoGenerateMasterChartReading(params: {
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  ok: boolean;
  content?: string;
  fromGateway: boolean;
  gatewayError?: string;
  errorCategory?: GatewayErrorCategory;
  modelUsed?: string;
}> {
  const { profile, chart, horoscope, selectedDate } = params;
  const dateStr = formatDMY(selectedDate);
  const dedupeKey = `${profile.id}:${profile.name}:${dateStr}`;

  const existingPromise = inFlightAutoReadingMap.get(dedupeKey);
  if (existingPromise) return existingPromise;

  const runPromise = (async () => {
    const lunarInfo = getLunarDateInfo(
      selectedDate.getFullYear(),
      selectedDate.getMonth() + 1,
      selectedDate.getDate()
    );
    const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr, selectedDate);
    const overviewKnowledge = getOverviewKnowledgeSnippet();

    const autoPrompt = [
      astroCtx,
      ...(overviewKnowledge ? [``, overviewKnowledge] : []),
      ``,
      `=== YÊU CẦU BẤM ĐỘN TỰ ĐỘNG ===`,
      `Hãy chủ động luận giải tổng quan lá số của đương số ${profile.name} kết hợp Nhật Vận ngày ${dateStr} (${lunarInfo.dayCanChi}) theo đúng bố cục 3 phần tinh gọn, dễ đọc bằng ngôn ngữ đời thường:`,
      `### 🎯 1. Chốt nhanh tổng quan`,
      `Tóm tắt 2–3 câu cốt lõi về bản mệnh và khí vận ngày hôm nay.`,
      `### 🔍 2. Luận giải theo lá số`,
      `Phân tích điểm thuận và nút thắt trên các trục chính (Mệnh – Thân – Phúc Đức, Quan Lộc – Tài Bạch – Điền Trạch, Phu Thê) cùng sao Lưu Nhật ngày ${dateStr}.`,
      `### 🛠️ 3. Lời khuyên hành động & 🧭 Phong thủy cải vận`,
      `Đưa ra 2–3 bước hành động thực tế cho hôm nay và gợi ý phong thủy hợp ngũ hành bản mệnh. Kết thúc bằng 1 câu ngắn mời gia chủ hỏi sâu thêm vấn đề cá nhân đang quan tâm.`,
    ].join('\n');

    const res = await callWithAutoFailover({
      messages: [{ role: 'user', content: autoPrompt }],
    });
    const modelUsed = getAiGatewayConfig().model;

    if (res.ok && res.content) {
      return {
        ok: true,
        content: res.content,
        fromGateway: true,
        modelUsed,
      };
    }

    return {
      ok: false,
      fromGateway: false,
      gatewayError: res.error || 'Không thể kết nối AI Gateway.',
      errorCategory: res.errorCategory || 'system',
      modelUsed,
    };
  })();

  inFlightAutoReadingMap.set(dedupeKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightAutoReadingMap.delete(dedupeKey);
  }
}

/** Tạo tiêu đề ngắn gọn cho một cuộc hội thoại từ câu hỏi đầu tiên */
export function buildSessionTitle(firstText: string): string {
  const clean = firstText.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Cuộc hội thoại mới';
  return clean.length > 56 ? `${clean.slice(0, 53)}...` : clean;
}

/**
 * Tóm tắt ngầm nội dung cuộc hội thoại bằng thuật toán thuần TS (0 token AI)
 * để nạp vào system message khi người dùng chat nối tiếp vào cuộc hội thoại cũ.
 */
export function buildConversationSummary(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): string {
  if (!messages || messages.length === 0) return '';
  const recent = messages.slice(-6);
  const lines: string[] = [];

  for (const m of recent) {
    const raw = (m.content || '').replace(/\r\n/g, '\n').trim();
    if (!raw) continue;
    if (m.role === 'user') {
      const flat = raw.replace(/\s+/g, ' ');
      lines.push(`- Gia chủ hỏi: ${flat.length > 110 ? `${flat.slice(0, 107)}...` : flat}`);
    } else {
      // Ưu tiên trích phần "Chốt nhanh tổng quan" nếu có, ngược lại lấy 1-2 câu đầu
      const quickMatch = /Chốt nhanh tổng quan[^\n]*\n+([\s\S]*?)(?=\n###|\n---|$)/i.exec(raw);
      const snippetSource = quickMatch ? quickMatch[1] : raw;
      const cleanSnippet = snippetSource
        .replace(/^#{1,3}\s+/gm, '')
        .replace(/\*\*|\*|`/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      lines.push(
        `- Thầy đã luận: ${
          cleanSnippet.length > 180 ? `${cleanSnippet.slice(0, 177)}...` : cleanSnippet
        }`
      );
    }
  }

  const joined = lines.join('\n');
  return joined.length > 900 ? `${joined.slice(0, 897)}...` : joined;
}

/** Gửi câu hỏi tương tác của người dùng trong khung Chat ở Tab 4 tới Đại Sư Tử Vi AI. */
export async function sendChatToMasterAi(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  priorSummary?: string;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  ok: boolean;
  reply?: string;
  fromGateway: boolean;
  gatewayError?: string;
  errorCategory?: GatewayErrorCategory;
  modelUsed?: string;
  abuseDetected?: boolean;
}> {
  const { question, history, priorSummary, profile, chart, horoscope, selectedDate } = params;
  const dateStr = formatDMY(selectedDate);
  const lunarInfo = getLunarDateInfo(
    selectedDate.getFullYear(),
    selectedDate.getMonth() + 1,
    selectedDate.getDate()
  );
  // Thống nhất giới hạn tối đa 8 tin nhắn gần nhất (4 cặp hỏi–đáp) để tối ưu token
  const recentHistory = history.slice(-8);
  const recentUserTexts = recentHistory
    .filter((m) => m.role === 'user')
    .slice(-4)
    .reverse()
    .map((m) => m.content);
  if (priorSummary && priorSummary.trim()) {
    recentUserTexts.push(priorSummary.trim());
  }

  const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr, selectedDate);
  const mentionedStarsCtx = findMentionedStarsOnChart(chart, question);
  const palaceAnalysisCtx = buildDynamicPalaceAnalysisContext(chart, question, recentUserTexts);
  const dynamicTimeCtx = buildDynamicTimeContext(
    profile,
    chart,
    question,
    selectedDate,
    recentUserTexts
  );
  const birthTimeCtx = buildDynamicBirthTimeContext(profile, question, recentUserTexts);
  const knowledgeCtx = selectKnowledgeSnippets(question, recentUserTexts);
  const summaryBlock =
    priorSummary && priorSummary.trim()
      ? `\n\n=== TÓM TẮT NGỮ CẢNH CUỘC HỘI THOẠI TRƯỚC ĐÓ (CHỈ ĐỂ THAM KHẢO NGẦM) ===\n${priorSummary.trim()}`
      : '';

  const systemParts = [
    getAiGatewayConfig().systemPersona,
    astroCtx,
    mentionedStarsCtx,
    palaceAnalysisCtx,
    dynamicTimeCtx,
    birthTimeCtx,
    knowledgeCtx,
  ].filter((p) => Boolean(p && p.trim()));

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    {
      role: 'system',
      content: `${systemParts.join('\n\n')}${summaryBlock}`,
    },
    ...recentHistory,
    {
      role: 'user',
      content: question,
    },
  ];

  const res = await callWithAutoFailover({ messages });
  const modelUsed = getAiGatewayConfig().model;
  if (res.ok && res.content) {
    const abuseDetected = ABUSE_TAG_REGEX.test(res.content);
    const cleanReply =
      res.content.replace(ABUSE_TAG_REGEX, '').trim() ||
      'Thầy luôn tôn trọng bạn và sẵn sàng lắng nghe. Tuy nhiên xin bạn giữ thái độ lịch sự tối thiểu để chúng ta có thể tiếp tục trao đổi.';
    return {
      ok: true,
      reply: cleanReply,
      fromGateway: true,
      modelUsed,
      abuseDetected,
    };
  }

  return {
    ok: false,
    fromGateway: false,
    gatewayError: res.error || 'Không thể kết nối AI Gateway.',
    errorCategory: res.errorCategory || 'system',
    modelUsed,
  };
}
