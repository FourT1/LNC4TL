// ============================================================================
// ai/gateway_transport.ts — Giao tiếp Supabase Edge Functions (`vault-key-escrow`
// cho Admin & `master-ai-gateway` cho mọi User/Admin), xếp hạng và dò Model AI.
//
// Entry giữ tương thích: phần thân đã tách sang `ai/gateway/*` (errors, model_ranking,
// vault_client, legacy_wrappers, master_client, types). Không thêm logic tại đây.
// ============================================================================

export {
  SWITCHABLE_HTTP_STATUSES,
  classifyGatewayError,
  isSwitchableModelError,
} from './gateway/errors';
export {
  buildSmartProbeQueue,
  providerPrefixOf,
  rankModelsBestToWorst,
  scoreModelQuality,
} from './gateway/model_ranking';
export type { FindWorkingModelResult, GatewayConnectionTestResult } from './gateway/types';
export {
  autoFindVaultWorkingModel,
  fetchVaultAiGatewayModels,
  fetchVaultAiGatewayStatus,
  saveVaultAiGatewayConfig,
  testVaultAiGateway,
} from './gateway/vault_client';
export { callMasterGatewayCompletion, callWithAutoFailover } from './gateway/master_client';
