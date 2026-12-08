import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  AiThinkingLevel,
  GatewayModelItem,
  GatewayProviderPreset,
  ServerAiGatewayPublicConfig,
} from '../../core/types';
import {
  DEFAULT_AI_MODEL,
  DEFAULT_GOOGLE_DIRECT_URL,
  DIRECT_GATEWAY_PRESETS,
  MASTER_TUVI_SYSTEM_PROMPT,
  PROXY_GATEWAY_PRESETS,
  autoFindVaultWorkingModel,
  detectPresetFromUrl,
  fetchVaultAiGatewayModels,
  fetchVaultAiGatewayStatus,
  getPresetInfo,
  isLocalOrPrivateGatewayUrl,
  isProxyPreset,
  isSwitchableModelError,
  saveAiGatewayConfig,
  saveVaultAiGatewayConfig,
  testVaultAiGateway,
  type GatewayConnectionTestResult,
} from '../../core/ai_chat_service';
import { openExternalUrl } from '../../data/db';

interface AiGatewaySettingsSectionProps {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

function detectProxyBranch(url: string): '9router' | 'openrouter' | 'custom' {
  const detected = detectPresetFromUrl(url);
  if (detected === '9router' || detected === 'openrouter') return detected;
  return 'custom';
}

/** Tự nhận diện nhà cung cấp từ tiền tố API key khi Admin nhập ở chế độ đơn giản */
function detectPresetFromApiKey(key: string): GatewayProviderPreset | null {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('sk-ant-')) return 'claude';
  if (trimmed.startsWith('AIza')) return 'lnc_google';
  if (trimmed.startsWith('gsk_')) return 'groq';
  if (trimmed.startsWith('sk-or-')) return 'openrouter';
  return null;
}

/** Tên hiển thị gọn không chứa emoji cho nhà cung cấp AI */
const SIMPLE_PROVIDER_LABELS: Record<GatewayProviderPreset, string> = {
  claude: 'Claude (Anthropic)',
  lnc_google: 'Google Gemini',
  groq: 'Groq',
  '9router': '9Router',
  openrouter: 'OpenRouter',
  custom: 'Custom Gateway',
};

/**
 * Tab cấu hình AI dành riêng cho Admin (kết nối Supabase Edge Function `vault-key-escrow`):
 * - Mặt chính giữ nguyên 1 ô nhập API Key + nút Lưu / Kiểm tra kết nối.
 * - Mọi tuỳ chọn nâng cao (Nguồn AI, Endpoint URL, Model, Dò Model, Cấp độ suy luận, System Prompt)
 *   nằm gọn bên trong mục thu gọn "Nâng cao" (`showAdvanced = false` mặc định).
 */
