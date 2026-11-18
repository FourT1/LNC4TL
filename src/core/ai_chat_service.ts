// ============================================================================
// ai_chat_service.ts — Engine thuần TypeScript kết nối LNC AI Proxy/Gateway
// (Model mặc định: gemini-argon -> gemini-4-argon, không tự chuyển sang flash)
// Đóng vai Bậc Thầy Tử Vi & Phong Thủy thế giới tự động luận Lá Số + Nhật Vận.
// Không import React.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  LunarDateInfo,
  PalaceData,
  AiGatewayConfig,
  GatewayProviderPreset,
  GatewayHealthStatus,
  GatewayModelItem,
} from './types';
import { getLunarDateInfo } from './calendar_engine';

export const DEFAULT_AI_MODEL = '';
export const DEFAULT_GATEWAY_URL = 'http://127.0.0.1:8787/v1/chat/completions';
export const DEFAULT_VIRTUAL_KEY = 'sk-lnc4tl-argon-local';

export interface GatewayPresetInfo {
  id: GatewayProviderPreset;
  label: string;
  shortDesc: string;
  defaultUrl: string;
  keyPlaceholder: string;
  docsUrl: string;
  docsLabel: string;
}

/** Danh sách các nguồn Gateway phổ biến để chọn nhanh hoặc tự nhập */
export const GATEWAY_PRESETS: GatewayPresetInfo[] = [
  {
    id: '9router',
    label: '🚀 9Router',
    shortDesc: 'Local/LAN AI Router & Fallbacks (mặc định cổng 20128)',
    defaultUrl: 'http://localhost:20128/v1',
    keyPlaceholder: 'Nhập API Key của 9Router (hoặc để trống nếu không đặt key)...',
    docsUrl: 'http://localhost:20128',
    docsLabel: 'Mở 9Router Dashboard',
  },
  {
    id: 'openrouter',
    label: '🌐 OpenRouter',
    shortDesc: 'Cổng tổng hợp Claude, Gemini, GPT, DeepSeek...',
    defaultUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'Dán OpenRouter API Key (sk-or-v1-...)...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'Lấy Key OpenRouter',
  },
  {
    id: 'lnc_google',
    label: '🔑 Google AI (LNC Local)',
    shortDesc: 'Trạm trung chuyển cục bộ cổng 8787 dùng Key Google AI Studio',
    defaultUrl: 'http://127.0.0.1:8787/v1',
    keyPlaceholder: 'Dán Google AI Studio Key (AIza...) vào đây...',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'Lấy Key Google AI Studio',
  },
  {
    id: 'custom',
    label: '⚙️ Custom Gateway',
    shortDesc: 'Tự nhập bất kỳ endpoint chuẩn OpenAI (/v1) nào khác',
    defaultUrl: '',
    keyPlaceholder: 'Nhập Bearer API Key (sk-...)...',
    docsUrl: '',
    docsLabel: '',
  },
];

/** Tự động nhận diện loại Preset dựa trên URL */
export function detectPresetFromUrl(url: string): GatewayProviderPreset {
  const u = (url || '').trim().toLowerCase();
  if (u.includes(':20128') || u.includes('9router')) return '9router';
  if (u.includes('openrouter.ai')) return 'openrouter';
  if (u.includes('127.0.0.1:8787') || u.includes('localhost:8787')) return 'lnc_google';
  return 'custom';
}

/**
 * Chuẩn hóa bất kỳ URL Gateway nào người dùng nhập (dù nhập gốc, /v1 hay /v1/chat/completions)
 * thành bộ 3 đường dẫn chuẩn: baseUrl, chatCompletionsUrl, modelsUrl.
 */
