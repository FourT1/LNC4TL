#!/usr/bin/env node
// ============================================================================
// scripts/ai-gateway/server.mjs — LNC4TL Local AI Proxy / Gateway (v2)
// Chuẩn OpenAI-compatible (/v1/chat/completions, /v1/models, /v1/test-connection, /health, /auth/setup)
// Ánh xạ trực tiếp "gemini-argon" -> "gemini-4-argon" (thinkingLevel: MEDIUM).
// Tích hợp: Hàng đợi chống gọi đúp (Burst Queue), Tự động Retry HTTP 429 tạm thời,
// và Bóc tách chi tiết JSON lỗi từ Google sang tiếng Việt rõ ràng (không bị cắt chữ).
// ============================================================================

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const AUTH_FILE_PATH = path.join(ROOT_DIR, '.gateway-auth.json');

const PORT = Number(process.env.LNC_GATEWAY_PORT || 8787);
const HOST = process.env.LNC_GATEWAY_HOST || '127.0.0.1';
const DEFAULT_VIRTUAL_KEY = process.env.LNC_GATEWAY_VIRTUAL_KEY || 'sk-lnc4tl-argon-local';

if (process.argv.includes('--check')) {
  console.log('[LNC-AI-Gateway] Syntax & configuration check OK.');
  process.exit(0);
}

