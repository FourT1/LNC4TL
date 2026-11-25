// ============================================================================
// ai/master_tuvi_prompts.ts — Đóng gói ngữ cảnh 12 cung & Luận giải Đại Sư AI
// ============================================================================

import type {
  DailyHoroscope,
  LunarDateInfo,
  NatalChart,
  PalaceData,
  PersonProfile,
} from '../types';
import { getLunarDateInfo } from '../calendar_engine';
import { formatDMY } from '../date_utils';
import { getAiGatewayConfig } from './gateway_config';
import { callWithAutoFailover } from './gateway_transport';

function formatPalaceLine(p: PalaceData): string {
  const majors = p.majorStars
    .map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .join(', ');
  const minors = p.minorStars
    .map((s) => `${s.name}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .slice(0, 8)
    .join(', ');
  return `- Cung ${p.name} (${p.ganZhi}${p.decadalAge ? `, Đại vận: ${p.decadalAge}` : ''}): Chính tinh [${
    majors || 'Vô Chính Diệu'
  }] | Phụ tinh [${minors || 'Không'}]`;
}

/**
 * Đóng gói toàn bộ dữ liệu 12 cung trên Tinh Bàn + Sao Lưu Nhật thành văn bản ngữ cảnh cho Đại Sư AI.
 */
export function buildFullAstroContext(
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  lunarInfo: LunarDateInfo,
  dateStr: string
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

  return [
    `=== HỒ SƠ ĐƯƠNG SỐ & LÁ SỐ TỬ VI ĐẨU SỐ ===`,
    `• Đương số: ${profile.name} (${profile.gender === '男' ? 'Nam mệnh / Dương Nam - Âm Nam' : 'Nữ mệnh / Dương Nữ - Âm Nữ'})`,
    `• Ngày sinh Dương lịch: ${chart.solarDate} (Giờ sinh chỉ số: ${profile.birthTimeIndex})`,
    `• Ngày sinh Âm lịch: ${chart.lunarDate}`,
    `• Mệnh chủ: ${chart.soul} | Thân chủ: ${chart.body} | Ngũ hành cục: ${chart.fiveElement}`,
    ``,
    `=== CHI TIẾT 12 CUNG TRÊN TINH BÀN ===`,
    palacesText,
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
  ].join('\n');
}

/**
 * Bản luận giải tự động chuẩn phong thái Đại Sư Tử Vi (fallback offline trực tiếp từ 12 cung).
 */
export function buildMasterAutoReadingOffline(
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  selectedDate: Date
): string {
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const lunar = getLunarDateInfo(y, m, d);

  const findPalace = (kw: string) =>
    chart.palaces.find((p) => p.name.toLowerCase().includes(kw.toLowerCase()));

  const menh = findPalace('Mệnh') || chart.palaces[0];
  const quan = findPalace('Quan') || chart.palaces[4];
  const tai = findPalace('Tài') || chart.palaces[8];
  const dien = findPalace('Điền') || chart.palaces[3];
  const phuThe = findPalace('Phu Thê') || findPalace('Phối') || chart.palaces[10];
  const phuc = findPalace('Phúc') || chart.palaces[2];

  const starsOf = (p?: PalaceData) =>
    p && p.majorStars.length > 0
      ? p.majorStars
          .map((s) => `${s.name}${s.brightness ? ` (${s.brightness})` : ''}${s.mutagen ? ` [Hóa ${s.mutagen}]` : ''}`)
          .join(', ')
      : 'Vô Chính Diệu (đắc chính tinh xung chiếu)';

  const overlayStars: string[] = [];
  if (horoscope?.daily?.palaceOverlays) {
    for (const ov of horoscope.daily.palaceOverlays.slice(0, 5)) {
      const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
      for (const s of ov.stars) {
        if (s.name && overlayStars.length < 5) overlayStars.push(`${s.name} (cung ${pName})`);
      }
    }
  }

  const elementAdvice: Record<string, string> = {
    Hỏa: 'Bản mệnh Hỏa cục vượng khí tại hướng Nam và Đông (Mộc sinh Hỏa); hợp sắc đỏ trầm, tím, xanh lục; bàn làm việc nên đón ánh sáng tự nhiên để kích hoạt quý nhân.',
    Mộc: 'Bản mệnh Mộc cục đắc địa tại hướng Đông và Đông Nam, tương sinh với Thủy (hướng Bắc); rất hợp tích lũy tài sản bền vững, vàng bạc và cây phong thủy xanh tốt.',
    Kim: 'Bản mệnh Kim cục vượng tại hướng Tây và Tây Bắc (Thổ sinh Kim); hợp sắc trắng, vàng kim, nâu đất; quyết đoán đúng thời điểm sẽ thu hoạch đại lộc.',
    Thủy: 'Bản mệnh Thủy cục linh hoạt, trí tuệ sâu rộng, vượng tại hướng Bắc và Tây; hợp màu xanh dương, đen, ánh kim; lấy nhu thắng cương sẽ thành đại nghiệp.',
    Thổ: 'Bản mệnh Thổ cục điềm đạm, chữ tín làm đầu, vượng tại Trung cung, Tây Nam và Đông Bắc; hậu vận điền sản và tài khố cực kỳ vững chãi.',
  };

  const elKey =
    ['Hỏa', 'Mộc', 'Kim', 'Thủy', 'Thổ'].find((k) => chart.fiveElement.includes(k)) || 'Hỏa';

  return [
    `🧙‍♂️ **LỜI LUẬN TỔNG QUAN TỪ ĐẠI SƯ TỬ VI & PHONG THỦY THẾ GIỚI**`,
    `*(Bấm độn tự động cho đương số **${profile.name}** • Sinh: ${chart.solarDate} • ${chart.fiveElement})*`,
    ``,
    `### I. Điểm Huyệt Chân Mệnh & Khí Chất Đương Số`,
    `• Trong suốt hành trình cố vấn mệnh lý và phong thủy cho các bậc nguyên thủ, chính khách và những doanh nhân hàng đầu như Tô Lâm, Phạm Nhật Vượng..., tôi luôn nhìn vào **trục Mệnh – Thân – Phúc Đức** đầu tiên để định lượng tầm vóc của một con người.`,
    `• Lá số của **${profile.name}** lập mạng tại cung **${menh?.ganZhi || ''}**, tọa thủ chính tinh **${starsOf(
      menh
    )}**, Mệnh chủ **${chart.soul}**, Thân chủ **${chart.body}**, thuộc **${chart.fiveElement}**.`,
    `• Cung Phúc Đức (${phuc?.ganZhi || ''}) quy tụ **${starsOf(
      phuc
    )}** tạo thành nền tảng phúc ấm sâu dày. Đương số có nội lực trầm ổn, trực giác nhạy bén, càng đứng trước quyết định lớn càng thể hiện rõ bản lĩnh tự chủ.`,
    ``,
    `### II. Đại Cuộc Công Danh (Quan Lộc) – Tài Khố (Tài Bạch & Điền Trạch)`,
    `• **Cung Quan Lộc (${quan?.ganZhi || ''})**: Tọa thủ **${starsOf(
      quan
    )}**. Đây là thế đứng của người làm chủ chuyên môn và có uy tín cao trong tập thể; khi vào đúng đại vận sẽ nắm giữ vị trí trọng yếu hoặc tự điều hành cơ nghiệp riêng.`,
    `• **Cung Tài Bạch (${tai?.ganZhi || ''}) & Điền Trạch (${dien?.ganZhi || ''})**: Hội chiếu **${starsOf(
      tai
    )}** cùng điền sản **${starsOf(
      dien
    )}**. Dòng tiền của đương số phát triển theo thế "tích tiểu thành đại, hậu phát vượng tài" — rất hợp tích trữ tài sản thực (vàng 9999, bất động sản, quỹ tích sản dài hạn).`,
    `• **Cung Phu Thê (${phuThe?.ganZhi || ''})**: Tọa thủ **${starsOf(
      phuThe
    )}**. Người bạn đời có cá tính rõ nét, vừa là tri kỷ vừa là điểm tựa bổ khuyết ngũ hành cho đương số; gia đạo càng hòa thuận thì tài lộc càng hanh thông.`,
    ``,
    `### III. Bấm Độn Nhật Vận Lưu Nhật (${formatDMY(selectedDate)} — Ngày ${lunar.dayCanChi}) & Phong Thủy Cải Vận`,
    `• **Khí vận ngày ${lunar.dayCanChi}** (${lunar.lunarDayName} ${lunar.lunarMonthName}, Trực **${
      lunar.zhi
    }**, Sao **${lunar.xiu}** — ${
      lunar.isHuangDao ? 'Hoàng Đạo Cát Khánh' : 'Hắc Đạo Nên Tĩnh Tâm'
    }): ${
      overlayStars.length > 0
        ? `Các sao lưu động mạnh gồm: **${overlayStars.join(', ')}**.`
        : `Khí vận 12 cung lưu chuyển ổn định, thuận cho việc giữ nhịp độ đều đặn.`
    }`,
    `• **Chỉ điểm hành sự trong ngày**: ${
      lunar.yiList.length > 0
        ? `Thuận lợi cho: *${lunar.yiList.slice(0, 4).join(', ')}*.`
        : 'Ưu tiên giải quyết dứt điểm các việc trọng tâm.'
    } ${
      lunar.jiList.length > 0
        ? `Nên hạn chế: *${lunar.jiList.slice(0, 3).join(', ')}*.`
        : ''
    }`,
    `• **Bí pháp Phong Thủy hộ mệnh**: ${elementAdvice[elKey]}`,
    ``,
    `---`,
    `*💬 Gia chủ muốn hỏi sâu thêm về cung vị nào, hạn năm/tháng hay quyết định tài chính, sự nghiệp cụ thể, hãy chọn gợi ý bên dưới hoặc nhắn trực tiếp cho lão sư.*`,
  ].join('\n');
}

