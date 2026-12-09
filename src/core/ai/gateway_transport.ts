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
  extractDetailedGatewayError,
  isSwitchableModelError,
} from './gateway/errors';
export type { DetailedGatewayError } from './gateway/errors';
export {
  buildSmartProbeQueue,
  providerPrefixOf,
  rankModelsBestToWorst,
  scoreModelQuality,
} from './gateway/model_ranking';
export type { FindWorkingModelResult, GatewayConnectionTestResult } from './gateway/types';
export {
  autoFindServerWorkingModel,
  autoFindVaultWorkingModel,
  fetchServerAiGatewayStatus,
  fetchServerGatewayModels,
  fetchVaultAiGatewayModels,
  fetchVaultAiGatewayStatus,
  saveServerAiGatewayConfig,
  saveVaultAiGatewayConfig,
  testServerAiGateway,
  testVaultAiGateway,
} from './gateway/vault_client';
export {
  checkGatewayHealth,
  fetchAccountModelsFromGateway,
  findWorkingModelOnGateway,
  testAiGatewayConnection,
} from './gateway/legacy_wrappers';
export { callMasterGatewayCompletion, callWithAutoFailover } from './gateway/master_client';