/** Đọc cấu hình xác thực tài khoản upstream (.gateway-auth.json hoặc biến môi trường) */
function loadUpstreamAuth() {
  let saved = {};
  try {
    if (fs.existsSync(AUTH_FILE_PATH)) {
      saved = JSON.parse(fs.readFileSync(AUTH_FILE_PATH, 'utf8'));
    }
  } catch (err) {
    console.warn('[Gateway] Could not read .gateway-auth.json:', err.message);
  }

  const apiKey = (saved.apiKey || process.env.UPSTREAM_GEMINI_KEY || '').trim();
  const upstreamBaseUrl = (
    saved.upstreamBaseUrl ||
    process.env.UPSTREAM_BASE_URL ||
    'https://generativelanguage.googleapis.com'
  )
    .trim()
    .replace(/\/+$/, '');
  const authMode = saved.authMode || (apiKey ? 'google_account_key' : 'vertex_adc');
  const serviceAccountPath =
    saved.serviceAccountPath || process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
  const projectId = (saved.projectId || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  const location = (saved.location || process.env.GOOGLE_CLOUD_LOCATION || 'us-central1').trim();
  const virtualKey = (saved.virtualKey || DEFAULT_VIRTUAL_KEY).trim();

  return {
    authMode,
    apiKey,
    upstreamBaseUrl,
    serviceAccountPath,
    projectId,
    location,
    virtualKey,
    updatedAt: saved.updatedAt || null,
  };
}

/** Lưu cấu hình tài khoản upstream vào .gateway-auth.json */
function saveUpstreamAuth(update) {
  const current = loadUpstreamAuth();
  const merged = {
    ...current,
    ...update,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function maskSecret(str) {
  if (!str || str.length < 8) return str ? '****' : '';
  return `${str.slice(0, 4)}...${str.slice(-4)}`;
}

/**
 * Đổi Service Account JSON (GOOGLE_APPLICATION_CREDENTIALS) lấy OAuth2 Access Token cho Vertex AI
 */
let cachedVertexToken = { token: '', expiresAt: 0, projectId: '' };
async function getVertexAccessToken(saPath) {
  if (cachedVertexToken.token && Date.now() < cachedVertexToken.expiresAt - 60_000) {
    return { token: cachedVertexToken.token, projectId: cachedVertexToken.projectId };
  }
  if (!saPath || !fs.existsSync(saPath)) {
    throw new Error(
      'Chưa có Key tài khoản Google trong Gateway và không tìm thấy file Service Account (GOOGLE_APPLICATION_CREDENTIALS).'
    );
  }
  const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));
  if (!sa.client_email || !sa.private_key) {
    throw new Error('File Service Account không chứa client_email hoặc private_key hợp lệ.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(sa.private_key, 'base64url');
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không lấy được OAuth2 token từ Service Account: HTTP ${res.status} ${errText}`);
  }
  const data = await res.json();
  cachedVertexToken = {
    token: data.access_token,
    projectId: sa.project_id || '',
    expiresAt: Date.now() + Number(data.expires_in || 3500) * 1000,
  };
  return { token: cachedVertexToken.token, projectId: cachedVertexToken.projectId };
}

/**
 * Chuẩn hóa mã model do người dùng tự chọn (không gán cứng mặc định gemini-argon):
 * - Nếu người dùng tự nhập "gemini-argon" -> ánh xạ sang "gemini-4-argon"
 * - Giữ nguyên các mã model khác mà người dùng chọn từ danh sách tài khoản.
 */
function resolveUpstreamModelName(requestedModel) {
  const m = String(requestedModel || '').trim();
  if (!m) return '';
  if (m.toLowerCase() === 'gemini-argon') {
    return 'gemini-4-argon';
  }
  return m.replace(/^models\//i, '');
}

/**
 * Bóc tách JSON lỗi nhiều dòng của Google sang thông điệp tiếng Việt rõ ràng, đầy đủ,
 * phân biệt rõ lỗi HTTP 429 do Rate Limit (RPM) và lỗi 429 do hạn mức gói miễn phí (limit: 0).
 */
function parseGoogleErrorDetail(statusCode, rawText, requestedModel, targetModel) {
  let cleanMessage = (rawText || '').replace(/\s+/g, ' ').trim();
  let retrySeconds = 0;
  let isZeroQuotaLimit = false;
  let quotaMetric = '';

  try {
    const parsed = JSON.parse(rawText);
    const errObj = parsed?.error || parsed;
    if (errObj?.message) {
      cleanMessage = String(errObj.message).replace(/\s+/g, ' ').trim();
    }
    if (/limit:\s*0\b/i.test(cleanMessage) || /free_tier/i.test(cleanMessage)) {
      isZeroQuotaLimit = true;
    }

    const details = Array.isArray(errObj?.details) ? errObj.details : [];
    for (const d of details) {
      if (d?.retryDelay) {
        const m = /(\d+(?:\.\d+)?)s/.exec(String(d.retryDelay));
        if (m) retrySeconds = Math.ceil(Number(m[1]));
      }
      if (Array.isArray(d?.violations)) {
        for (const v of d.violations) {
          if (v?.quotaMetric) quotaMetric = String(v.quotaMetric);
          if (String(v?.quotaId || '').toLowerCase().includes('freetier')) {
            isZeroQuotaLimit = true;
          }
        }
      }
    }
  } catch {
    // Giữ cleanMessage đã rút gọn khoảng trắng
  }

  let friendlyMessage = '';
  let quotaHint = '';

  if (statusCode === 429) {
    if (isZeroQuotaLimit) {
      friendlyMessage =
        `Tài khoản Google đang gắn vào Gateway hiện có hạn mức Quota = 0 cho model "${targetModel}" (từ "${requestedModel}") trên gói miễn phí (Free Tier).`;
      quotaHint =
        `Hướng xử lý: (1) Bật Billing (Pay-as-you-go) trên Google AI Studio cho tài khoản này để mở khóa hạn mức "${targetModel}", HOẶC (2) Bấm nút "Kiểm Tra Các Model Trong Tài Khoản (ListModels)" để chọn một model đang có sẵn hạn mức miễn phí trong tài khoản của bạn. [Chi tiết Google: ${cleanMessage}]`;
    } else {
      friendlyMessage =
        `Chạm giới hạn tốc độ gọi mỗi phút (HTTP 429 Rate Limit) của model "${targetModel}"${
          retrySeconds > 0 ? ` — Google yêu cầu chờ ${retrySeconds} giây` : ''
        }.`;
      quotaHint =
        `Gateway đã tự động xếp hàng và thử lại nhưng hạn mức RPM/TPM trong phút này đã đầy. Hãy đợi ${
          retrySeconds || 15
        } giây rồi bấm thử lại, hoặc giảm cấp độ suy luận xuống LOW. [Chi tiết Google: ${cleanMessage}]`;
    }
  } else if (statusCode === 404) {
    friendlyMessage = `Tài khoản Google của bạn chưa được mở quyền hoặc không tìm thấy model "${targetModel}" (HTTP 404).`;
    quotaHint = `Hãy bấm "Kiểm Tra Các Model Trong Tài Khoản (ListModels)" để xem danh sách các model thực tế mà tài khoản của bạn được phép gọi. [Chi tiết Google: ${cleanMessage}]`;
  } else if (statusCode === 400 || statusCode === 401 || statusCode === 403) {
    friendlyMessage = `Lỗi xác thực hoặc tham số từ Google (HTTP ${statusCode}) khi gọi "${targetModel}": ${cleanMessage}`;
    quotaHint = `Hãy kiểm tra lại Key tài khoản Google trong mục "Tài Khoản & Gateway".`;
  } else if (statusCode === 503 || statusCode === 502 || statusCode === 504) {
    // Lỗi quá tải tạm thời phía Google: Key & kết nối vẫn đúng, chỉ model đang nghẽn
    friendlyMessage = `Model "${targetModel}" đang quá tải tạm thời phía Google (HTTP ${statusCode}). Key và kết nối Gateway của bạn vẫn hoạt động bình thường.`;
    quotaHint = `Gateway đã tự động thử lại nhưng model vẫn nghẽn. Hệ thống sẽ dò và chuyển sang model khác đang hoạt động (ưu tiên model mạnh nhất). [Chi tiết Google: ${cleanMessage}]`;
  } else {
    friendlyMessage = `Server Google trả lỗi HTTP ${statusCode} khi gọi model "${targetModel}": ${cleanMessage}`;
  }

  return {
    statusCode,
    friendlyMessage,
    quotaHint,
    cleanMessage,
    retrySeconds,
    isZeroQuotaLimit,
    quotaMetric,
  };
}

/** Chuyển mảng messages chuẩn OpenAI sang định dạng contents + systemInstruction của Gemini */
function convertMessagesToGeminiPayload(
  messages,
  systemPromptOverride,
  thinkingLevel = 'MEDIUM',
  targetModel = 'gemini-4-argon',
  maxOutputTokens = 0
) {
  const systemParts = [];
  if (systemPromptOverride && systemPromptOverride.trim()) {
    systemParts.push({ text: systemPromptOverride.trim() });
  }

  const contents = [];
  for (const msg of messages || []) {
    if (!msg || !msg.content) continue;
    const text = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
    if (msg.role === 'system') {
      systemParts.push({ text });
    } else {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }
  }

  if (contents.length === 0) {
    contents.push({
      role: 'user',
      parts: [{ text: 'Hãy luận giải lá số Tử Vi và Nhật Vận cho đương số.' }],
    });
  }

  const payload = { contents };
  if (systemParts.length > 0) {
    payload.systemInstruction = { parts: systemParts };
  }

  const generationConfig = {};
  const isArgonModel = targetModel.includes('argon');
  if (isArgonModel) {
    const validLevel = ['LOW', 'MEDIUM', 'HIGH'].includes(String(thinkingLevel).toUpperCase())
      ? String(thinkingLevel).toUpperCase()
      : 'MEDIUM';
    generationConfig.thinkingConfig = {
      thinkingLevel: validLevel,
    };
  }
  if (maxOutputTokens > 0) {
    generationConfig.maxOutputTokens = maxOutputTokens;
  }
  if (Object.keys(generationConfig).length > 0) {
    payload.generationConfig = generationConfig;
  }

  return payload;
}

/** Hàng đợi tuần tự hóa các lệnh gọi lên Google để chống Burst 429 */
let upstreamQueue = Promise.resolve();
function enqueueUpstreamCall(taskFn) {
  const next = upstreamQueue.then(taskFn, taskFn);
  upstreamQueue = next.catch(() => {});
  return next;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Thực thi gọi Upstream Google:
 * - Tự động chờ và Retry 1 lần nếu gặp HTTP 429 Rate Limit ngắn (allowRetry).
 * - Tự động Retry tối đa 2 lần (chờ 1.5s rồi 3s) nếu gặp lỗi quá tải 503/502/504 (retryOverload).
 */
async function executeUpstreamGenerate({
  authCfg,
  requestedModel,
  targetModel,
  geminiPayload,
  allowRetry = true,
  retryOverload = true,
}) {
  return enqueueUpstreamCall(async () => {
    let upstreamUrl = '';
    const headers = { 'Content-Type': 'application/json' };

    if (authCfg.apiKey) {
      upstreamUrl = `${authCfg.upstreamBaseUrl}/v1beta/models/${encodeURIComponent(
        targetModel
      )}:generateContent?key=${encodeURIComponent(authCfg.apiKey)}`;
    } else if (authCfg.serviceAccountPath && fs.existsSync(authCfg.serviceAccountPath)) {
      const { token, projectId } = await getVertexAccessToken(authCfg.serviceAccountPath);
      const pid = authCfg.projectId || projectId;
      if (!pid) {
        return {
          ok: false,
          status: 400,
          errorInfo: {
            friendlyMessage: 'Thiếu Google Cloud Project ID cho Service Account.',
            quotaHint: 'Hãy nhập Project ID hoặc dùng Key từ Google AI Studio.',
          },
        };
      }
      headers.Authorization = `Bearer ${token}`;
      upstreamUrl = `https://${authCfg.location}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(
        pid
      )}/locations/${encodeURIComponent(
        authCfg.location
      )}/publishers/google/models/${encodeURIComponent(targetModel)}:generateContent`;
    } else {
      return {
        ok: false,
        status: 401,
        errorInfo: {
          friendlyMessage:
            'Gateway chưa được cấp quyền từ tài khoản Google.',
          quotaHint:
            'Hãy mở mục "🔑 Tài Khoản & Gateway" -> bấm "Đăng Nhập Google & Lấy Key" rồi lưu vào Gateway.',
        },
      };
    }

    const doFetch = async () => {
      const upRes = await fetch(upstreamUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(geminiPayload),
      });
      const upText = await upRes.text();
      return { upRes, upText };
    };

    let { upRes, upText } = await doFetch();

    // Nếu gặp HTTP 429 tạm thời (không phải limit: 0), tự động chờ và thử lại 1 lần
    if (upRes.status === 429 && allowRetry) {
      const errDetail = parseGoogleErrorDetail(429, upText, requestedModel, targetModel);
      if (!errDetail.isZeroQuotaLimit) {
        const waitMs =
          errDetail.retrySeconds > 0 && errDetail.retrySeconds <= 12
            ? errDetail.retrySeconds * 1000
            : 3500;
        await sleep(waitMs);
        const retryResult = await doFetch();
        upRes = retryResult.upRes;
        upText = retryResult.upText;
      }
    }

    // Nếu gặp lỗi quá tải tạm thời (503/502/504), thử lại với độ trễ tăng dần: 1.5s -> 3s
    if (retryOverload) {
      const overloadDelays = [1500, 3000];
      for (const delayMs of overloadDelays) {
        if (![502, 503, 504].includes(upRes.status)) break;
        await sleep(delayMs);
        const retryResult = await doFetch();
        upRes = retryResult.upRes;
        upText = retryResult.upText;
      }
    }

    if (!upRes.ok) {
      const errInfo = parseGoogleErrorDetail(upRes.status, upText, requestedModel, targetModel);
      return {
        ok: false,
        status: upRes.status,
        errorInfo: errInfo,
      };
    }

    const geminiJson = JSON.parse(upText);
    const parts = geminiJson?.candidates?.[0]?.content?.parts || [];
    const replyText =
      parts
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('\n')
        .trim() ||
      parts
        .map((p) => p.text || '')
        .join('\n')
        .trim();

    return {
      ok: true,
      status: 200,
      replyText: replyText || 'Đại sư đã xem xét lá số.',
    };
  });
}

// Danh sách Origin cục bộ đáng tin (chặn trình duyệt bên ngoài gọi trộm localhost qua CORS/CSRF)
const ALLOWED_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
  'http://localhost:1420',
  'http://127.0.0.1:1420',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

function resolveAllowedOrigin(req) {
  const origin = String(req.headers.origin || '').trim();
  if (!origin) return '';
  return ALLOWED_ORIGINS.has(origin) ? origin : null;
}

function sendJson(res, status, data, allowedOrigin = '') {
  const body = JSON.stringify(data);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  res.writeHead(status, headers);
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  // Kiểm soát chặt Origin: từ chối mọi yêu cầu từ trang web lạ trên trình duyệt
  const allowedOrigin = resolveAllowedOrigin(req);
  if (allowedOrigin === null) {
    return sendJson(res, 403, { ok: false, error: 'Origin không được phép truy cập Local AI Gateway.' });
  }
  const replyJson = (status, data) => sendJson(res, status, data, allowedOrigin);

  if (req.method === 'OPTIONS') {
    return replyJson(200, { ok: true });
  }

  const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const rawPathname = urlObj.pathname.replace(/\/+$/, '') || '/';
  let pathname = rawPathname.replace(/^\/v1\/v1\b/, '/v1');
  if (pathname === '/v1/health') pathname = '/health';
  if (pathname === '/v1/auth/setup') pathname = '/auth/setup';
  if (pathname === '/models') pathname = '/v1/models';
  if (pathname === '/test-connection') pathname = '/v1/test-connection';
  if (pathname === '/chat/completions') pathname = '/v1/chat/completions';

  const authCfg = loadUpstreamAuth();
  const authHeader = String(req.headers.authorization || '');
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  // Chỉ dùng Bearer token tạm trong bộ nhớ cho phiên gọi hiện tại — KHÔNG tự ý ghi đè .gateway-auth.json từ header lạ
  if (
    bearerToken &&
    bearerToken !== DEFAULT_VIRTUAL_KEY &&
    bearerToken !== authCfg.virtualKey
  ) {
    authCfg.apiKey = bearerToken;
  }

  // 1. Endpoint kiểm tra trạng thái Gateway & Tài khoản
  if (req.method === 'GET' && pathname === '/health') {
    const hasSa = Boolean(authCfg.serviceAccountPath && fs.existsSync(authCfg.serviceAccountPath));
    const hasKey = Boolean(authCfg.apiKey);
    return replyJson(200, {
      ok: true,
      gateway: 'lnc-ai-gateway',
      listen: `http://${HOST}:${PORT}`,
      authConfigured: hasKey || hasSa,
      authMode: hasKey ? authCfg.authMode : hasSa ? 'vertex_service_account' : 'unconfigured',
      maskedKey: hasKey
        ? maskSecret(authCfg.apiKey)
        : hasSa
        ? path.basename(authCfg.serviceAccountPath)
        : '',
      upstreamBaseUrl: authCfg.upstreamBaseUrl,
      updatedAt: authCfg.updatedAt,
    });
  }

  // 2. Endpoint lưu Key / Token sau khi người dùng đăng nhập Tài khoản Google
  if (req.method === 'POST' && pathname === '/auth/setup') {
    try {
      const raw = await readRequestBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const updated = saveUpstreamAuth({
        authMode: body.authMode || 'google_account_key',
        apiKey: typeof body.apiKey === 'string' ? body.apiKey.trim() : authCfg.apiKey,
        upstreamBaseUrl:
          typeof body.upstreamBaseUrl === 'string' && body.upstreamBaseUrl.trim()
            ? body.upstreamBaseUrl.trim()
            : authCfg.upstreamBaseUrl,
        projectId: typeof body.projectId === 'string' ? body.projectId.trim() : authCfg.projectId,
        location: typeof body.location === 'string' ? body.location.trim() : authCfg.location,
      });
      return replyJson(200, {
        ok: true,
        message: 'Đã lưu thông tin xác thực tài khoản vào Gateway thành công.',
        maskedKey: maskSecret(updated.apiKey),
        authConfigured: Boolean(
          updated.apiKey ||
            (updated.serviceAccountPath && fs.existsSync(updated.serviceAccountPath))
        ),
      });
    } catch (err) {
      return replyJson(400, { ok: false, error: err.message });
    }
  }

  // 3. Endpoint liệt kê danh sách Model thực tế trong Tài khoản của người dùng (/v1/models)
  if (req.method === 'GET' && pathname === '/v1/models') {
    try {
      if (!authCfg.apiKey) {
        return replyJson(200, {
          ok: false,
          error:
            'Chưa kết nối Key tài khoản Google vào Gateway. Hãy bấm "Đăng Nhập Google & Lấy Key" trước.',
          models: [],
        });
      }

      const listUrl = `${authCfg.upstreamBaseUrl}/v1beta/models?key=${encodeURIComponent(
        authCfg.apiKey
      )}`;
      const upstreamRes = await fetch(listUrl, { method: 'GET' });
      const text = await upstreamRes.text();
      if (!upstreamRes.ok) {
        const errInfo = parseGoogleErrorDetail(
          upstreamRes.status,
          text,
          'ListModels',
          'v1beta/models'
        );
        return replyJson(upstreamRes.status, {
          ok: false,
          error: `${errInfo.friendlyMessage} ${errInfo.quotaHint}`.trim(),
          models: [],
        });
      }

      const parsed = JSON.parse(text);
      const rawModels = Array.isArray(parsed.models) ? parsed.models : [];
      const models = rawModels
        .filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent')
        )
        .map((m) => {
          const cleanId = String(m.name || '').replace(/^models\//, '');
          return {
            id: cleanId,
            displayName: m.displayName || cleanId,
            description: m.description || '',
          };
        });

      return replyJson(200, {
        ok: true,
        note: `Đã tải ${models.length} model khả dụng từ tài khoản của bạn. Hãy bấm chọn 1 model bên dưới rồi bấm "⚡ Kiểm Tra Kết Nối".`,
        models,
      });
    } catch (err) {
      return replyJson(500, { ok: false, error: err.message, models: [] });
    }
  }

  // 4. Endpoint Kiểm Tra Kết Nối Toàn Diện (/v1/test-connection)
  if (req.method === 'POST' && pathname === '/v1/test-connection') {
    const startMs = Date.now();
    try {
      const raw = await readRequestBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const requestedModel = String(body.model || '').trim();
      const targetModel = resolveUpstreamModelName(requestedModel);
      const thinkingLevel = body.thinkingLevel || 'LOW';
      // fastProbe = true khi đang dò model hàng loạt: bỏ qua retry để dò nhanh
      const fastProbe = Boolean(body.fastProbe);

      if (!targetModel) {
        return replyJson(200, {
          ok: false,
          status: 400,
          latencyMs: 0,
          error: 'Bạn chưa chọn Model AI để kiểm tra.',
          quotaHint:
            'Hãy bấm "Kiểm Tra Các Model Trong Tài Khoản (ListModels)" và bấm chọn 1 model từ danh sách tài khoản của bạn trước.',
        });
      }

      const testPayload = convertMessagesToGeminiPayload(
        [
          {
            role: 'user',
            content:
              'Hãy trả lời đúng 1 câu ngắn bằng tiếng Việt: "Kết nối Đại Sư Tử Vi AI thông suốt!"',
          },
        ],
        'Bạn là Đại Sư Tử Vi AI.',
        thinkingLevel,
        targetModel,
        64
      );

      const result = await executeUpstreamGenerate({
        authCfg,
        requestedModel,
        targetModel,
        geminiPayload: testPayload,
        allowRetry: false,
        retryOverload: !fastProbe,
      });

      const latencyMs = Date.now() - startMs;

      if (!result.ok) {
        return replyJson(200, {
          ok: false,
          status: result.status,
          latencyMs,
          requestedModel,
          targetModel,
          maskedKey: maskSecret(authCfg.apiKey),
          error: result.errorInfo?.friendlyMessage || 'Kiểm tra kết nối thất bại.',
          quotaHint: result.errorInfo?.quotaHint || '',
          isZeroQuotaLimit: Boolean(result.errorInfo?.isZeroQuotaLimit),
          retrySeconds: result.errorInfo?.retrySeconds || 0,
        });
      }

      return replyJson(200, {
        ok: true,
        status: 200,
        latencyMs,
        requestedModel,
        targetModel,
        maskedKey: maskSecret(authCfg.apiKey),
        sampleReply: result.replyText,
        message: `Kết nối thành công tới model "${targetModel}" (Độ trễ: ${latencyMs} ms).`,
      });
    } catch (err) {
      return replyJson(200, {
        ok: false,
        status: 500,
        latencyMs: Date.now() - startMs,
        error: `Lỗi khi kiểm tra kết nối: ${err.message}`,
      });
    }
  }

  // 5. Endpoint chính: /v1/chat/completions (Chuẩn OpenAI-compatible cho Lưu Nhật Các)
  if (req.method === 'POST' && pathname === '/v1/chat/completions') {
    try {
      const raw = await readRequestBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const requestedModel = String(body.model || '').trim();
      const targetModel = resolveUpstreamModelName(requestedModel);
      const thinkingLevel = body.thinking_level || body.thinkingLevel || 'MEDIUM';

      if (!targetModel) {
        return replyJson(400, {
          error: {
            message:
              'Bạn chưa chọn Model AI. Hãy mở phần "Cài Đặt Tài Khoản" (trên thanh bên trái) -> mục "🤖 AI & Gateway" để chọn 1 model từ tài khoản của bạn.',
            code: 'MODEL_NOT_SELECTED',
          },
        });
      }

      // Trường hợp A: Upstream là một OpenAI-compatible Proxy khác
      if (authCfg.authMode === 'custom_openai_proxy' && authCfg.upstreamBaseUrl) {
        const endpoint = authCfg.upstreamBaseUrl.endsWith('/chat/completions')
          ? authCfg.upstreamBaseUrl
          : `${authCfg.upstreamBaseUrl}/v1/chat/completions`;
        const upRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authCfg.apiKey ? { Authorization: `Bearer ${authCfg.apiKey}` } : {}),
          },
          body: JSON.stringify({
            model: targetModel,
            messages: body.messages || [],
          }),
        });
        const upText = await upRes.text();
        if (!upRes.ok) {
          const errInfo = parseGoogleErrorDetail(upRes.status, upText, requestedModel, targetModel);
          return replyJson(upRes.status, {
            error: {
              message: `${errInfo.friendlyMessage} ${errInfo.quotaHint}`.trim(),
              code: upRes.status,
            },
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(upText);
      }

      const geminiPayload = convertMessagesToGeminiPayload(
        body.messages || [],
        body.system_prompt,
        thinkingLevel,
        targetModel
      );

      const result = await executeUpstreamGenerate({
        authCfg,
        requestedModel,
        targetModel,
        geminiPayload,
        allowRetry: true,
      });

      if (!result.ok) {
        const fullErrText = [result.errorInfo?.friendlyMessage, result.errorInfo?.quotaHint]
          .filter(Boolean)
          .join('\n');
        return replyJson(result.status || 500, {
          error: {
            message: fullErrText,
            code: result.status,
            requestedModel,
            targetModel,
          },
        });
      }

      return replyJson(200, {
        id: `chatcmpl_${Date.now()}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: requestedModel,
        upstream_model: targetModel,
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: result.replyText,
            },
            finish_reason: 'stop',
          },
        ],
      });
    } catch (err) {
      return replyJson(500, {
        error: {
          message: `Lỗi tại LNC AI Gateway: ${err.message}`,
        },
      });
    }
  }

  return replyJson(404, { ok: false, error: `Endpoint không tồn tại: ${pathname}` });
});

server.listen(PORT, HOST, () => {
  console.log(
    `[LNC-AI-Gateway v2] Listening on http://${HOST}:${PORT} (user-selected model mode)`
  );
});
