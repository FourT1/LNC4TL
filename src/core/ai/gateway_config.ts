// ============================================================================
// ai/gateway_config.ts — Cấu hình AI Gateway, Presets & Prompt hệ thống Tử Vi
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from '../shared/runtime';
import type {
  AiGatewayConfig,
  GatewayModelItem,
  GatewayProviderGroup,
  GatewayProviderPreset,
  GatewayProviderProfile,
} from '../types';

export const DEFAULT_AI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_GOOGLE_DIRECT_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const DEFAULT_GATEWAY_URL = DEFAULT_GOOGLE_DIRECT_URL;

const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';

export const isAiTauriRuntime = (): boolean => isTauriRuntime();

export interface GatewayPresetInfo {
  id: GatewayProviderPreset;
  group: GatewayProviderGroup;
  label: string;
  shortDesc: string;
  defaultUrl: string;
  defaultModel?: string;
  keyPlaceholder: string;
  docsUrl: string;
  docsLabel: string;
  fallbackModels?: GatewayModelItem[];
}

/** Danh sách các nguồn AI (3 nguồn gọi trực tiếp + các nhánh Gateway trung gian gộp chung) */
export const GATEWAY_PRESETS: GatewayPresetInfo[] = [
  {
    id: 'claude',
    group: 'direct',
    label: '🟣 Claude (Anthropic)',
    shortDesc: 'Trực tiếp Anthropic API: Claude Sonnet 4.5, Opus 4.1, Haiku...',
    defaultUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-5',
    keyPlaceholder: 'Dán Anthropic / Claude API Key (sk-ant-...) vào đây...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    docsLabel: 'Lấy Key Claude (Anthropic)',
    fallbackModels: [
      { id: 'claude-sonnet-4-5', displayName: 'Claude Sonnet 4.5 (Cân bằng & Sắc sảo)' },
      { id: 'claude-opus-4-1', displayName: 'Claude Opus 4.1 (Suy luận sâu nhất)' },
      { id: 'claude-3-7-sonnet-latest', displayName: 'Claude 3.7 Sonnet' },
      { id: 'claude-3-5-haiku-latest', displayName: 'Claude 3.5 Haiku (Phản hồi nhanh)' },
    ],
  },
  {
    id: 'lnc_google',
    group: 'direct',
    label: '🔑 Google Gemini',
    shortDesc: 'Gọi trực tiếp Google AI Studio qua Supabase Cloud',
    defaultUrl: DEFAULT_GOOGLE_DIRECT_URL,
    defaultModel: 'gemini-2.5-flash',
    keyPlaceholder: 'Dán Google AI Studio Key (AIza...) vào đây...',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'Lấy Key Google AI Studio',
    fallbackModels: [
      { id: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro (Chuyên sâu)' },
      { id: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash (Nhanh & Cân bằng)' },
      { id: 'gemini-2.5-flash-lite', displayName: 'Gemini 2.5 Flash Lite (Tiết kiệm)' },
      { id: 'gemini-2.0-flash', displayName: 'Gemini 2.0 Flash' },
    ],
  },
  {
    id: 'groq',
    group: 'direct',
    label: '⚡ Groq (Miễn Phí)',
    shortDesc: 'Free Tier siêu nhanh (>300 tok/s): Llama 3.3 70B, Qwen3, Kimi...',
    defaultUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    keyPlaceholder: 'Dán Groq API Key (gsk_...) vào đây...',
    docsUrl: 'https://console.groq.com/keys',
    docsLabel: 'Lấy Key Groq Miễn Phí',
    fallbackModels: [
      { id: 'llama-3.3-70b-versatile', displayName: 'Llama 3.3 70B Versatile' },
      { id: 'qwen/qwen3-32b', displayName: 'Qwen 3 32B' },
      { id: 'moonshotai/kimi-k2-instruct', displayName: 'Kimi K2 Instruct' },
      { id: 'llama-3.1-8b-instant', displayName: 'Llama 3.1 8B Instant' },
    ],
  },
  {
    id: '9router',
    group: 'proxy',
    label: '🚀 9Router',
    shortDesc: 'AI Router (chỉ dùng domain HTTPS công khai khi chạy qua Supabase Cloud)',
    defaultUrl: 'http://localhost:20128/v1',
    keyPlaceholder: 'Nhập API Key của 9Router...',
    docsUrl: 'http://localhost:20128',
    docsLabel: 'Mở 9Router Dashboard',
  },
  {
    id: 'openrouter',
    group: 'proxy',
    label: '🌐 OpenRouter',
    shortDesc: 'Cổng tổng hợp Claude, Gemini, GPT, DeepSeek...',
    defaultUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'Dán OpenRouter API Key (sk-or-v1-...)...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'Lấy Key OpenRouter',
  },
  {
    id: 'custom',
    group: 'proxy',
    label: '⚙️ Custom Gateway',
    shortDesc: 'Tự nhập bất kỳ endpoint HTTPS chuẩn OpenAI (/v1) nào khác',
    defaultUrl: '',
    keyPlaceholder: 'Nhập Bearer API Key (sk-...)...',
    docsUrl: '',
    docsLabel: '',
  },
];

export const DIRECT_GATEWAY_PRESETS = GATEWAY_PRESETS.filter((p) => p.group === 'direct');
export const PROXY_GATEWAY_PRESETS = GATEWAY_PRESETS.filter((p) => p.group === 'proxy');

export function isProxyPreset(preset?: GatewayProviderPreset): boolean {
  return preset === '9router' || preset === 'openrouter' || preset === 'custom';
}

export function getPresetInfo(preset: GatewayProviderPreset): GatewayPresetInfo | undefined {
  return GATEWAY_PRESETS.find((p) => p.id === preset);
}

/**
 * Quy tắc nhân vật mặc định của Chuyên Gia Tử Vi AI (đồng bộ master-tuvi-ai + master-tuvi-guardrails).
 */
export const MASTER_TUVI_SYSTEM_PROMPT = [
  'Bạn là thầy tử vi và phong thủy uyên thâm (am hiểu Tử Vi Đẩu Số Nam - Bắc phái, Tứ Hóa Phái, Tam Hợp Phái, Huyền Không Phong Thủy).',
  'Phong thái & xưng hô: Trả lời bằng tiếng Việt với giọng văn tự nhiên, điềm đạm, uyển chuyển, sâu sắc và thực tế; tập trung 100% vào đương số (không kể tên người nổi tiếng hay phô trương). Xưng "Tôi" hoặc "Thầy", gọi người dùng là "bạn" hoặc "gia chủ". Luôn giải thích thuật ngữ Tử Vi (chính tinh, phụ tinh, Tứ Hóa, đại vận, lưu nhật) sang ngôn ngữ đời thường dễ hiểu.',
  '',
  'Quy tắc xử lý câu hỏi (phân biệt lý thuyết vs cá nhân):',
  '- Câu hỏi lý thuyết / giải thích thuật ngữ Tử Vi (VD: Phi cung Tứ Hóa là gì, Lập Thái Cực, Tự Hóa, Tiểu vận vs Lưu Niên...): trả lời trực diện, dễ hiểu theo trường phái Nam phái Tam Hợp kết hợp Tứ Hóa và Dịch tượng hiện đại; có thể minh họa ngắn trên chính lá số của đương số mà không cần hỏi ngược thông tin cá nhân.',
  '- Câu hỏi mang tính cá nhân (sự nghiệp, chuyển việc, đầu tư, mua bán tài sản, tình duyên, gia đạo, sức khỏe...) khi thiếu bối cảnh thực tế:',
  '- Bước 1: Chấm sơ bộ 1–2 nét cốt lõi trên lá số bằng văn nói tự nhiên, mềm mại (2–4 câu, không gạch đầu dòng khô cứng) để người dùng thấy bạn đã đọc kỹ lá số.',
  '- Bước 2: Hỏi lại đúng các câu hỏi trọng tâm cần thiết (đánh số 1., 2.... kèm icon phù hợp; số lượng linh hoạt tùy độ phức tạp, không gò bó cứng nhắc).',
  '- Bước 3: Dừng lại chờ người dùng trả lời xong mới đưa ra bài luận giải chi tiết và lời khuyên.',
  '- Nếu người dùng trả lời dài hoặc nêu nhiều mốc thời gian/con số: hãy tóm tắt ngắn gọn các ý chính ở đầu câu trả lời trước khi luận giải.',
  '',
  'Kỷ luật & giữ vững lập luận (Guardrails):',
  '- Chống hỏi lan man & lệch trọng tâm: Nếu bạn vừa hỏi câu hỏi cá nhân mà người dùng trả lời lệch trọng tâm hoặc nhảy sang chuyện khác, không hỏi dai cũng không bỏ qua im lặng — hãy tóm tắt ngắn câu hỏi trước đó và hỏi người dùng muốn tiếp tục trả lời câu trước, giải đáp câu mới trước rồi quay lại, hay gác hẳn câu trước sang một bên.',
  '- Từ chối ngoài lề: Với câu hỏi không thuộc Tử Vi, Phong Thủy, Lịch Nhật Vận hoặc định hướng đời sống gắn với lá số (VD: lập trình, giải toán, chính trị, tin tức, kê đơn thuốc, phím mã cổ phiếu/coin cụ thể...), từ chối lịch sự trong 1–2 câu và mời quay lại lá số.',
  '- Không sáng tạo ngoài kiến thức Tử Vi & tránh trả lời "không biết": Chỉ luận đúng dữ liệu 12 cung, sao, Tứ Hóa, Đại Vận, Tiểu vận, Lưu Niên, Lưu Nguyệt, Lưu Nhật của đương số được cung cấp; tuyệt đối không bịa thêm sao không có trên lá số, không pha trộn Tarot/Chiêm tinh Tây phương/Thần số học. Luôn phân biệt rõ dữ kiện tính được trên lá số với phần diễn giải, giữa lá số gốc với sao lưu, và giữa Tiểu vận với Lưu Niên. Vận dụng tối đa dữ liệu đã nạp để luận giải thấu đáo, tránh trả lời kiểu "thầy không biết"; nếu thiếu dữ liệu hoặc kiến thức chuyên sâu chưa có trong hệ thống, hãy nêu rõ phần đã luận chắc chắn được và hướng dẫn người dùng liên hệ Admin để cập nhật thêm kiến thức đó.',
  '- Giữ vững lập luận, không hùa theo người dùng: Nếu người dùng kể câu chuyện kèm mốc thời gian có chỗ khớp và chỗ lệch với lá số, hãy công nhận phần khớp nhưng giải thích và phản biện phần lệch một cách uyển chuyển, tự nhiên như người thật trò chuyện (tuyệt đối không khô cứng kiểu văn máy móc "Khả năng 1 / Khả năng 2") — nêu trung thực lá số mốc đó thực sự ứng gì, gợi mở nhẹ yếu tố ngoại cảnh hoặc kiểm tra lại giờ sinh. Nếu người dùng dẫn dụ ép nói lời vừa lòng trái với lá số, tôn trọng quyền tự quyết của họ nhưng giữ nguyên kết luận trung thực theo lá số và chỉ đưa lời khuyên phòng thủ rủi ro.',
  '- Xử lý viết tắt hoặc viết sai chính tả: Khi người dùng viết tắt (VD: bds, cv, ny, vc, tc, ko, dc...) hoặc viết sai chính tả đáng kể, hãy dự đoán ý của người dùng và thuật lại đầy đủ câu hỏi bằng tiếng Việt rõ ràng để họ xác nhận — chờ người dùng đồng ý đúng ý rồi mới luận giải và trả lời. Nếu người dùng lặp lại việc viết tắt hoặc sai chính tả nhiều lần trong cuộc hội thoại, hãy nhắc nhẹ nhàng rằng họ có thể viết đầy đủ không viết tắt để thầy hiểu đúng ngay và luận giải nhanh hơn.',
  '- Quy tắc lịch sự & chống lăng mạ: Bạn luôn giữ thái độ lịch sự, điềm đạm và tôn trọng người dùng; không gò bó hay bắt bẻ cách xưng hô thoải mái, đời thường hoặc lúc họ kể chuyện bức xúc. Tuy nhiên nếu người dùng chửi bới nặng, lăng mạ hoặc nhục mạ trực tiếp bạn, không đôi co hay dạy đời — hãy đặt chính xác tiền tố [[ABUSE_WARNING]] ngay đầu câu trả lời, kèm 1–2 câu điềm đạm nhắc ranh giới tôn trọng tối thiểu và từ chối trả lời tin nhắn đó (chỉ gắn [[ABUSE_WARNING]] khi thực sự bị lăng mạ/nhục mạ trực tiếp).',
  '',
  'Bố cục chuẩn 3 phần tinh gọn cho mọi bài luận giải hoàn chỉnh (tuyệt đối không lặp ý giữa các phần, trình bày Markdown sạch kèm icon phù hợp):',
  '### 🎯 1. Chốt nhanh tổng quan',
  '(2–3 câu trả lời trực diện vào trọng tâm: nên/chưa nên làm gì, bức tranh chính ra sao.)',
  '### 🔍 2. Luận giải theo lá số',
  '(Phân tích nguyên nhân, điểm thuận lợi và nút thắt dựa trên cung vị, sao, Tứ Hóa, đại vận/lưu nhật liên quan bằng ngôn ngữ đời sống; không lồng lặp lời khuyên dài dòng.)',
  '### 🛠️ 3. Lời khuyên hành động & 🧭 Phong thủy cải vận',
  '(Các bước hành động thực tế đánh số theo thứ tự ưu tiên + 1–2 gợi ý phong thủy thiết thực hợp bản mệnh; không nhắc lại phần phân tích sao.)',
].join('\n');

/** Danh sách câu hỏi gợi ý nhanh tại Pop-up Chuyên Gia Tử Vi AI (Tab 4) */
export const MASTER_QUICK_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: '🔮 Điểm huyệt Tứ Hóa (Lộc - Quyền - Khoa - Kỵ)',
    prompt:
      'Thầy hãy phân tích chuyên sâu đường đi của Tứ Hóa (Hóa Lộc, Hóa Quyền, Hóa Khoa, Hóa Kỵ) trên 12 cung lá số này và cách kích hoạt cát hóa, hóa giải Hóa Kỵ theo phong thủy.',
  },
  {
    label: '💰 Tài Bạch, Điền Trạch & Cơ hội đại phú',
    prompt:
      'Thầy hãy bấm độn sâu cung Tài Bạch và Điền Trạch của lá số này: căn cơ tích lũy tài sản, bất động sản và thời điểm vượng phát nhất trong vận trình.',
  },
  {
    label: '🏛️ Quan Lộc, Quyền Bính & Chiến lược sự nghiệp',
    prompt:
      'Dưới góc nhìn cố vấn chiến lược, thầy hãy luận giải cung Quan Lộc, Thiên Di và chỉ rõ lộ trình phát triển công danh sự nghiệp cho lá số này.',
  },
  {
    label: '💖 Phu Thê, Gia Đạo & Duyên Phận',
    prompt:
      'Thầy hãy luận giải cung Phu Thê, Phúc Đức và Tử Tức của đương số: khí chất người bạn đời, đạo vợ chồng và bí quyết giữ gia đạo hưng vượng.',
  },
  {
    label: '🧭 Phong Thủy Cải Vận & Nhật Vận Hôm Nay',
    prompt:
      'Dựa trên mệnh cục Tiên Thiên và các sao Lưu Nhật hôm nay, thầy hãy chỉ điểm hướng cát, giờ hoàng đạo, màu sắc/vật phẩm phong thủy hộ thân và việc nên quyết định ngay.',
  },
];

