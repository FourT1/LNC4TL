import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Search,
  Server,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  ArgonThinkingLevel,
  GatewayHealthStatus,
  GatewayModelItem,
  GatewayProviderPreset,
} from '../../core/types';
import {
  GATEWAY_PRESETS,
  MASTER_TUVI_SYSTEM_PROMPT,
  checkGatewayHealth,
  detectPresetFromUrl,
  fetchAccountModelsFromGateway,
  findWorkingModelOnGateway,
  getAiGatewayConfig,
  getProviderProfile,
  isSwitchableModelError,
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

/**
 * Tab cấu hình đa nguồn AI Gateway (9Router, OpenRouter, Google AI, Groq, Custom) và tự dò model.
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
  const [thinkingLevel, setThinkingLevel] = useState<ArgonThinkingLevel>('MEDIUM');
  const [systemPersona, setSystemPersona] = useState(MASTER_TUVI_SYSTEM_PROMPT);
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

  const refreshGatewayHealth = useCallback(async () => {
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
    setProviderPreset(gwCfg.providerPreset || detectPresetFromUrl(gwCfg.gatewayUrl));
    setGatewayUrl(gwCfg.gatewayUrl);
    setVirtualKey(gwCfg.virtualKey);
    setModel(gwCfg.model);
    setThinkingLevel(gwCfg.thinkingLevel);
    setSystemPersona(gwCfg.systemPersona);
    void refreshGatewayHealth();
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
    setProviderPreset(presetId);
    setGatewayUrl(nextProfile.gatewayUrl);
    setVirtualKey(nextProfile.apiKey);
    setModel(nextProfile.model);
    onFeedback(null);
    setConnTestResult(null);
    setAccountModels([]);
    setModelsNote(null);
    setScanTriedLog([]);
    saveAiGatewayConfig({
      providerPreset: presetId,
      gatewayUrl: nextProfile.gatewayUrl,
      virtualKey: nextProfile.apiKey,
      model: nextProfile.model,
    });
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
        providerPreset === 'lnc_google' &&
        savedCfg.virtualKey &&
        savedCfg.virtualKey !== 'sk-lnc4tl-argon-local'
      ) {
        await setupGatewayAccountAuth(
          { apiKey: savedCfg.virtualKey, authMode: 'google_account_key' },
          savedCfg
        );
        await refreshGatewayHealth();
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
        onFeedback({
          ok: false,
          text: res.error || 'Không tải được danh sách model từ Gateway.',
        });
      }
    } finally {
      onBusyChange(false);
    }
  };

  const handleSaveGatewaySettings = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
    setProviderPreset(saved.providerPreset || detectPresetFromUrl(saved.gatewayUrl));
    setGatewayUrl(saved.gatewayUrl);
    setVirtualKey(saved.virtualKey);
    setModel(saved.model);
    setThinkingLevel(saved.thinkingLevel);
    setSystemPersona(saved.systemPersona);
    if (saved.providerPreset === 'lnc_google') {
      void refreshGatewayHealth();
    }
    onFeedback({
      ok: true,
      text: saved.model
        ? `Đã lưu cấu hình AI & Gateway (${saved.gatewayUrl} • Model: ${saved.model}).`
        : `Đã lưu cấu hình Gateway (${saved.gatewayUrl} • Chưa chọn Model).`,
    });
  };

  const handleAutoFindWorkingModel = async (failed?: GatewayConnectionTestResult | null) => {
    const savedCfg = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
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
        setModel(found.model);
        saveAiGatewayConfig({
          providerPreset,
          gatewayUrl,
          virtualKey,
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
    const savedCfg = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
    setTestingConn(true);
    setConnTestResult(null);
    onFeedback(null);
    try {
      if (providerPreset === 'lnc_google') {
        if (savedCfg.virtualKey && savedCfg.virtualKey !== 'sk-lnc4tl-argon-local') {
          await setupGatewayAccountAuth(
            { apiKey: savedCfg.virtualKey, authMode: 'google_account_key' },
            savedCfg
          );
        }
        await refreshGatewayHealth();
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

  const activePresetInfo = GATEWAY_PRESETS.find((p) => p.id === providerPreset);

  return (
    <div className="space-y-4">
      {/* Bước 1: Chọn Nguồn Gateway */}
      <div className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/35 space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <Server className="w-4 h-4" />
              <span>1. Chọn Nguồn AI Gateway (Lưu API Key Riêng Từng Nhà Cung Cấp)</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Mỗi nguồn (<strong>9Router</strong>, <strong>OpenRouter</strong>,{' '}
              <strong>Google AI</strong>, <strong>Groq Free</strong>, <strong>Custom</strong>) đều lưu API Key và Model độc lập.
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {GATEWAY_PRESETS.map((p) => {
            const isActive = providerPreset === p.id;
            const prof = getProviderProfile(p.id);
            const hasSavedKey = Boolean(prof.apiKey && prof.apiKey !== 'sk-lnc4tl-argon-local');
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-slate-300 font-medium">
                Địa chỉ Gateway Base URL (/v1)
              </label>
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
              onChange={(e) => setGatewayUrl(e.target.value)}
              placeholder="VD: http://localhost:20128/v1 hoặc https://openrouter.ai/api/v1"
              className="input-field text-xs font-mono"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-slate-300 font-medium">
                {providerPreset === 'lnc_google'
                  ? 'Google AI Studio API Key (AIza...)'
                  : `API Key / Bearer Token (Của ${providerPreset.toUpperCase()})`}
              </label>
              {providerPreset === 'lnc_google' && (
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
            <input
              type="password"
              value={virtualKey}
              onChange={(e) => setVirtualKey(e.target.value)}
              placeholder={activePresetInfo?.keyPlaceholder || 'Nhập API Key (nếu có)...'}
              className="input-field text-xs font-mono"
            />
          </div>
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
                    <span>Kết nối AI Gateway thông suốt!</span>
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
                💬 <strong>Phản hồi thử nghiệm:</strong> {connTestResult.sampleReply}
              </p>
            ) : (
              <div className="space-y-1.5 leading-relaxed whitespace-pre-wrap break-words">
                <p className="font-semibold text-red-200">{connTestResult.error}</p>
                {connTestResult.quotaHint && (
                  <p className="text-amber-200/95 bg-slate-950/60 p-2.5 rounded-lg border border-amber-500/30">
                    💡 {connTestResult.quotaHint}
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
                      : '🔍 Tự Động Dò Model Tốt Nhất Đang Hoạt Động'}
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
              onChange={(e) => setThinkingLevel(e.target.value as ArgonThinkingLevel)}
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
  );
};

export default AiGatewaySettingsSection;