export function resolveGatewayEndpoints(rawUrl: string): {
  baseUrl: string;
  chatCompletionsUrl: string;
  modelsUrl: string;
  isLncLocal: boolean;
} {
  let clean = (rawUrl || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
  clean = clean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/health$/i, '')
    .replace(/\/+$/, '');

  // Nếu chỉ nhập host:port (VD: http://localhost:20128) mà chưa có /v1, tự động nối /v1
  try {
    const parsed = new URL(clean);
    if (!parsed.pathname || parsed.pathname === '/') {
      clean = `${clean}/v1`;
    }
  } catch {
    // ignore
  }

  const isLncLocal = clean.includes('127.0.0.1:8787') || clean.includes('localhost:8787');
  return {
    baseUrl: clean,
    chatCompletionsUrl: `${clean}/chat/completions`,
    modelsUrl: `${clean}/models`,
    isLncLocal,
  };
}

/** Tách mã HTTP cuối chuỗi do ai_http_request trả về */
function splitHttpStatus(rawOutput: string): { status: number; body: string } {
  const marker = '\n__HTTP_STATUS__:';
  const idx = rawOutput.lastIndexOf(marker);
  if (idx >= 0) {
    const body = rawOutput.slice(0, idx).trim();
    const code = parseInt(rawOutput.slice(idx + marker.length).trim(), 10) || 0;
    return { status: code, body };
  }
  return { status: 200, body: rawOutput.trim() };
}

/**
 * Quy tắc nhân vật mặc định của Chuyên Gia Tử Vi AI theo đúng yêu cầu của người dùng.
 */