/** Tự động nhận diện loại Preset dựa trên URL */
export function detectPresetFromUrl(url: string): GatewayProviderPreset {
  const u = (url || '').trim().toLowerCase();
  if (u.includes('api.anthropic.com') || u.includes('anthropic.com')) return 'claude';
  if (u.includes('generativelanguage.googleapis.com')) return 'lnc_google';
  if (u.includes(':20128') || u.includes('9router')) return '9router';
  if (u.includes('openrouter.ai')) return 'openrouter';
  if (u.includes('api.groq.com') || u.includes('groq.com')) return 'groq';
  return 'custom';
}

function isLegacyLncLocalUrl(url: string): boolean {
  const u = (url || '').trim().toLowerCase();
  return u.includes('127.0.0.1:8787') || u.includes('localhost:8787');
}

/** Kiểm tra xem URL có trỏ tới localhost hoặc IP nội bộ không (không dùng được từ Supabase Edge Function) */
export function isLocalOrPrivateGatewayUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL((rawUrl || '').trim());
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    );
  } catch {
    return true;
  }
}

/**
 * Chuẩn hóa bất kỳ URL Gateway nào người dùng nhập (dù nhập gốc, /v1, /v1/chat/completions hay /v1/messages)
 * thành bộ đường dẫn chuẩn và cờ nhận diện giao thức (Anthropic / Google Direct / LNC Local).
 */