const AiGatewaySettingsSection: React.FC<AiGatewaySettingsSectionProps> = ({
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [providerPreset, setProviderPreset] = useState<GatewayProviderPreset>('lnc_google');
  const [gatewayUrl, setGatewayUrl] = useState(DEFAULT_GOOGLE_DIRECT_URL);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasVaultKey, setHasVaultKey] = useState(false);
  const [vaultKeyHint, setVaultKeyHint] = useState('');
  const [model, setModel] = useState(DEFAULT_AI_MODEL);
  const [modelSearch, setModelSearch] = useState('');
  const [thinkingLevel, setThinkingLevel] = useState<AiThinkingLevel>('MEDIUM');
  const [systemPersona, setSystemPersona] = useState(MASTER_TUVI_SYSTEM_PROMPT);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAdvancedUrl, setShowAdvancedUrl] = useState(false);
  const [accountModels, setAccountModels] = useState<GatewayModelItem[]>([]);
  const [modelsNote, setModelsNote] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connTestResult, setConnTestResult] = useState<GatewayConnectionTestResult | null>(null);
  const [scanningModels, setScanningModels] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [scanTriedLog, setScanTriedLog] = useState<
    Array<{ model: string; status?: number; error?: string }>
  >([]);

  const applyServerConfigToState = useCallback((cfg: ServerAiGatewayPublicConfig) => {
    const resolvedPreset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);
    setProviderPreset(resolvedPreset);
    setGatewayUrl(cfg.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL);
    setModel(cfg.model || DEFAULT_AI_MODEL);
    setThinkingLevel(cfg.thinkingLevel || 'MEDIUM');
    setSystemPersona(cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT);
    setHasVaultKey(Boolean(cfg.hasApiKey));
    setVaultKeyHint(cfg.keyHint || '');

    // Chỉ đồng bộ metadata không nhạy cảm xuống localStorage, tuyệt đối không lưu raw API Key
    saveAiGatewayConfig({
      providerPreset: resolvedPreset,
      gatewayUrl: cfg.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL,
      virtualKey: '',
      model: cfg.model || DEFAULT_AI_MODEL,
      thinkingLevel: cfg.thinkingLevel || 'MEDIUM',
      systemPersona: cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT,
    });

    const presetInfo = getPresetInfo(resolvedPreset);
    if (!isProxyPreset(resolvedPreset) && presetInfo?.fallbackModels?.length) {
      setAccountModels((prev) => (prev.length > 0 ? prev : presetInfo.fallbackModels || []));
      setModelsNote((prev) =>
        prev ||
        'Đang hiển thị sẵn các model đám mây phổ biến. Bạn có thể bấm Kiểm tra kết nối ngay hoặc tải danh sách mới nhất từ máy chủ.'
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingStatus(true);
    void fetchVaultAiGatewayStatus()
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.config) {
          applyServerConfigToState(res.config);
        } else if (res.error) {
          const fallbackInfo = getPresetInfo('lnc_google');
          if (fallbackInfo?.fallbackModels?.length) {
            setAccountModels(fallbackInfo.fallbackModels);
          }
          onFeedback({
            ok: false,
            text: res.error,
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingStatus(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyServerConfigToState, onFeedback]);

  const handleSelectPreset = (presetId: GatewayProviderPreset) => {
    const presetInfo = getPresetInfo(presetId);
    const nextUrl =
      presetId === 'openrouter'
        ? 'https://openrouter.ai/api/v1'
        : presetInfo?.defaultUrl || '';
    const nextModel =
      presetInfo?.defaultModel || (presetId === 'openrouter' ? 'openrouter/auto' : '');

    setProviderPreset(presetId);
    setGatewayUrl(nextUrl);
    setModel(nextModel);
    setShowAdvancedUrl(false);
    onFeedback(null);
    setConnTestResult(null);
    setScanTriedLog([]);

    if (!isProxyPreset(presetId) && presetInfo?.fallbackModels?.length) {
      setAccountModels(presetInfo.fallbackModels);
      setModelsNote(
        'Đã nạp sẵn model mặc định & danh sách phổ biến. Bấm Lưu cấu hình hoặc Kiểm tra kết nối để áp dụng lên Supabase Vault.'
      );
    } else {
      setAccountModels([]);
      setModelsNote(null);
    }
  };

  const handleSelectProxyMode = () => {
    const targetPreset: GatewayProviderPreset = isProxyPreset(providerPreset)
      ? providerPreset
      : 'openrouter';
    handleSelectPreset(targetPreset);
  };

  const handleProxyUrlChange = (nextUrl: string) => {
    const nextBranch = detectProxyBranch(nextUrl);
    if (nextBranch !== providerPreset) {
      setProviderPreset(nextBranch);
      setConnTestResult(null);
      setAccountModels([]);
      setModelsNote(null);
      if (nextBranch === 'openrouter' && !model.trim()) {
        setModel('openrouter/auto');
      }
    }
    setGatewayUrl(nextUrl);
  };

  /** Chuẩn bị payload cấu hình gửi lên `vault-key-escrow`, tự suy ra nguồn khi dán key ở mặt chính */
  const buildVaultPayload = () => {
    const trimmedKey = apiKeyInput.trim();
    if (!showAdvanced && trimmedKey) {
      const detected = detectPresetFromApiKey(trimmedKey);
      if (detected && detected !== providerPreset) {
        const info = getPresetInfo(detected);
        const autoModel =
          info?.defaultModel || (detected === 'openrouter' ? 'openrouter/auto' : model.trim());
        return {
          providerPreset: detected,
          gatewayUrl: info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL,
          model: autoModel,
          thinkingLevel,
          systemPersona: systemPersona.trim() || MASTER_TUVI_SYSTEM_PROMPT,
          apiKey: trimmedKey,
        };
      }
    }

    const info = getPresetInfo(providerPreset);
    const resolvedUrl = gatewayUrl.trim() || info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL;
    const resolvedModel =
      model.trim() ||
      (!isProxyPreset(providerPreset)
        ? info?.defaultModel || ''
        : providerPreset === 'openrouter'
        ? 'openrouter/auto'
        : '');

    return {
      providerPreset,
      gatewayUrl: resolvedUrl,
      model: resolvedModel,
      thinkingLevel,
      systemPersona: systemPersona.trim() || MASTER_TUVI_SYSTEM_PROMPT,
      ...(trimmedKey ? { apiKey: trimmedKey } : {}),
    };
  };

  /** Cập nhật API key ở ô nhập mặc định và tự nhận diện nguồn theo tiền tố key */
  const handleSimpleKeyChange = (nextKey: string) => {
    setApiKeyInput(nextKey);
    const detected = detectPresetFromApiKey(nextKey);
    if (detected && detected !== providerPreset) {
      const info = getPresetInfo(detected);
      setProviderPreset(detected);
      setGatewayUrl(info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL);
      setModel(
        info?.defaultModel || (detected === 'openrouter' ? 'openrouter/auto' : '')
      );
      setConnTestResult(null);
      if (!isProxyPreset(detected) && info?.fallbackModels?.length) {
        setAccountModels(info.fallbackModels);
      }
    }
  };

  const validateCloudGatewayUrl = (urlToCheck: string): boolean => {
    if (isLocalOrPrivateGatewayUrl(urlToCheck)) {
      onFeedback({
        ok: false,
        text: 'Edge Function trên Supabase Cloud không thể gọi tới localhost / mạng nội bộ. Vui lòng chọn nguồn AI đám mây (Google Gemini, Claude, Groq, OpenRouter hoặc HTTPS Gateway công khai).',
      });
      return false;
    }
    return true;
  };

  const handleSaveGatewaySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    onBusyChange(true);
    onFeedback(null);
    try {
      const res = await saveVaultAiGatewayConfig(payload);
      if (!res.ok || !res.config) {
        onFeedback({
          ok: false,
          text: res.error || 'Không thể lưu cấu hình AI Gateway lên Supabase Vault.',
        });
        return;
      }

      applyServerConfigToState(res.config);
      setApiKeyInput('');
      const resolvedPreset =
        res.config.providerPreset || detectPresetFromUrl(res.config.gatewayUrl);
      const providerName = SIMPLE_PROVIDER_LABELS[resolvedPreset] || resolvedPreset;
      onFeedback({
        ok: true,
        text: res.config.hasApiKey
          ? `Đã mã hoá API Key trên Supabase Vault và lưu cấu hình (${providerName}${
              res.config.model ? ` • ${res.config.model}` : ''
            }).`
          : `Đã lưu cấu hình AI trên Supabase (${providerName} • Chưa lưu API Key trên Vault).`,
      });
    } finally {
      onBusyChange(false);
    }
  };

  const handleInspectAccountModels = async () => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    onBusyChange(true);
    onFeedback(null);
    setModelsNote(null);
    try {
      const res = await fetchVaultAiGatewayModels({
        providerPreset: payload.providerPreset,
        gatewayUrl: payload.gatewayUrl,
        apiKey: payload.apiKey,
      });
      if (res.ok) {
        setAccountModels(res.models);
        setModelsNote(res.note || null);
        onFeedback({
          ok: true,
          text: `Đã tải ${res.models.length} model từ máy chủ qua Supabase Vault. Hãy chọn 1 model bên dưới rồi bấm Lưu cấu hình!`,
        });
      } else {
        setAccountModels(res.models || []);
        setModelsNote(res.note || null);
        onFeedback({
          ok: false,
          text: res.error || 'Không tải được danh sách model từ nhà cung cấp AI.',
        });
      }
    } finally {
      onBusyChange(false);
    }
  };

  const handleAutoFindWorkingModel = async (failed?: GatewayConnectionTestResult | null) => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    const failedModel = failed?.requestedModel || payload.model;
    const slashIdx = failedModel ? failedModel.indexOf('/') : -1;
    const skipPrefix =
      failed?.errorType === 'FreeUsageLimitError' && slashIdx > 0
        ? failedModel.slice(0, slashIdx + 1)
        : '';

    setScanningModels(true);
    setScanTriedLog([]);
    setScanProgress('Đang dò model hoạt động tốt nhất thông qua Supabase Edge Function...');
    try {
      const found = await autoFindVaultWorkingModel({
        providerPreset: payload.providerPreset,
        gatewayUrl: payload.gatewayUrl,
        apiKey: payload.apiKey,
        excludeModels: failedModel ? [failedModel] : [],
        skipProviderPrefix: skipPrefix,
        maxCandidates: 12,
        onProgress: ({ index, total, model: m }) =>
          setScanProgress(`Đang thử model ${index}/${total} trên máy chủ: ${m}`),
      });

      if (found.ok && found.model) {
        setModel(found.model);
        if (found.testResult) setConnTestResult(found.testResult);
        setScanTriedLog([]);

        const savedRes = await saveVaultAiGatewayConfig({
          ...payload,
          model: found.model,
        });
        if (savedRes.ok && savedRes.config) {
          applyServerConfigToState(savedRes.config);
          setApiKeyInput('');
        }

        onFeedback({
          ok: true,
          text: failedModel
            ? `Model "${failedModel}" đang lỗi — đã tự động chuyển và lưu model hoạt động trên Supabase: "${found.model}".`
            : `Đã tìm thấy và lưu model hoạt động tốt nhất trên Supabase: "${found.model}".`,
        });
      } else {
        setScanTriedLog(found.tried || []);
        onFeedback({
          ok: false,
          text: found.error || 'Không tìm được model nào đang hoạt động từ máy chủ.',
        });
      }
    } finally {
      setScanningModels(false);
      setScanProgress(null);
    }
  };

  const handleRunConnectionTest = async (saveBeforeTest = false) => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    setTestingConn(true);
    setConnTestResult(null);
    onFeedback(null);
    try {
      let activePayload = payload;
      if (saveBeforeTest || Boolean(payload.apiKey)) {
        const saved = await saveVaultAiGatewayConfig(payload);
        if (saved.ok && saved.config) {
          applyServerConfigToState(saved.config);
          setApiKeyInput('');
          activePayload = {
            providerPreset: saved.config.providerPreset,
            gatewayUrl: saved.config.gatewayUrl,
            model: saved.config.model,
            thinkingLevel: saved.config.thinkingLevel,
            systemPersona: saved.config.systemPersona,
          };
        } else if (!saved.ok) {
          onFeedback({
            ok: false,
            text: saved.error || 'Không thể lưu API Key lên Supabase Vault trước khi kiểm tra.',
          });
          return;
        }
      }

      const res = await testVaultAiGateway({
        providerPreset: activePayload.providerPreset,
        gatewayUrl: activePayload.gatewayUrl,
        model: activePayload.model,
        thinkingLevel: activePayload.thinkingLevel,
      });
      setConnTestResult(res);
      if (!res.ok && activePayload.model && isSwitchableModelError(res.status, res.errorType)) {
        setTestingConn(false);
        await handleAutoFindWorkingModel(res);
      }
    } finally {
      setTestingConn(false);
    }
  };

  const inProxyMode = isProxyPreset(providerPreset);
  const activePresetInfo = getPresetInfo(providerPreset);
  const isLocalUrl = isLocalOrPrivateGatewayUrl(gatewayUrl);
  const detectedProxyBadge =
    SIMPLE_PROVIDER_LABELS[providerPreset] || activePresetInfo?.label || 'Custom Gateway';

  const activeProviderLabel = SIMPLE_PROVIDER_LABELS[providerPreset] || 'Custom Gateway';
  const defaultDocsUrl = activePresetInfo?.docsUrl && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl)
    ? activePresetInfo.docsUrl
    : 'https://aistudio.google.com/apikey';
  const defaultDocsLabel =
    activePresetInfo?.docsLabel && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl || '')
      ? activePresetInfo.docsLabel
      : 'Lấy Key Google AI Studio';

  return (
    <div className="space-y-4">
      {/* Mặt chính mặc định: 1 ô nhập API Key đẩy lên Supabase Vault + Lưu / Kiểm tra */}
      <form
        onSubmit={(e) => void handleSaveGatewaySettings(e)}
        className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/35 space-y-3.5"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>API Key AI (Supabase Vault)</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              API Key được mã hoá trong Supabase Vault trên máy chủ để phục vụ Đại Sư Tử Vi AI cho toàn bộ người dùng mà không lộ key xuống thiết bị.
            </p>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 ${
              loadingStatus
                ? 'bg-slate-900 border-slate-700 text-slate-400'
                : hasVaultKey
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {hasVaultKey && !loadingStatus && (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>
              {loadingStatus
                ? 'Đang đồng bộ Vault...'
                : hasVaultKey
                ? `Đã lưu trên Vault • ${activeProviderLabel}`
                : 'Chưa lưu trên Vault'}
            </span>
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label htmlFor="lnc-ai-api-key" className="text-xs text-slate-300 font-medium">
              {hasVaultKey ? 'Cập nhật API Key mới lên Vault (để trống nếu giữ nguyên)' : 'API Key mặc định'}
            </label>
            {defaultDocsUrl && (
              <button
                type="button"
                onClick={() => void openExternalUrl(defaultDocsUrl)}
                className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                <span>{defaultDocsLabel}</span>
              </button>
            )}
          </div>

          <div className="relative">
            <input
              id="lnc-ai-api-key"
              type={showApiKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(e) => handleSimpleKeyChange(e.target.value)}
              placeholder={
                hasVaultKey
                  ? `Đang lưu trên Vault (${vaultKeyHint || '••••'}) — Dán key mới nếu muốn thay đổi...`
                  : 'Dán API Key đám mây (Gemini AIza..., Claude sk-ant-..., Groq gsk_..., OpenRouter sk-or-...)...'
              }
              className="input-field text-xs font-mono pr-9"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
              aria-label={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              {showApiKey ? (
                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>

          <div className="text-[11px] text-slate-400 space-y-0.5 leading-relaxed">
            <p>
              {apiKeyInput.trim() || hasVaultKey ? (
                <>
                  Nguồn đang chọn: <strong className="text-slate-200">{activeProviderLabel}</strong>
                  {hasVaultKey && vaultKeyHint && !apiKeyInput.trim() ? (
                    <>
                      {' '}
                      • Key trên Vault: <code className="text-emerald-300">{vaultKeyHint}</code>
                    </>
                  ) : null}
                  {model.trim() ? (
                    <>
                      {' '}
                      • Model: <code className="text-slate-300">{model.trim()}</code>
                    </>
                  ) : null}
                </>
              ) : (
                'Hỗ trợ tự nhận diện Google Gemini, Claude, Groq và OpenRouter theo tiền tố key.'
              )}
            </p>
            <p className="text-slate-500">
              Lưu ý: Để mọi User dùng được qua Supabase Cloud, hãy chọn nguồn AI đám mây (Google Gemini, Claude, Groq, OpenRouter hoặc HTTPS Gateway công khai — không dùng localhost).
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-0.5 flex-wrap">
          <button
            type="button"
            disabled={busy || loadingStatus || testingConn || scanningModels}
            onClick={() => void handleRunConnectionTest(false)}
            className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
          >
            <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
            <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
          </button>
          <button
            type="submit"
            disabled={busy || loadingStatus || testingConn}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-50 focus-ring"
          >
            {busy ? 'Đang lưu...' : 'Lưu API Key'}
          </button>
        </div>

        {connTestResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-2 ${
              connTestResult.ok
                ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
                : 'bg-red-950/40 border-red-500/45 text-red-200'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold flex items-center gap-1.5 text-sm">
                {connTestResult.ok ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" strokeWidth={1.5} />
                    <span>Kết nối AI trên Supabase Cloud thông suốt!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-red-400" strokeWidth={1.5} />
                    <span>
                      Kiểm tra kết nối phát hiện lỗi
                      {connTestResult.status ? ` (HTTP ${connTestResult.status})` : ''}
                    </span>
                  </>
                )}
              </span>
              <div className="flex items-center gap-2 text-[11px] font-mono num-tabular">
                {connTestResult.requestedModel && (
                  <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">
                    {connTestResult.requestedModel}
                  </span>
                )}
                {typeof connTestResult.latencyMs === 'number' && (
                  <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">
                    {connTestResult.latencyMs} ms
                  </span>
                )}
              </div>
            </div>

            {connTestResult.ok ? (
              <p className="text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                <strong>Phản hồi thử nghiệm:</strong>{' '}
                {connTestResult.sampleReply || connTestResult.message}
              </p>
            ) : (
              <div className="space-y-1.5 leading-relaxed whitespace-pre-wrap break-words">
                <p className="font-semibold text-red-200">{connTestResult.error}</p>
                {connTestResult.quotaHint && (
                  <p className="text-amber-200/95 bg-slate-950/60 p-2.5 rounded-lg border border-amber-500/30">
                    {connTestResult.quotaHint}
                  </p>
                )}
                <button
                  type="button"
                  disabled={scanningModels}
                  onClick={() => void handleAutoFindWorkingModel(connTestResult)}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
                >
                  <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>
                    {scanningModels
                      ? 'Đang dò model...'
                      : 'Tự động dò model hoạt động'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {scanningModels && scanProgress && (
          <div className="p-3 rounded-xl border border-sky-500/40 bg-sky-950/40 text-xs text-sky-200 flex items-center gap-2">
            <RotateCcw className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.5} />
            <span>{scanProgress}</span>
          </div>
        )}
      </form>

      {/* Mục Nâng cao (thu gọn mặc định theo S3 / Q3) */}
      <button
        type="button"
        aria-expanded={showAdvanced}
        onClick={() => setShowAdvanced((v) => !v)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/50 hover:bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-center justify-between transition-colors focus-ring"
      >
        <span className="flex items-center gap-2 font-medium">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />
          <span>Nâng cao</span>
          <span className="text-[11px] text-slate-500 font-normal">
            (Chọn nguồn AI, endpoint, model, suy luận, system prompt)
          </span>
        </span>
        {showAdvanced ? (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.5} />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.5} />
        )}
      </button>

      {showAdvanced && (
        <div className="space-y-4">
          {isLocalUrl && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="font-bold text-amber-300">
                  Cảnh báo địa chỉ cục bộ (localhost / LAN)
                </p>
                <p className="mt-0.5 text-amber-100/90">
                  Edge Function chạy trên Supabase Cloud chỉ kết nối được tới API công khai trên Internet. Vui lòng chọn <strong>Google Gemini</strong>, <strong>Claude</strong>, <strong>Groq</strong>, <strong>OpenRouter</strong> hoặc điền địa chỉ <strong>HTTPS Gateway công khai</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Bước 1: Chọn Nguồn AI */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <Server className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>1. Chọn Nguồn AI Đám Mây (Trực Tiếp Hoặc HTTPS Gateway)</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Dùng thẳng API của <strong>Claude</strong>, <strong>Google Gemini</strong>,{' '}
                  <strong>Groq</strong> hoặc cổng tổng hợp <strong>OpenRouter / Custom HTTPS</strong> (không dùng localhost).
                </p>
              </div>

              <button
                type="button"
                disabled={busy || testingConn}
                onClick={() => void handleRunConnectionTest(false)}
                className="px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
              >
                <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
                <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm Tra Kết Nối'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {DIRECT_GATEWAY_PRESETS.map((p) => {
                const isActive = providerPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all focus-ring ${
                      isActive
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                        : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                        {SIMPLE_PROVIDER_LABELS[p.id] || p.label}
                      </p>
                      {isActive && hasVaultKey && (
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                          title="Đang lưu key trên Supabase Vault"
                        />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-normal py-[0.08em]">
                      {p.shortDesc}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleSelectProxyMode}
                className={`p-2.5 rounded-xl border text-left transition-all focus-ring ${
                  inProxyMode
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                    Gateway Trung Gian
                  </p>
                  {inProxyMode && hasVaultKey && (
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                      title="Đang lưu key trên Supabase Vault"
                    />
                  )}
                </div>
                <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-normal py-[0.08em]">
                  {inProxyMode
                    ? `Đang dùng: ${detectedProxyBadge}`
                    : 'OpenRouter • HTTPS Gateway'}
                </p>
              </button>
            </div>

            {inProxyMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs text-slate-300 font-medium">
                        Địa chỉ HTTPS Gateway Base URL (/v1)
                      </label>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[10px] font-semibold">
                        {detectedProxyBadge}
                      </span>
                    </div>
                    {activePresetInfo?.docsUrl && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl) && (
                      <button
                        type="button"
                        onClick={() => void openExternalUrl(activePresetInfo.docsUrl)}
                        className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                        <span>{activePresetInfo.docsLabel}</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={gatewayUrl}
                    onChange={(e) => handleProxyUrlChange(e.target.value)}
                    placeholder="VD: https://openrouter.ai/api/v1"
                    className="input-field text-xs font-mono"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400">
                    <span>Điền nhanh Cloud:</span>
                    {PROXY_GATEWAY_PRESETS.filter(
                      (p) => p.id !== 'custom' && !isLocalOrPrivateGatewayUrl(p.defaultUrl)
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleProxyUrlChange(p.defaultUrl)}
                        className={`px-2 py-0.5 rounded border transition-colors ${
                          providerPreset === p.id
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {SIMPLE_PROVIDER_LABELS[p.id] || p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs text-slate-300 font-medium">
                      API Key / Bearer Token ({detectedProxyBadge})
                    </label>
                    {hasVaultKey && vaultKeyHint && (
                      <span className="text-[11px] text-emerald-400 font-mono">
                        Vault: {vaultKeyHint}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={
                        hasVaultKey
                          ? `Đang dùng key trên Vault (${vaultKeyHint || '••••'}) — Nhập để ghi đè...`
                          : activePresetInfo?.keyPlaceholder || 'Nhập Bearer API Key...'
                      }
                      className="input-field text-xs font-mono pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showApiKey ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
                    <label className="text-xs text-slate-300 font-medium">
                      {providerPreset === 'claude'
                        ? 'Anthropic / Claude API Key (sk-ant-...)'
                        : providerPreset === 'lnc_google'
                        ? 'Google AI Studio API Key (AIza...)'
                        : 'Groq API Key (gsk_...)'}
                    </label>
                    <div className="flex items-center gap-3">
                      {activePresetInfo?.docsUrl && (
                        <button
                          type="button"
                          onClick={() => void openExternalUrl(activePresetInfo.docsUrl)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                          <span>{activePresetInfo.docsLabel}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAdvancedUrl((v) => !v)}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
                      >
                        <SlidersHorizontal className="w-3 h-3" strokeWidth={1.5} />
                        <span>{showAdvancedUrl ? 'Ẩn URL nâng cao' : 'Tùy chỉnh URL nâng cao'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={
                        hasVaultKey
                          ? `Đang dùng key trên Vault (${vaultKeyHint || '••••'}) — Nhập để ghi đè...`
                          : activePresetInfo?.keyPlaceholder || 'Nhập API Key...'
                      }
                      className="input-field text-xs font-mono pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showApiKey ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>

                {showAdvancedUrl && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Endpoint HTTPS Base URL (mặc định:{' '}
                      <code className="text-slate-300">{activePresetInfo?.defaultUrl}</code>)
                    </label>
                    <input
                      type="url"
                      value={gatewayUrl}
                      onChange={(e) => setGatewayUrl(e.target.value)}
                      placeholder={activePresetInfo?.defaultUrl}
                      className="input-field text-xs font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {!scanningModels && scanTriedLog.length > 0 && (
              <div className="p-3.5 rounded-xl border border-amber-500/35 bg-slate-900/90 text-xs space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-amber-300">
                    Nhật ký dò ({scanTriedLog.length} model đã thử từ mạnh đến yếu):
                  </span>
                  {providerPreset !== 'groq' && (
                    <button
                      type="button"
                      onClick={() => handleSelectPreset('groq')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]"
                    >
                      Thử Nguồn Thay Thế: Groq (Miễn Phí)
                    </button>
                  )}
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {scanTriedLog.map((item, idx) => (
                    <div
                      key={`${item.model}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/70 border border-slate-800/80 text-[11px]"
                    >
                      <span className="font-mono text-slate-200 truncate">{item.model}</span>
                      <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-mono shrink-0 num-tabular">
                        HTTP {item.status || '?'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bước 2: Tải Danh Sách Model & Lưu cấu hình lên Supabase */}
          <form
            onSubmit={(e) => void handleSaveGatewaySettings(e)}
            className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3.5"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                <span>2. Chọn Model, Cấp Độ Suy Luận &amp; Lưu Lên Supabase</span>
              </h4>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleInspectAccountModels()}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 focus-ring"
                >
                  <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>
                    {busy
                      ? 'Đang tải danh sách...'
                      : 'Tải Danh Sách Model Từ Server (/models)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={scanningModels || busy}
                  onClick={() => void handleAutoFindWorkingModel(null)}
                  title="Thử lần lượt các model từ mạnh nhất đến yếu nhất trên máy chủ và lưu model đầu tiên hoạt động"
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 focus-ring"
                >
                  <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{scanningModels ? 'Đang dò...' : 'Tự Chọn Model Tốt Nhất'}</span>
                </button>
              </div>
            </div>

            {modelsNote && (
              <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 leading-relaxed">
                {modelsNote}
              </p>
            )}

            {accountModels.length > 0 && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder={`Tìm nhanh trong ${accountModels.length} model (VD: gemini, claude, gpt, deepseek, free...)`}
                  className="input-field text-xs py-1.5"
                />
                <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {accountModels
                    .filter((m) => {
                      const q = modelSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        m.id.toLowerCase().includes(q) ||
                        m.displayName.toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 80)
                    .map((m) => {
                      const selected = model === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setModel(m.id);
                            onFeedback({
                              ok: true,
                              text: `Đã chọn model "${m.id}". Bấm "Lưu Cấu Hình AI & Vault" hoặc "Lưu & Kiểm Tra Kết Nối" để áp dụng lên Supabase!`,
                            });
                          }}
                          className={`p-2 rounded-lg border text-left text-xs transition-all focus-ring ${
                            selected
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <p className="font-mono truncate">{m.id}</p>
                          <p className="text-[10px] text-slate-400 truncate leading-normal py-[0.08em]">
                            {m.displayName}
                          </p>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Mã Model Đang Chọn (Hoặc tự gõ tên model)
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="VD: gemini-2.5-flash, claude-sonnet-4-5, openrouter/auto..."
                  className="input-field text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Cấp độ suy luận (thinking_level)
                </label>
                <select
                  value={thinkingLevel}
                  onChange={(e) => setThinkingLevel(e.target.value as AiThinkingLevel)}
                  className="input-field text-xs"
                >
                  <option value="LOW">LOW (Phản hồi nhanh &amp; Tiết kiệm hạn mức)</option>
                  <option value="MEDIUM">MEDIUM (Cân bằng chiều sâu &amp; tốc độ)</option>
                  <option value="HIGH">HIGH (Suy luận mệnh lý chuyên sâu tối đa)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">
                  Quy tắc mặc định của Chuyên Gia Tử Vi AI (System Prompt)
                </label>
                <button
                  type="button"
                  onClick={() => setSystemPersona(MASTER_TUVI_SYSTEM_PROMPT)}
                  className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                  <span>Khôi phục gốc</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={systemPersona}
                onChange={(e) => setSystemPersona(e.target.value)}
                className="input-field text-xs leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1 flex-wrap">
              <button
                type="button"
                disabled={busy || testingConn}
                onClick={() => void handleRunConnectionTest(true)}
                className="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
              >
                <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>{testingConn ? 'Đang kiểm tra...' : 'Lưu & Kiểm Tra Kết Nối'}</span>
              </button>
              <button
                type="submit"
                disabled={busy || testingConn}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-50 focus-ring"
              >
                {busy ? 'Đang lưu...' : 'Lưu Cấu Hình AI & Vault'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AiGatewaySettingsSection;