const inFlightAutoReadingMap = new Map<
  string,
  Promise<{ content: string; fromGateway: boolean; gatewayError?: string }>
>();

/** Tự động luận giải Lá Số Tiên Thiên + Nhật Vận Lưu Nhật ngay khi mở Pop-up */
export async function autoGenerateMasterChartReading(params: {
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  content: string;
  fromGateway: boolean;
  gatewayError?: string;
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
    const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr);

    const autoPrompt = [
      astroCtx,
      ``,
      `=== YÊU CẦU BẤM ĐỘN TỰ ĐỘNG ===`,
      `Hãy chủ động luận giải toàn diện lá số của đương số ${profile.name} ngay lập tức mà không cần chờ hỏi, gồm 3 phần rõ ràng:`,
      `1. Điểm Huyệt Chân Mệnh, Thân Chủ & Khí Chất (Phân tích sâu cung Mệnh, Thân, Phúc Đức).`,
      `2. Đại Cuộc Công Danh (Quan Lộc), Tài Khố (Tài Bạch - Điền Trạch) & Tình Duyên (Phu Thê).`,
      `3. Bấm Độn Nhật Vận Lưu Nhật ngày ${dateStr} (Ngày ${lunarInfo.dayCanChi}) & Bí Pháp Phong Thủy Cải Vận.`,
    ].join('\n');

    const res = await callWithAutoFailover({
      messages: [{ role: 'user', content: autoPrompt }],
    });

    if (res.ok && res.content) {
      const switchNote = res.switchedTo
        ? `> ⚙️ Model "${res.switchedFrom}" đang quá tải / hết hạn mức — đã tự động chuyển sang model "${res.switchedTo}".\n\n`
        : '';
      return {
        content: switchNote + res.content,
        fromGateway: true,
      };
    }

    return {
      content: buildMasterAutoReadingOffline(profile, chart, horoscope, selectedDate),
      fromGateway: false,
      gatewayError: res.error,
    };
  })();

  inFlightAutoReadingMap.set(dedupeKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightAutoReadingMap.delete(dedupeKey);
  }
}