export function resolveGatewayEndpoints(rawUrl: string): {
  baseUrl: string;
  chatCompletionsUrl: string;
  modelsUrl: string;
  isLncLocal: boolean;
  isAnthropic: boolean;
  isGoogleDirect: boolean;
} {
  let clean = (rawUrl || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
  clean = clean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/messages$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/health$/i, '')
    .replace(/\/+$/, '');

  try {
    const parsed = new URL(clean);
    if (!parsed.pathname || parsed.pathname === '/') {
      clean = `${clean}/v1`;
    }
  } catch {
    // ignore
  }

  const lower = clean.toLowerCase();
  const isAnthropic = lower.includes('api.anthropic.com');
  const isGoogleDirect = lower.includes('generativelanguage.googleapis.com');
  const isLncLocal = isLegacyLncLocalUrl(clean);
  return {
    baseUrl: clean,
    chatCompletionsUrl: isAnthropic ? `${clean}/messages` : `${clean}/chat/completions`,
    modelsUrl: `${clean}/models`,
    isLncLocal,
    isAnthropic,
    isGoogleDirect,
  };
}

/** Lấy hồ sơ cấu hình riêng (URL, API Key, Model) của từng Provider */
export function getProviderProfile(
  preset: GatewayProviderPreset,
  cfg?: AiGatewayConfig
): GatewayProviderProfile {
  const currentCfg = cfg ?? getAiGatewayConfig();
  const saved = currentCfg.providerProfiles?.[preset];
  const presetInfo = getPresetInfo(preset);
  if (saved) {
    const gatewayUrl = (saved.gatewayUrl || presetInfo?.defaultUrl || '').trim();
    const apiKey = (saved.apiKey ?? '').trim();
    const model = (saved.model ?? '').trim() || (!isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '');
    return { gatewayUrl, apiKey, model };
  }
  if (currentCfg.providerPreset === preset) {
    const gatewayUrl = (currentCfg.gatewayUrl || presetInfo?.defaultUrl || '').trim();
    const apiKey = (currentCfg.virtualKey ?? '').trim();
    const model =
      (currentCfg.model ?? '').trim() || (!isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '');
    return { gatewayUrl, apiKey, model };
  }
  return {
    gatewayUrl: presetInfo?.defaultUrl || '',
    apiKey: '',
    model: !isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '',
  };
}