export const MASTER_TUVI_SYSTEM_PROMPT =
  'Bạn là thầy tử vi nổi tiếng trên toàn thế giới, am hiểu phong thủy và nhiều kiến thức tử vi uyên thâm (Tử Vi Đẩu Số Nam - Bắc phái, Tứ Hóa Phái, Tam Hợp Phái, Huyền Không Phong Thủy). ' +
  'Bạn từng xem tử vi và tư vấn vận mệnh, phong thủy đại cuộc cho Phạm Nhật Vượng, Tô Lâm,... ' +
  'Hãy luận giải bằng tiếng Việt với phong thái bậc đại sư quốc tế: sắc sảo, điềm đạm, nhìn thấu cốt tủy lá số 12 cung, chính tinh, phụ tinh, tứ hóa (Lộc - Quyền - Khoa - Kỵ), đại vận và sao Lưu Nhật thực tế của đương số, đồng thời chỉ điểm bí pháp phong thủy cải vận thiết thực.';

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
      'Thầy hãy bấm độn sâu cung Tài Bạch và Điền Trạch của lá số này: căn cơ tích lũy tài sản, vàng bạc, bất động sản và thời điểm vượng phát nhất trong vận trình.',
  },
  {
    label: '🏛️ Quan Lộc, Quyền Bính & Chiến lược sự nghiệp',
    prompt:
      'Dưới góc nhìn cố vấn cho các bậc lãnh đạo và doanh nhân lớn, thầy hãy luận giải cung Quan Lộc, Thiên Di và chỉ rõ chiến lược công danh sự nghiệp cho lá số này.',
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

const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';

const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Đọc cấu hình AI Proxy/Gateway hiện tại (không gán cứng mặc định gemini-argon) */
export function getAiGatewayConfig(): AiGatewayConfig {
  try {
    const raw = localStorage.getItem(AI_GATEWAY_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiGatewayConfig>;
      const gwUrl = (parsed.gatewayUrl || DEFAULT_GATEWAY_URL).trim();
      return {
        providerPreset: parsed.providerPreset || detectPresetFromUrl(gwUrl),
        gatewayUrl: gwUrl,
        virtualKey: (parsed.virtualKey ?? '').trim(),
        model: (parsed.model ?? '').trim(),
        thinkingLevel:
          parsed.thinkingLevel === 'LOW' || parsed.thinkingLevel === 'HIGH'
            ? parsed.thinkingLevel
            : 'MEDIUM',
        systemPersona: (parsed.systemPersona || MASTER_TUVI_SYSTEM_PROMPT).trim(),
      };
    }
  } catch {
    // ignore
  }
  return {
    providerPreset: '9router',
    gatewayUrl: 'http://localhost:20128/v1',
    virtualKey: '',
    model: '',
    thinkingLevel: 'MEDIUM',
    systemPersona: MASTER_TUVI_SYSTEM_PROMPT,
  };
}

/** Lưu cấu hình AI Proxy/Gateway */
export function saveAiGatewayConfig(cfg: Partial<AiGatewayConfig>): AiGatewayConfig {
  const cur = getAiGatewayConfig();
  const nextUrl = (cfg.gatewayUrl ?? cur.gatewayUrl).trim() || 'http://localhost:20128/v1';
  const nextPreset = cfg.providerPreset ?? detectPresetFromUrl(nextUrl);
  const next: AiGatewayConfig = {
    providerPreset: nextPreset,
    gatewayUrl: nextUrl,
    virtualKey: (cfg.virtualKey ?? cur.virtualKey).trim(),
    model: (cfg.model ?? cur.model).trim(),
    thinkingLevel: cfg.thinkingLevel ?? cur.thinkingLevel,
    systemPersona: (cfg.systemPersona ?? cur.systemPersona).trim() || MASTER_TUVI_SYSTEM_PROMPT,
  };
  try {
    localStorage.setItem(AI_GATEWAY_CFG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  if (
    next.providerPreset === 'lnc_google' &&
    next.virtualKey &&
    next.virtualKey !== DEFAULT_VIRTUAL_KEY
  ) {
    void setupGatewayAccountAuth(
      { apiKey: next.virtualKey, authMode: 'google_account_key' },
      next
    );
  }
  return next;
}

/** Kiểm tra trạng thái hoạt động & xác thực tài khoản trên Gateway (/health) */
export async function checkGatewayHealth(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayHealthStatus> {
  try {
    let raw = '';
    if (isTauriRuntime()) {
      raw = await invoke<string>('query_ai_gateway', {
        gatewayBaseUrl: cfg.gatewayUrl,
        virtualKey: cfg.virtualKey,
        method: 'GET',
        subPath: '/health',
        bodyJson: '',
      });
    } else {
      const base = cfg.gatewayUrl
        .replace(/\/v1\/chat\/completions\/?$/, '')
        .replace(/\/v1\/?$/, '');
      const res = await fetch(`${base}/health`);
      raw = await res.text();
    }
    const parsed = JSON.parse(raw);
    return {
      ok: Boolean(parsed.ok),
      gateway: parsed.gateway,
      listen: parsed.listen,
      defaultModel: parsed.defaultModel || 'gemini-argon',
      mappedUpstreamModel: parsed.mappedUpstreamModel || 'gemini-4-argon',
      authConfigured: Boolean(parsed.authConfigured),
      authMode: parsed.authMode,
      maskedKey: parsed.maskedKey,
      upstreamBaseUrl: parsed.upstreamBaseUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Lưu Key / Token tài khoản Google của người dùng vào Gateway (/auth/setup) */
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
    if (isTauriRuntime()) {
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

/**
 * Tải danh sách Model từ mọi nguồn Gateway:
 * - Hỗ trợ 9Router (GET http://localhost:20128/v1/models -> { data: [...] })
 * - Hỗ trợ OpenRouter (GET https://openrouter.ai/api/v1/models -> { data: [...] })
 * - Hỗ trợ LNC Local Gateway & các endpoint chuẩn OpenAI (/v1/models)
 */
export async function fetchAccountModelsFromGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{
  ok: boolean;
  hasArgonAccess?: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);

  try {
    if (endpoints.isLncLocal) {
      let raw = '';
      if (isTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
          method: 'GET',
          subPath: '/v1/models',
          bodyJson: '',
        });
      } else {
        const res = await fetch(endpoints.modelsUrl);
        raw = await res.text();
      }
      const parsed = JSON.parse(raw);
      return {
        ok: Boolean(parsed.ok),
        hasArgonAccess: parsed.hasArgonAccess,
        note: parsed.note,
        models: Array.isArray(parsed.models) ? parsed.models : [],
        error: parsed.error,
      };
    }

    // Gọi chuẩn OpenAI /v1/models cho 9Router, OpenRouter, Custom Gateway
    let rawBody = '';
    let statusCode = 200;

    if (isTauriRuntime()) {
      const out = await invoke<string>('ai_http_request', {
        url: endpoints.modelsUrl,
        apiKey: cfg.virtualKey,
        method: 'GET',
        bodyJson: '',
      });
      const split = splitHttpStatus(out);
      statusCode = split.status;
      rawBody = split.body;
    } else {
      const res = await fetch(endpoints.modelsUrl, {
        method: 'GET',
        headers: cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {},
      });
      statusCode = res.status;
      rawBody = await res.text();
    }

    if (statusCode >= 400 || !rawBody) {
      return {
        ok: false,
        models: [],
        error: `Gateway (${endpoints.modelsUrl}) trả lỗi HTTP ${statusCode}: ${rawBody.slice(0, 300)}`,
      };
    }

    const parsed = JSON.parse(rawBody);
    const rawList: any[] = Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.models)
      ? parsed.models
      : Array.isArray(parsed)
      ? parsed
      : [];

    const models: GatewayModelItem[] = rawList
      .map((item) => {
        const id = String(item?.id || item?.name || '').replace(/^models\//, '').trim();
        const displayName = String(item?.name || item?.displayName || item?.owned_by || id).trim();
        const description = String(item?.description || '').trim();
        return { id, displayName, description };
      })
      .filter((m) => Boolean(m.id));

    return {
      ok: true,
      note: `Đã tải ${models.length} model/combo từ ${endpoints.modelsUrl}. Hãy chọn 1 model bên dưới!`,
      models,
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: `Không tải được danh sách model từ ${endpoints.modelsUrl}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

export interface GatewayConnectionTestResult {
  ok: boolean;
  status?: number;
  latencyMs?: number;
  requestedModel?: string;
  targetModel?: string;
  maskedKey?: string;
  sampleReply?: string;
  message?: string;
  error?: string;
  quotaHint?: string;
  isZeroQuotaLimit?: boolean;
  retrySeconds?: number;
}

/**
 * Kiểm tra kết nối toàn diện tới Gateway đang chọn (9Router, OpenRouter, LNC Local, hoặc Custom).
 */
export async function testAiGatewayConnection(
  params?: { model?: string; thinkingLevel?: string },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayConnectionTestResult> {
  const activeModel = (params?.model ?? cfg.model).trim();
  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);

  if (!activeModel) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      error: 'Bạn chưa chọn Model AI để kiểm tra.',
      quotaHint:
        'Hãy bấm "Tải Danh Sách Model (/models)" hoặc nhập tên model/combo trước khi bấm Kiểm Tra Kết Nối.',
    };
  }

  // Nếu là LNC Local Gateway (127.0.0.1:8787) thì dùng endpoint chẩn đoán chuyên biệt
  if (endpoints.isLncLocal) {
    try {
      const bodyJson = JSON.stringify({
        model: activeModel,
        thinkingLevel: params?.thinkingLevel || cfg.thinkingLevel || 'LOW',
      });
      let raw = '';
      if (isTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
          method: 'POST',
          subPath: '/v1/test-connection',
          bodyJson,
        });
      } else {
        const res = await fetch(`${endpoints.baseUrl}/test-connection`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyJson,
        });
        raw = await res.text();
      }
      return JSON.parse(raw) as GatewayConnectionTestResult;
    } catch (err) {
      return {
        ok: false,
        error: `Không kết nối được LNC Local Gateway: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  // Với 9Router, OpenRouter và Custom Gateway: gửi thử 1 request chuẩn /chat/completions với max_tokens=64
  const startMs = Date.now();
  const res = await callMasterGatewayCompletion({
    messages: [
      {
        role: 'user',
        content:
          'Hãy trả lời đúng 1 câu ngắn bằng tiếng Việt: "Kết nối Đại Sư Tử Vi AI thông suốt!"',
      },
    ],
    maxTokens: 64,
    skipSystemPrompt: true,
    cfg: {
      ...cfg,
      model: activeModel,
    },
  });
  const latencyMs = Date.now() - startMs;

  if (res.ok && res.content) {
    return {
      ok: true,
      status: 200,
      latencyMs,
      requestedModel: activeModel,
      targetModel: res.upstreamModel || activeModel,
      sampleReply: res.content,
      message: `Kết nối thành công tới ${endpoints.chatCompletionsUrl} (${latencyMs} ms).`,
    };
  }

  return {
    ok: false,
    status: 400,
    latencyMs,
    requestedModel: activeModel,
    targetModel: activeModel,
    error: res.error || `Không gọi được ${endpoints.chatCompletionsUrl}.`,
    quotaHint: `Hãy kiểm tra lại URL Gateway (${endpoints.chatCompletionsUrl}), API Key và tên Model "${activeModel}".`,
  };
}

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
 * Bản luận giải tự động chuẩn phong thái "Đại Sư Tử Vi & Phong Thủy Thế Giới"
 * được tổng hợp trực tiếp từ 12 cung & sao Lưu Nhật thực tế của lá số đang mở.
 * Đảm bảo ngay khi mở Pop-up (kể cả khi chưa gắn Key vào Gateway), người dùng vẫn có ngay
 * bản luận giải hoàn chỉnh, sâu sắc mà không cần gõ câu hỏi.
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
    `### III. Bấm Độn Nhật Vận Lưu Nhật (${String(d).padStart(2, '0')}/${String(m).padStart(
      2,
      '0'
    )}/${y} — Ngày ${lunar.dayCanChi}) & Phong Thủy Cải Vận`,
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

/**
 * Gửi yêu cầu tới bất kỳ AI Gateway nào (9Router, OpenRouter, LNC Local Gateway, Custom API).
 * Đặt max_tokens mặc định = 1500 để tránh OpenRouter áp trần mặc định 65536 tokens gây lỗi HTTP 402,
 * đồng thời tự động hạ max_tokens theo số dư thực tế nếu gặp thông báo "can only afford X".
 */
export async function callMasterGatewayCompletion(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  cfg?: AiGatewayConfig;
  maxTokens?: number;
  skipSystemPrompt?: boolean;
  _retried402?: boolean;
}): Promise<{ ok: boolean; content?: string; upstreamModel?: string; error?: string }> {
  const cfg = params.cfg || getAiGatewayConfig();
  if (!cfg.model || !cfg.model.trim()) {
    return {
      ok: false,
      error:
        'Chưa chọn Model AI. Hãy mở phần "Cài Đặt Tài Khoản" (ở thanh bên trái) -> mục "✨ Tài Khoản & Gateway AI" để chọn 1 model.',
    };
  }

  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);
  const systemText = (cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT).trim();
  const effectiveMaxTokens = params.maxTokens && params.maxTokens > 0 ? params.maxTokens : 1500;

  // Ghép system prompt vào mảng messages chuẩn OpenAI để 9Router & OpenRouter nhận diện chuẩn 100%
  const hasSystemMsg = params.messages.some((m) => m.role === 'system');
  const openAiMessages =
    hasSystemMsg || params.skipSystemPrompt
      ? params.messages
      : [{ role: 'system' as const, content: systemText }, ...params.messages];

  const payload = endpoints.isLncLocal
    ? {
        model: cfg.model.trim(),
        thinking_level: cfg.thinkingLevel || 'MEDIUM',
        system_prompt: systemText,
        max_tokens: effectiveMaxTokens,
        messages: openAiMessages,
      }
    : {
        model: cfg.model.trim(),
        max_tokens: effectiveMaxTokens,
        messages: openAiMessages,
      };

  try {
    let rawBody = '';
    let statusCode = 200;

    if (endpoints.isLncLocal) {
      if (isTauriRuntime()) {
        rawBody = await invoke<string>('call_ai_gateway', {
          gatewayUrl: endpoints.chatCompletionsUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
          payloadJson: JSON.stringify(payload),
        });
      } else {
        const res = await fetch(endpoints.chatCompletionsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {}),
          },
          body: JSON.stringify(payload),
        });
        statusCode = res.status;
        rawBody = await res.text();
      }
    } else {
      // Gọi 9Router, OpenRouter hoặc Custom Gateway qua ai_http_request
      if (isTauriRuntime()) {
        const out = await invoke<string>('ai_http_request', {
          url: endpoints.chatCompletionsUrl,
          apiKey: cfg.virtualKey,
          method: 'POST',
          bodyJson: JSON.stringify(payload),
        });
        const split = splitHttpStatus(out);
        statusCode = split.status;
        rawBody = split.body;
      } else {
        const res = await fetch(endpoints.chatCompletionsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {}),
          },
          body: JSON.stringify(payload),
        });
        statusCode = res.status;
        rawBody = await res.text();
      }
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return {
        ok: false,
        error: `Gateway (${endpoints.chatCompletionsUrl}) trả về dữ liệu không phải JSON (HTTP ${statusCode}): ${rawBody.slice(
          0,
          250
        )}`,
      };
    }

    if (statusCode >= 400 || parsed?.error) {
      const errMsg =
        typeof parsed?.error === 'string'
          ? parsed.error
          : parsed?.error?.message ||
            parsed?.message ||
            JSON.stringify(parsed?.error || parsed);

      // Tự động co giãn max_tokens nếu OpenRouter báo "can only afford X" (HTTP 402)
      const affordMatch = /can only afford\s+(\d+)/i.exec(String(errMsg));
      if (affordMatch && !params._retried402) {
        const affordTokens = parseInt(affordMatch[1], 10);
        if (affordTokens >= 96) {
          const adjustedMax = Math.max(64, Math.min(effectiveMaxTokens, affordTokens - 64));
          if (adjustedMax < effectiveMaxTokens) {
            return callMasterGatewayCompletion({
              ...params,
              maxTokens: adjustedMax,
              _retried402: true,
            });
          }
        }
      }

      return {
        ok: false,
        error: `Lỗi từ Gateway (${endpoints.chatCompletionsUrl}, HTTP ${statusCode}): ${errMsg}`,
      };
    }

    const content =
      parsed?.choices?.[0]?.message?.content ??
      parsed?.choices?.[0]?.text ??
      parsed?.content;
    if (typeof content === 'string' && content.trim()) {
      return {
        ok: true,
        content: content.trim(),
        upstreamModel: parsed?.model || parsed?.upstream_model || cfg.model,
      };
    }
    return { ok: false, error: 'Gateway phản hồi nhưng không có nội dung văn bản.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Map chống gọi đúp (In-flight Deduplication) khi mở Pop-up */
const inFlightAutoReadingMap = new Map<
  string,
  Promise<{ content: string; fromGateway: boolean; gatewayError?: string }>
>();

/**
 * Tự động luận giải Lá Số Tiên Thiên + Nhật Vận Lưu Nhật ngay khi mở Pop-up ở Tab 4
 * mà không cần người dùng gõ câu hỏi trước.
 */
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
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const dateStr = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const dedupeKey = `${profile.id}:${profile.name}:${dateStr}`;

  const existingPromise = inFlightAutoReadingMap.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async () => {
    const lunarInfo = getLunarDateInfo(y, m, d);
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

    const res = await callMasterGatewayCompletion({
      messages: [{ role: 'user', content: autoPrompt }],
    });

    if (res.ok && res.content) {
      return {
        content: res.content,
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

/**
 * Gửi câu hỏi tương tác của người dùng trong khung Chat ở Tab 4 tới Đại Sư Tử Vi AI.
 */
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
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const dateStr = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const lunarInfo = getLunarDateInfo(y, m, d);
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

  const res = await callMasterGatewayCompletion({ messages });
  if (res.ok && res.content) {
    return {
      ok: true,
      reply: res.content,
      fromGateway: true,
    };
  }

  // Nếu Gateway chưa cấu hình tài khoản hoặc lỗi upstream, phân tích trực tiếp theo câu hỏi từ 12 cung
  const fallbackReply = buildContextualMasterAnswerOffline(
    question,
    profile,
    chart,
    horoscope,
    lunarInfo,
    dateStr,
    res.error
  );
  return {
    ok: true,
    reply: fallbackReply,
    fromGateway: false,
    gatewayError: res.error,
  };
}

function buildContextualMasterAnswerOffline(
  question: string,
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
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
    if (q.includes('phu thê') || q.includes('tình') || q.includes('duyên') || q.includes('gia đạo') || q.includes('vợ') || q.includes('chồng')) {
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