function buildContextualMasterAnswerOffline(
  question: string,
  profile: PersonProfile,
  chart: NatalChart,
  lunarInfo: LunarDateInfo,
  dateStr: string,
  gatewayError?: string
): string {
  const q = question.toLowerCase();
  const matchedPalaces = chart.palaces.filter((p) => {
    const pName = p.name.toLowerCase();
    if (q.includes('tài') || q.includes('tiền') || q.includes('vàng') || q.includes('đầu tư')) {
      return pName.includes('tài') || pName.includes('điền') || pName.includes('phúc');
    }
    if (q.includes('quan') || q.includes('việc') || q.includes('sự nghiệp') || q.includes('công danh')) {
      return pName.includes('quan') || pName.includes('mệnh') || pName.includes('di');
    }
    if (
      q.includes('phu thê') ||
      q.includes('tình') ||
      q.includes('duyên') ||
      q.includes('gia đạo') ||
      q.includes('vợ') ||
      q.includes('chồng')
    ) {
      return pName.includes('phu') || pName.includes('phối') || pName.includes('phúc') || pName.includes('tử');
    }
    return pName.includes('mệnh') || pName.includes('tài') || pName.includes('quan');
  });

  const palaceDetails = (matchedPalaces.length > 0 ? matchedPalaces : chart.palaces.slice(0, 3))
    .map((p) => formatPalaceLine(p))
    .join('\n');

  const mutagens: string[] = [];
  for (const p of chart.palaces) {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (s.mutagen) {
        mutagens.push(`• Sao **${s.name}** hóa **${s.mutagen}** tại cung **${p.name}** (${p.ganZhi})`);
      }
    }
  }

  return [
    `🧙‍♂️ **Luận Giải Chuyên Sâu Từ Đại Sư Tử Vi Cho ${profile.name}:**`,
    ``,
    `Xét câu hỏi của gia chủ trên nền lá số **${chart.fiveElement}** (Mệnh chủ **${chart.soul}**, Thân chủ **${chart.body}**):`,
    ``,
    `**1. Các cung vị & Chính tinh trực tiếp chi phối vấn đề của bạn:**`,
    palaceDetails,
    ``,
    mutagens.length > 0
      ? `**2. Điểm huyệt Tứ Hóa (Cơ hội & Nút thắt cần lưu tâm):**\n${mutagens.slice(0, 6).join('\n')}`
      : '',
    ``,
    `**3. Chiếu theo Nhật Vận ngày ${dateStr} (Ngày ${lunarInfo.dayCanChi} — Trực ${lunarInfo.zhi}, Sao ${lunarInfo.xiu}):**`,
    `• Hôm nay là ${
      lunarInfo.isHuangDao
        ? 'ngày Hoàng Đạo cát khí hội tụ, rất thuận để triển khai bước đi có tính toán'
        : 'ngày Hắc Đạo, châm ngôn của bậc trí giả là "lấy tĩnh chế động", chuẩn bị kỹ hồ sơ và nguồn lực trước khi xuất chiêu'
    }.`,
    `• Việc thuận lợi: ${lunarInfo.yiList.slice(0, 5).join(', ') || 'Giữ nhịp ổn định'}.`,
    `• Lời khuyên phong thủy: Giữ tâm thế điềm tĩnh của ${chart.soul}, ưu tiên khung giờ Hoàng Đạo buổi sáng (Giờ Thìn 07h–09h hoặc Giờ Tỵ 09h–11h) để quyết việc lớn.`,
    gatewayError
      ? `\n*(Ghi chú kết nối Gateway ` +
        '`gemini-argon`' +
        `: ${gatewayError})*`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Gửi câu hỏi tương tác của người dùng trong khung Chat ở Tab 4 tới Đại Sư Tử Vi AI. */
export async function sendChatToMasterAi(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  ok: boolean;
  reply: string;
  fromGateway: boolean;
  gatewayError?: string;
}> {
  const { question, history, profile, chart, horoscope, selectedDate } = params;
  const dateStr = formatDMY(selectedDate);
  const lunarInfo = getLunarDateInfo(
    selectedDate.getFullYear(),
    selectedDate.getMonth() + 1,
    selectedDate.getDate()
  );
  const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr);

  const recentHistory = history.slice(-12);
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    {
      role: 'system',
      content: `${getAiGatewayConfig().systemPersona}\n\n${astroCtx}`,
    },
    ...recentHistory,
    {
      role: 'user',
      content: question,
    },
  ];

  const res = await callWithAutoFailover({ messages });
  if (res.ok && res.content) {
    const switchNote = res.switchedTo
      ? `> ⚙️ Model "${res.switchedFrom}" đang quá tải / hết hạn mức — đã tự động chuyển sang model "${res.switchedTo}".\n\n`
      : '';
    return {
      ok: true,
      reply: switchNote + res.content,
      fromGateway: true,
    };
  }

  return {
    ok: true,
    reply: buildContextualMasterAnswerOffline(
      question,
      profile,
      chart,
      lunarInfo,
      dateStr,
      res.error
    ),
    fromGateway: false,
    gatewayError: res.error,
  };
}