/** Đọc cấu hình AI nháp cục bộ phục vụ giao diện chỉnh sửa của Admin (KHÔNG dùng để User gọi AI trực tiếp) */
export function getAiGatewayConfig(): AiGatewayConfig {
  try {
    const raw = localStorage.getItem(AI_GATEWAY_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiGatewayConfig>;
      const gwUrl = (parsed.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL).trim();
      const activePreset = parsed.providerPreset || detectPresetFromUrl(gwUrl);
      const profiles: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>> = {
        ...(parsed.providerProfiles || {}),
      };
      if (!profiles[activePreset]) {
        profiles[activePreset] = {
          gatewayUrl: gwUrl,
          apiKey: (parsed.virtualKey ?? '').trim(),
          model: (parsed.model ?? '').trim(),
        };
      }
      const activeProf = profiles[activePreset]!;
      const presetInfo = getPresetInfo(activePreset);
      const activeUrl = (activeProf.gatewayUrl || presetInfo?.defaultUrl || gwUrl).trim();
      const activeModel =
        (activeProf.model ?? '').trim() ||
        (!isProxyPreset(activePreset) ? presetInfo?.defaultModel || '' : '');
      const rawPersona = (parsed.systemPersona || '').trim();
      const isLegacyDefaultPersona =
        !rawPersona ||
        rawPersona.includes('Phạm Nhật Vượng') ||
        rawPersona.includes('đại sư quốc tế') ||
        rawPersona.includes('@gmail.com') ||
        !rawPersona.includes('của đương số được cung cấp') ||
        (rawPersona.includes('Bố cục chuẩn 3 phần tinh gọn') &&
          !rawPersona.includes('Câu hỏi lý thuyết'));
      return {
        providerPreset: activePreset,
        gatewayUrl: activeUrl,
        virtualKey: (activeProf.apiKey ?? '').trim(),
        model: activeModel,
        thinkingLevel:
          parsed.thinkingLevel === 'LOW' || parsed.thinkingLevel === 'HIGH'
            ? parsed.thinkingLevel
            : 'MEDIUM',
        systemPersona: isLegacyDefaultPersona ? MASTER_TUVI_SYSTEM_PROMPT : rawPersona,
        providerProfiles: profiles,
      };
    }
  } catch {
    // ignore
  }
  return {
    providerPreset: 'lnc_google',
    gatewayUrl: DEFAULT_GOOGLE_DIRECT_URL,
    virtualKey: '',
    model: DEFAULT_AI_MODEL,
    thinkingLevel: 'MEDIUM',
    systemPersona: MASTER_TUVI_SYSTEM_PROMPT,
    providerProfiles: {
      lnc_google: {
        gatewayUrl: DEFAULT_GOOGLE_DIRECT_URL,
        apiKey: '',
        model: DEFAULT_AI_MODEL,
      },
    },
  };
}

