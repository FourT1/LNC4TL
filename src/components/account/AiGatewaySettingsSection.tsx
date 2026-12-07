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
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  AiThinkingLevel,
  GatewayHealthStatus,
  GatewayModelItem,
  GatewayProviderPreset,
} from '../../core/types';
import {
  DIRECT_GATEWAY_PRESETS,
  MASTER_TUVI_SYSTEM_PROMPT,
  PROXY_GATEWAY_PRESETS,
  checkGatewayHealth,
  detectPresetFromUrl,
  fetchAccountModelsFromGateway,
  findWorkingModelOnGateway,
  getAiGatewayConfig,
  getPresetInfo,
  getProviderProfile,
  isProxyPreset,
  isSwitchableModelError,
  resolveGatewayEndpoints,
  saveAiGatewayConfig,
  setupGatewayAccountAuth,
  testAiGatewayConnection,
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

/** Tự nhận diện nhà cung cấp từ tiền tố API key khi người dùng nhập ở chế độ đơn giản */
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
 * Tab cấu hình AI: mặc định hiển thị gọn 1 ô nhập API key dùng mặc định;
 * các tuỳ chọn nâng cao (nguồn AI, endpoint, model, thinking level, system prompt) thu gọn sau mục "Nâng cao".
 */
const AiGatewaySettingsSection: React.FC<AiGatewaySettingsSectionProps> = ({
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const [providerPreset, setProviderPreset] = useState<GatewayProviderPreset>('9router');
  const [gatewayUrl, setGatewayUrl] = useState('');
  const [virtualKey, setVirtualKey] = useState('');
  const [model, setModel] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [thinkingLevel, setThinkingLevel] = useState<AiThinkingLevel>('MEDIUM');
  const [systemPersona, setSystemPersona] = useState(MASTER_TUVI_SYSTEM_PROMPT);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAdvancedUrl, setShowAdvancedUrl] = useState(false);
  const [savedKeySnapshot, setSavedKeySnapshot] = useState('');
  const [health, setHealth] = useState<GatewayHealthStatus | null>(null);
  const [accountModels, setAccountModels] = useState<GatewayModelItem[]>([]);
  const [modelsNote, setModelsNote] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connTestResult, setConnTestResult] = useState<GatewayConnectionTestResult | null>(null);
  const [scanningModels, setScanningModels] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [scanTriedLog, setScanTriedLog] = useState<
    Array<{ model: string; status?: number; error?: string }>
  >([]);

  const refreshGatewayHealth = useCallback(async (urlToCheck?: string) => {
    const targetUrl = urlToCheck ?? getAiGatewayConfig().gatewayUrl;
    if (!resolveGatewayEndpoints(targetUrl).isLncLocal) {
      setHealth(null);
      return;
    }
    const h = await checkGatewayHealth();
    setHealth(h);
    if (h.ok && h.authConfigured) {
      const mRes = await fetchAccountModelsFromGateway();
      if (mRes.ok && mRes.models.length > 0) {
        setAccountModels(mRes.models);
        setModelsNote(mRes.note || null);
      }
    }
  }, []);

  useEffect(() => {
    const gwCfg = getAiGatewayConfig();
    const initialPreset = gwCfg.providerPreset || detectPresetFromUrl(gwCfg.gatewayUrl);
    setProviderPreset(initialPreset);
    setGatewayUrl(gwCfg.gatewayUrl);
    setVirtualKey(gwCfg.virtualKey);
    setSavedKeySnapshot(gwCfg.virtualKey);
    setModel(gwCfg.model);
    setThinkingLevel(gwCfg.thinkingLevel);
    setSystemPersona(gwCfg.systemPersona);
    const presetInfo = getPresetInfo(initialPreset);
    if (!isProxyPreset(initialPreset) && presetInfo?.fallbackModels?.length) {
      setAccountModels(presetInfo.fallbackModels);
      setModelsNote('Đang hiển thị sẵn các model phổ biến. Bạn có thể bấm Kiểm Tra Kết Nối ngay hoặc tải lại từ máy chủ.');
    }
    void refreshGatewayHealth(gwCfg.gatewayUrl);
  }, [refreshGatewayHealth]);

  const handleSelectPreset = (presetId: GatewayProviderPreset) => {
    const updated = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
    const nextProfile = getProviderProfile(presetId, updated);
    const presetInfo = getPresetInfo(presetId);
    const nextModel = nextProfile.model || presetInfo?.defaultModel || '';
    setProviderPreset(presetId);
    setGatewayUrl(nextProfile.gatewayUrl);
    setVirtualKey(nextProfile.apiKey);
    setSavedKeySnapshot(nextProfile.apiKey);
    setModel(nextModel);
    setShowAdvancedUrl(false);
    onFeedback(null);
    setConnTestResult(null);
    setScanTriedLog([]);
    if (!isProxyPreset(presetId) && presetInfo?.fallbackModels?.length) {
      setAccountModels(presetInfo.fallbackModels);
      setModelsNote('Đã nạp sẵn model mặc định & danh sách phổ biến. Dán API Key rồi bấm "⚡ Kiểm Tra Kết Nối" để chạy ngay.');
    } else {
      setAccountModels([]);
      setModelsNote(null);
    }
    saveAiGatewayConfig({
      providerPreset: presetId,
      gatewayUrl: nextProfile.gatewayUrl,
      virtualKey: nextProfile.apiKey,
      model: nextModel,
    });
    void refreshGatewayHealth(nextProfile.gatewayUrl);
  };

  const handleSelectProxyMode = () => {
    const targetPreset: GatewayProviderPreset = isProxyPreset(providerPreset)
      ? providerPreset
      : (() => {
          const cfg = getAiGatewayConfig();
          const withKey = PROXY_GATEWAY_PRESETS.find((p) => {
            const prof = getProviderProfile(p.id, cfg);
            return Boolean(prof.apiKey);
          });
          return withKey?.id || '9router';
        })();
    handleSelectPreset(targetPreset);
  };

  const handleProxyUrlChange = (nextUrl: string) => {
    const nextBranch = detectProxyBranch(nextUrl);
    if (nextBranch !== providerPreset) {
      const updated = saveAiGatewayConfig({
        providerPreset,
        gatewayUrl,
        virtualKey,
        model,
        thinkingLevel,
        systemPersona,
      });
      const branchProfile = getProviderProfile(nextBranch, updated);
      setProviderPreset(nextBranch);
      setGatewayUrl(nextUrl);
      setVirtualKey(branchProfile.apiKey);
      setSavedKeySnapshot(branchProfile.apiKey);
      setModel(branchProfile.model);
      setConnTestResult(null);
      setAccountModels([]);
      setModelsNote(null);
      saveAiGatewayConfig({
        providerPreset: nextBranch,
        gatewayUrl: nextUrl,
        virtualKey: branchProfile.apiKey,
        model: branchProfile.model,
      });
    } else {
      setGatewayUrl(nextUrl);
    }
  };

  const handleInspectAccountModels = async () => {
    const savedCfg = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
    onBusyChange(true);
    onFeedback(null);
    setModelsNote(null);
    try {
      if (
        resolveGatewayEndpoints(savedCfg.gatewayUrl).isLncLocal &&
        savedCfg.virtualKey
      ) {
        await setupGatewayAccountAuth(
          { apiKey: savedCfg.virtualKey, authMode: 'google_account_key' },
          savedCfg
        );
        await refreshGatewayHealth(savedCfg.gatewayUrl);
      }
      const res = await fetchAccountModelsFromGateway(savedCfg);
      if (res.ok) {
        setAccountModels(res.models);
        setModelsNote(res.note || null);
        onFeedback({
          ok: true,
          text: `Đã tải ${res.models.length} model/combo từ Gateway. Hãy chọn 1 model bên dưới!`,
        });
      } else {
        setAccountModels(res.models || []);
        setModelsNote(res.note || null);
        onFeedback({
          ok: false,
          text: res.error || 'Không tải được danh sách model từ Gateway.',
        });
      }
    } finally {
      onBusyChange(false);
    }
  };

  /** Chuẩn bị payload cấu hình cần lưu, tự suy ra nguồn khi người dùng dán key ở chế độ đơn giản */
  const buildConfigPayload = () => {
    const trimmedKey = virtualKey.trim();
    if (!showAdvanced && trimmedKey) {
      const detected = detectPresetFromApiKey(trimmedKey);
      if (detected && detected !== providerPreset) {
        const info = getPresetInfo(detected);
        const prof = getProviderProfile(detected);
        return {
          providerPreset: detected,
          gatewayUrl: prof.gatewayUrl || info?.defaultUrl || '',
          virtualKey: trimmedKey,
          model: prof.model || info?.defaultModel || '',
          thinkingLevel,
          systemPersona,
        };
      }
    }
    const info = getPresetInfo(providerPreset);
    const resolvedModel =
      model.trim() || (!isProxyPreset(providerPreset) ? info?.defaultModel || '' : '');
    return {
      providerPreset,
      gatewayUrl: gatewayUrl.trim() || info?.defaultUrl || '',
      virtualKey: trimmedKey,
      model: resolvedModel,
      thinkingLevel,
      systemPersona,
    };
  };

  /** Cập nhật API key ở ô nhập mặc định và tự nhận diện nguồn theo tiền tố key nếu phù hợp */
  const handleSimpleKeyChange = (nextKey: string) => {
    setVirtualKey(nextKey);
    const detected = detectPresetFromApiKey(nextKey);
    if (detected && detected !== providerPreset) {
      const info = getPresetInfo(detected);
      const prof = getProviderProfile(detected);
      setProviderPreset(detected);
      setGatewayUrl(prof.gatewayUrl || info?.defaultUrl || '');
      setModel(prof.model || info?.defaultModel || '');
      setConnTestResult(null);
      if (!isProxyPreset(detected) && info?.fallbackModels?.length) {
        setAccountModels(info.fallbackModels);
      }
    }
  };

  const handleSaveGatewaySettings = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveAiGatewayConfig(buildConfigPayload());
    const resolvedPreset = saved.providerPreset || detectPresetFromUrl(saved.gatewayUrl);
    setProviderPreset(resolvedPreset);
    setGatewayUrl(saved.gatewayUrl);
    setVirtualKey(saved.virtualKey);
    setSavedKeySnapshot(saved.virtualKey);
    setModel(saved.model);
    setThinkingLevel(saved.thinkingLevel);
    setSystemPersona(saved.systemPersona);
    if (resolveGatewayEndpoints(saved.gatewayUrl).isLncLocal) {
      void refreshGatewayHealth(saved.gatewayUrl);
    }
    const providerName = SIMPLE_PROVIDER_LABELS[resolvedPreset] || resolvedPreset;
    onFeedback({
      ok: true,
      text: saved.virtualKey
        ? `Đã lưu API key mặc định (${providerName}${saved.model ? ` • ${saved.model}` : ''}).`
        : `Đã lưu cấu hình AI (${providerName} • Chưa có API key).`,
    });
  };

  const handleAutoFindWorkingModel = async (failed?: GatewayConnectionTestResult | null) => {
    const savedCfg = saveAiGatewayConfig(buildConfigPayload());
    const resolvedPreset = savedCfg.providerPreset || detectPresetFromUrl(savedCfg.gatewayUrl);
    const failedModel = failed?.requestedModel || savedCfg.model;
    const slashIdx = failedModel ? failedModel.indexOf('/') : -1;
    const skipPrefix =
      failed?.errorType === 'FreeUsageLimitError' && slashIdx > 0
        ? failedModel.slice(0, slashIdx + 1)
        : '';

    setScanningModels(true);
    setScanTriedLog([]);
    setScanProgress('Đang tải danh sách model và phân tầng dò từ mạnh nhất đến yếu nhất...');
    try {
      const found = await findWorkingModelOnGateway(savedCfg, {
        excludeModels: failedModel ? [failedModel] : [],
        skipProviderPrefix: skipPrefix,
        maxCandidates: 18,
        onProgress: ({ index, total, model: m }) =>
          setScanProgress(`Đang thử model ${index}/${total}: ${m}`),
      });
      if (found.ok && found.model) {
        setProviderPreset(resolvedPreset);
        setGatewayUrl(savedCfg.gatewayUrl);
        setModel(found.model);
        saveAiGatewayConfig({
          providerPreset: resolvedPreset,
          gatewayUrl: savedCfg.gatewayUrl,
          virtualKey: savedCfg.virtualKey,
          model: found.model,
        });
        if (found.testResult) setConnTestResult(found.testResult);
        setScanTriedLog([]);
        onFeedback({
          ok: true,
          text: failedModel
            ? `Model "${failedModel}" đang lỗi — đã tự động chuyển sang model tốt nhất đang hoạt động: "${found.model}".`
            : `Đã chọn model tốt nhất đang hoạt động: "${found.model}".`,
        });
      } else {
        setScanTriedLog(found.tried || []);
        onFeedback({
          ok: false,
          text: found.error || 'Không tìm được model nào đang hoạt động.',
        });
      }
    } finally {
      setScanningModels(false);
      setScanProgress(null);
    }
  };

  const handleRunConnectionTest = async () => {
    const savedCfg = saveAiGatewayConfig(buildConfigPayload());
    const resolvedPreset = savedCfg.providerPreset || detectPresetFromUrl(savedCfg.gatewayUrl);
    setProviderPreset(resolvedPreset);
    setGatewayUrl(savedCfg.gatewayUrl);
    setVirtualKey(savedCfg.virtualKey);
    setSavedKeySnapshot(savedCfg.virtualKey);
    setModel(savedCfg.model);
    setTestingConn(true);
    setConnTestResult(null);
    onFeedback(null);
    try {
      if (resolveGatewayEndpoints(savedCfg.gatewayUrl).isLncLocal) {
        if (savedCfg.virtualKey) {
          await setupGatewayAccountAuth(
            { apiKey: savedCfg.virtualKey, authMode: 'google_account_key' },
            savedCfg
          );
        }
        await refreshGatewayHealth(savedCfg.gatewayUrl);
      }
      const res = await testAiGatewayConnection(
        { model: savedCfg.model, thinkingLevel: savedCfg.thinkingLevel },
        savedCfg
      );
      setConnTestResult(res);
      if (!res.ok && savedCfg.model && isSwitchableModelError(res.status, res.errorType)) {
        setTestingConn(false);
        await handleAutoFindWorkingModel(res);
      }
    } finally {
      setTestingConn(false);
    }
  };

  const inProxyMode = isProxyPreset(providerPreset);
  const activePresetInfo = getPresetInfo(providerPreset);
  const isLncLocalUrl = resolveGatewayEndpoints(gatewayUrl).isLncLocal;
  const proxyHasAnySavedKey = PROXY_GATEWAY_PRESETS.some((p) => {
    const prof = getProviderProfile(p.id);
    return Boolean(prof.apiKey);
  });
  const detectedProxyBadge = isLncLocalUrl
    ? '🏠 LNC Local 8787'
    : activePresetInfo?.label || '⚙️ Custom Gateway';

  const hasSavedActiveKey = Boolean(savedKeySnapshot.trim());
  const isUnconfiguredDefault =
    !hasSavedActiveKey && !virtualKey.trim() && providerPreset === '9router';
  const activeProviderLabel = SIMPLE_PROVIDER_LABELS[providerPreset] || 'Custom Gateway';
  const defaultDocsUrl = isUnconfiguredDefault
    ? 'https://aistudio.google.com/apikey'
    : activePresetInfo?.docsUrl || 'https://aistudio.google.com/apikey';
  const defaultDocsLabel = isUnconfiguredDefault
    ? 'Lấy Key Google AI Studio'
    : activePresetInfo?.docsLabel || 'Lấy Key Google AI Studio';

  return (
    <div className="space-y-4">
      {/* Chế độ mặc định: 1 ô nhập API key dùng 1 lần + Lưu / Kiểm tra */}
      <form
        onSubmit={handleSaveGatewaySettings}
        className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/35 space-y-3.5"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              <span>API Key AI</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Nhập API key một lần để dùng mặc định cho Đại Sư Tử Vi AI.
            </p>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              hasSavedActiveKey
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {hasSavedActiveKey ? `Đã lưu • ${activeProviderLabel}` : 'Chưa cấu hình'}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label htmlFor="lnc-ai-api-key" className="text-xs text-slate-300 font-medium">
              API Key mặc định
            </label>
            {defaultDocsUrl && (
              <button
                type="button"
                onClick={() => void openExternalUrl(defaultDocsUrl)}
                className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{defaultDocsLabel}</span>
              </button>
            )}
          </div>

          <div className="relative">
            <input
              id="lnc-ai-api-key"
              type={showApiKey ? 'text' : 'password'}
              value={virtualKey}
              onChange={(e) => handleSimpleKeyChange(e.target.value)}
              placeholder="Dán API Key (Gemini AIza..., Claude sk-ant-..., Groq gsk_...)..."
              className="input-field text-xs font-mono pr-9"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            {virtualKey.trim() || hasSavedActiveKey ? (
              <>
                Nguồn đang chọn: <strong className="text-slate-200">{activeProviderLabel}</strong>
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
        </div>

        <div className="flex items-center justify-end gap-2 pt-0.5 flex-wrap">
          <button
            type="button"
            disabled={testingConn || scanningModels}
            onClick={() => void handleRunConnectionTest()}
            className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} />
            <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
          </button>
          <button
            type="submit"
            disabled={busy || testingConn}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-50"
          >
            Lưu API Key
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
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Kết nối AI thông suốt!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-red-400" />
                    <span>
                      Kiểm tra kết nối phát hiện lỗi
                      {connTestResult.status ? ` (HTTP ${connTestResult.status})` : ''}
                    </span>
                  </>
                )}
              </span>
              <div className="flex items-center gap-2 text-[11px] font-mono">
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
                <strong>Phản hồi thử nghiệm:</strong> {connTestResult.sampleReply}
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
                  className="mt-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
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
            <RotateCcw className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{scanProgress}</span>
          </div>
        )}
      </form>

      {/* Mục Nâng cao (thu gọn mặc định) */}
      <button
        type="button"
        aria-expanded={showAdvanced}
        onClick={() => setShowAdvanced((v) => !v)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/50 hover:bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-center justify-between transition-colors"
      >
        <span className="flex items-center gap-2 font-medium">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
          <span>Nâng cao</span>
          <span className="text-[11px] text-slate-500 font-normal">
            (Chọn nguồn AI, endpoint, model, suy luận, system prompt)
          </span>
        </span>
        {showAdvanced ? (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {showAdvanced && (
        <div className="space-y-4">
      {/* Bước 1: Chọn Nguồn AI */}
      <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <Server className="w-4 h-4" />
              <span>1. Chọn Nguồn AI (Trực Tiếp Hoặc Gateway Trung Gian)</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Dùng thẳng API của <strong>Claude</strong>, <strong>Google Gemini</strong>,{' '}
              <strong>Groq</strong> hoặc gộp chung <strong>9Router / OpenRouter / Custom</strong> qua{' '}
              <strong>Gateway Trung Gian</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleRunConnectionTest()}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-emerald-400 hover:from-sky-400 hover:to-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} />
            <span>{testingConn ? 'Đang kiểm tra...' : '⚡ Kiểm Tra Kết Nối'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {DIRECT_GATEWAY_PRESETS.map((p) => {
            const isActive = providerPreset === p.id;
            const prof = getProviderProfile(p.id);
            const hasSavedKey = Boolean(prof.apiKey);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-bold truncate">{p.label}</p>
                  {hasSavedKey && (
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                      title="Đã lưu API Key riêng"
                    />
                  )}
                </div>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">{p.shortDesc}</p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleSelectProxyMode}
            className={`p-2.5 rounded-xl border text-left transition-all ${
              inProxyMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-bold truncate">🔀 Gateway Trung Gian</p>
              {proxyHasAnySavedKey && (
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                  title="Đã lưu API Key cho nhánh trung gian"
                />
              )}
            </div>
            <p className="text-[10px] text-slate-400 truncate mt-0.5">
              {inProxyMode
                ? `Đang dùng: ${detectedProxyBadge}`
                : 'Gộp 9Router • OpenRouter • Custom'}
            </p>
          </button>
        </div>

        {inProxyMode ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs text-slate-300 font-medium">
                    Địa chỉ Gateway Base URL (/v1)
                  </label>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[10px] font-semibold">
                    {detectedProxyBadge}
                  </span>
                </div>
                {activePresetInfo?.docsUrl && (
                  <button
                    type="button"
                    onClick={() => void openExternalUrl(activePresetInfo.docsUrl)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{activePresetInfo.docsLabel}</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                value={gatewayUrl}
                onChange={(e) => handleProxyUrlChange(e.target.value)}
                placeholder="VD: http://localhost:20128/v1 hoặc https://openrouter.ai/api/v1"
                className="input-field text-xs font-mono"
              />
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400">
                <span>Điền nhanh:</span>
                {PROXY_GATEWAY_PRESETS.filter((p) => p.id !== 'custom').map((p) => (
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
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-slate-300 font-medium">
                  API Key / Bearer Token ({detectedProxyBadge})
                </label>
                {isLncLocalUrl && (
                  <span className="text-[11px]">
                    {health?.authConfigured ? (
                      <strong className="text-emerald-400">
                        Trạm 8787: Đã gắn ({health.maskedKey || health.authMode})
                      </strong>
                    ) : (
                      <strong className="text-amber-400">Trạm 8787: Chưa gắn Key</strong>
                    )}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={virtualKey}
                  onChange={(e) => setVirtualKey(e.target.value)}
                  placeholder={activePresetInfo?.keyPlaceholder || 'Nhập API Key (nếu có)...'}
                  className="input-field text-xs font-mono pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                      <ExternalLink className="w-3 h-3" />
                      <span>{activePresetInfo.docsLabel}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAdvancedUrl((v) => !v)}
                    className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{showAdvancedUrl ? 'Ẩn URL nâng cao' : 'Tùy chỉnh URL nâng cao'}</span>
                  </button>
                </div>
              </div>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={virtualKey}
                  onChange={(e) => setVirtualKey(e.target.value)}
                  placeholder={activePresetInfo?.keyPlaceholder || 'Nhập API Key...'}
                  className="input-field text-xs font-mono pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {showAdvancedUrl && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Endpoint Base URL (mặc định: <code className="text-slate-300">{activePresetInfo?.defaultUrl}</code>)
                </label>
                <input
                  type="text"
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
                📋 Nhật ký dò ({scanTriedLog.length} model đã thử từ mạnh → yếu):
              </span>
              {providerPreset !== 'groq' && (
                <button
                  type="button"
                  onClick={() => handleSelectPreset('groq')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]"
                >
                  ⚡ Thử Nguồn Thay Thế: Groq (Miễn Phí Siêu Nhanh)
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
                  <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-mono shrink-0">
                    HTTP {item.status || '?'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bước 2: Tải Danh Sách Model & Lưu cấu hình */}
      <form
        onSubmit={handleSaveGatewaySettings}
        className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3.5"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>2. Tải Danh Sách &amp; Tự Chọn Model / Combo AI</span>
          </h4>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleInspectAccountModels()}
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 flex items-center gap-1.5 text-xs font-bold"
            >
              <Search className="w-3.5 h-3.5" />
              <span>
                {busy
                  ? 'Đang tải danh sách...'
                  : '🔍 Tải Danh Sách Model Từ Gateway (/models)'}
              </span>
            </button>
            <button
              type="button"
              disabled={scanningModels}
              onClick={() => void handleAutoFindWorkingModel(null)}
              title="Thử lần lượt các model từ mạnh nhất đến yếu nhất và chọn model đầu tiên hoạt động"
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 text-xs font-bold disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{scanningModels ? 'Đang dò...' : '⚡ Tự Chọn Model Tốt Nhất'}</span>
            </button>
          </div>
        </div>

        {modelsNote && (
          <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5">
            💡 {modelsNote}
          </p>
        )}

        {accountModels.length > 0 && (
          <div className="space-y-2">
            <input
              type="text"
              value={modelSearch}
              onChange={(e) => setModelSearch(e.target.value)}
              placeholder={`Tìm nhanh trong ${accountModels.length} model/combo (VD: gemini, claude, gpt, deepseek, free...)`}
              className="input-field text-xs py-1.5"
            />
            <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
              {accountModels
                .filter((m) => {
                  const q = modelSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    m.id.toLowerCase().includes(q) || m.displayName.toLowerCase().includes(q)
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
                        saveAiGatewayConfig({
                          providerPreset,
                          gatewayUrl,
                          virtualKey,
                          model: m.id,
                        });
                        onFeedback({
                          ok: true,
                          text: `Đã chọn model "${m.id}". Hãy bấm "⚡ Kiểm Tra Kết Nối" để xác nhận!`,
                        });
                      }}
                      className={`p-2 rounded-lg border text-left text-xs transition-all ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="font-mono truncate">{m.id}</p>
                      <p className="text-[10px] text-slate-400 truncate">{m.displayName}</p>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Mã Model / Combo Đang Chọn (Hoặc tự gõ tên model)
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="VD: gemini-2.5-pro, openrouter/auto, combo-9router..."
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
              <RotateCcw className="w-3 h-3" />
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

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleRunConnectionTest()}
            className="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{testingConn ? 'Đang kiểm tra...' : 'Lưu & Kiểm Tra Kết Nối'}</span>
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
          >
            Lưu Cấu Hình AI &amp; Gateway
          </button>
        </div>
      </form>
        </div>
      )}
    </div>
  );
};

export default AiGatewaySettingsSection;
