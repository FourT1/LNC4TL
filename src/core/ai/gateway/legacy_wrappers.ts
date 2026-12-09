// ============================================================================
// ai/gateway/legacy_wrappers.ts — Wrapper giữ chữ ký cũ cho `AiGatewaySettingsSection.tsx`
// ============================================================================

import type { AiGatewayConfig, AiThinkingLevel, GatewayHealthStatus, GatewayModelItem } from '../../types';
import { getAiGatewayConfig } from '../gateway_config';
import type { FindWorkingModelResult, GatewayConnectionTestResult } from './types';
import {
  autoFindVaultWorkingModel,
  fetchVaultAiGatewayModels,
  fetchVaultAiGatewayStatus,
  testVaultAiGateway,
} from './vault_client';

// Các wrapper giữ tương thích chữ ký cũ trên `AiGatewaySettingsSection.tsx`
export async function checkGatewayHealth(): Promise<GatewayHealthStatus> {
  const st = await fetchVaultAiGatewayStatus();
  if (!st.ok || !st.config) {
    return { ok: false, error: st.error };
  }
  return {
    ok: true,
    gateway: 'Supabase Vault Gateway',
    defaultModel: st.config.model,
    authConfigured: st.config.hasApiKey,
    maskedKey: st.config.keyHint,
    upstreamBaseUrl: st.config.gatewayUrl,
  };
}

export async function fetchAccountModelsFromGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{
  ok: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  return fetchVaultAiGatewayModels({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    apiKey: cfg.virtualKey,
  });
}

export async function testAiGatewayConnection(
  params?: { model?: string; thinkingLevel?: string; fastProbe?: boolean },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayConnectionTestResult> {
  const levelRaw = String(params?.thinkingLevel || cfg.thinkingLevel || 'MEDIUM').toUpperCase();
  const thinkingLevel: AiThinkingLevel =
    levelRaw === 'LOW' || levelRaw === 'HIGH' ? levelRaw : 'MEDIUM';
  return testVaultAiGateway({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    model: params?.model ?? cfg.model,
    thinkingLevel,
    apiKey: cfg.virtualKey,
  });
}

export async function findWorkingModelOnGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig(),
  opts?: {
    excludeModels?: string[];
    skipProviderPrefix?: string;
    maxCandidates?: number;
    onProgress?: (info: { index: number; total: number; model: string }) => void;
  }
): Promise<FindWorkingModelResult> {
  return autoFindVaultWorkingModel({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    apiKey: cfg.virtualKey,
    excludeModels: opts?.excludeModels,
    skipProviderPrefix: opts?.skipProviderPrefix,
    maxCandidates: opts?.maxCandidates,
    onProgress: opts?.onProgress,
  });
}