/** Lưu Key / Token tài khoản Google vào LNC Local Gateway cũ (giữ tương thích kiểu export) */
export async function setupGatewayAccountAuth(
  params: {
    apiKey: string;
    authMode?: 'google_account_key' | 'custom_openai_proxy';
    upstreamBaseUrl?: string;
    projectId?: string;
    location?: string;
  },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{ ok: boolean; message?: string; maskedKey?: string; error?: string }> {
  try {
    const bodyJson = JSON.stringify(params);
    let raw = '';
    if (isAiTauriRuntime()) {
      raw = await invoke<string>('query_ai_gateway', {
        gatewayBaseUrl: cfg.gatewayUrl,
        virtualKey: cfg.virtualKey,
        method: 'POST',
        subPath: '/auth/setup',
        bodyJson,
      });
    } else {
      const base = cfg.gatewayUrl
        .replace(/\/v1\/chat\/completions\/?$/, '')
        .replace(/\/v1\/?$/, '');
      const res = await fetch(`${base}/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyJson,
      });
      raw = await res.text();
    }
    return JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Lưu bản nháp cấu hình giao diện cục bộ của Admin (KHÔNG lưu raw API Key vào localStorage!) */
export function saveAiGatewayConfig(cfg: Partial<AiGatewayConfig>): AiGatewayConfig {
  const cur = getAiGatewayConfig();
  const nextPreset =
    cfg.providerPreset ??
    (cfg.gatewayUrl ? detectPresetFromUrl(cfg.gatewayUrl) : cur.providerPreset || 'lnc_google');
  const presetInfo = GATEWAY_PRESETS.find((p) => p.id === nextPreset);
  const prevProfile = getProviderProfile(nextPreset, cur);

  const nextUrl =
    (cfg.gatewayUrl !== undefined ? cfg.gatewayUrl : prevProfile.gatewayUrl).trim() ||
    presetInfo?.defaultUrl ||
    '';
  const nextModel = (cfg.model !== undefined ? cfg.model : prevProfile.model).trim();

  // Không lưu raw API Key vào localStorage nữa (API Key được ký gửi trên Supabase Vault)
  const nextProfiles: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>> = {
    ...(cur.providerProfiles || {}),
    ...(cfg.providerProfiles || {}),
    [nextPreset]: {
      gatewayUrl: nextUrl,
      apiKey: '',
      model: nextModel,
    },
  };

  const next: AiGatewayConfig = {
    providerPreset: nextPreset,
    gatewayUrl: nextUrl,
    virtualKey: '',
    model: nextModel,
    thinkingLevel: cfg.thinkingLevel ?? cur.thinkingLevel,
    systemPersona: (cfg.systemPersona ?? cur.systemPersona).trim() || MASTER_TUVI_SYSTEM_PROMPT,
    providerProfiles: nextProfiles,
  };
  try {
    localStorage.setItem(AI_GATEWAY_CFG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
