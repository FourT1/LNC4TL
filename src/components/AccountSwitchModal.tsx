import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Users,
  UserPlus,
  LogOut,
  KeyRound,
  Copy,
  Check,
  Edit3,
  Trash2,
  Database,
  Sparkles,
  ExternalLink,
  Zap,
  Search,
  Server,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  AuthSession,
  FamilyMember,
  FamilyMemberRole,
  AccountSpaceMode,
  ArgonThinkingLevel,
  GatewayProviderPreset,
  GatewayHealthStatus,
  GatewayModelItem,
} from '../core/types';
import { isPlaceholderPartnerMember } from '../core/synastry_engine';
import {
  MAX_FAMILY_MEMBERS,
  BIRTH_HOUR_OPTIONS,
  SUGGESTED_AVATARS,
  hasCompleteBirthProfile,
  getSupabaseConfig,
  saveSupabaseConfig,
  SUPABASE_SCHEMA_SQL,
} from '../core/auth';
import {
  MASTER_TUVI_SYSTEM_PROMPT,
  GATEWAY_PRESETS,
  detectPresetFromUrl,
  getAiGatewayConfig,
  getProviderProfile,
  saveAiGatewayConfig,
  checkGatewayHealth,
  setupGatewayAccountAuth,
  fetchAccountModelsFromGateway,
  testAiGatewayConnection,
  findWorkingModelOnGateway,
  isSwitchableModelError,
  type GatewayConnectionTestResult,
} from '../core/ai_chat_service';
import {
  getFamilyMembersByFamilyId,
  upsertFamilyMemberInDb,
  deleteFamilyMemberFromDb,
  changeCurrentAccountPassword,
  openExternalUrl,
} from '../data/db';

interface AccountSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession;
  accountMode: AccountSpaceMode;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
  onMembersChanged: (members: FamilyMember[]) => void;
}

type ModalSection = 'members' | 'ai_gateway' | 'password' | 'supabase';

const ROLE_LABEL: Record<FamilyMemberRole, string> = {
  owner: 'Chủ hộ',
  partner: 'Người yêu / Vợ / Chồng',
  member: 'Thành viên',
};

const ROLE_BADGE_CLASS: Record<FamilyMemberRole, string> = {
  owner: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  partner: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  member: 'bg-slate-800 text-slate-300 border border-slate-700',
};

const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  isOpen,
  onClose,
  session,
  accountMode,
  onLogout,
  onStartRegisterNewAccount,
  onMembersChanged,
}) => {
  const [section, setSection] = useState<ModalSection>('members');
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Form Thêm / Sửa thành viên (tối đa 5 thành viên)
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [mName, setMName] = useState('');
  const [mGender, setMGender] = useState<'男' | '女'>('男');
  const [mBirthDate, setMBirthDate] = useState('01/01/2000');
  const [mBirthHour, setMBirthHour] = useState(0);
  const [mAvatar, setMAvatar] = useState('🌟');
  const [mRole, setMRole] = useState<FamilyMemberRole>('member');
  const [mSlotKey, setMSlotKey] = useState<'T' | 'L'>('T');
  const [mUsername, setMUsername] = useState('');
  const [mPassword, setMPassword] = useState('');

  // Form AI & Gateway (hỗ trợ 9Router, OpenRouter, LNC Google Gateway, Custom API)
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
  // Trạng thái dò model tự động (từ tốt nhất đến tệ nhất)
  const [scanningModels, setScanningModels] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [scanTriedLog, setScanTriedLog] = useState<
    Array<{ model: string; status?: number; error?: string }>
  >([]);

  // Form Đổi mật khẩu
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  // Form Supabase
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [sbEnabled, setSbEnabled] = useState(true);
  const [copiedSql, setCopiedSql] = useState(false);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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
    if (!isOpen) return;
    setMsg(null);
    setShowMemberForm(false);
    setEditingMemberId(null);
    void getFamilyMembersByFamilyId(session.familyId).then(setMembers);

    const sb = getSupabaseConfig();
    setSbUrl(sb.url);
    setSbKey(sb.anonKey);
    setSbEnabled(sb.enabled);

    const gwCfg = getAiGatewayConfig();
    setProviderPreset(gwCfg.providerPreset || detectPresetFromUrl(gwCfg.gatewayUrl));
    setGatewayUrl(gwCfg.gatewayUrl);
    setVirtualKey(gwCfg.virtualKey);
    setModel(gwCfg.model);
    setThinkingLevel(gwCfg.thinkingLevel);
    setSystemPersona(gwCfg.systemPersona);
    void refreshGatewayHealth();
  }, [isOpen, session.familyId, refreshGatewayHealth]);

  if (!isOpen) return null;

  const openAddMemberForm = () => {
    setMsg(null);
    setEditingMemberId(null);
    setMName('');
    setMGender('男');
    setMBirthDate('01/01/2000');
    setMBirthHour(0);
    setMAvatar(SUGGESTED_AVATARS[members.length % SUGGESTED_AVATARS.length] || '🌟');
    const hasRealPartner = members.some(
      (m) => m.role === 'partner' && !isPlaceholderPartnerMember(m)
    );
    setMRole(hasRealPartner ? 'member' : 'partner');
    setMSlotKey(hasRealPartner ? 'T' : 'L');
    setMUsername('');
    setMPassword('');
    setShowMemberForm(true);
  };

  const openEditMemberForm = (m: FamilyMember) => {
    setMsg(null);
    setEditingMemberId(m.id);
    setMName(m.name);
    setMGender(m.gender);
    setMBirthDate(m.solarBirthDate);
    setMBirthHour(m.birthTimeIndex);
    setMAvatar(m.avatar);
    setMRole(m.role);
    setMSlotKey(m.slotKey === 'L' ? 'L' : 'T');
    setMUsername('');
    setMPassword('');
    setShowMemberForm(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const updated = await upsertFamilyMemberInDb({
        familyId: session.familyId,
        memberId: editingMemberId || undefined,
        name: mName,
        gender: mGender,
        solarBirthDate: mBirthDate,
        birthTimeIndex: mBirthHour,
        avatar: mAvatar,
        role: mRole,
        slotKey: mSlotKey,
        username: mUsername.trim() || undefined,
        password: mPassword.trim() || undefined,
      });
      setMembers(updated);
      onMembersChanged(updated);
      setShowMemberForm(false);
      setEditingMemberId(null);
      setMsg({
        ok: true,
        text: editingMemberId
          ? 'Đã cập nhật thông tin thành viên.'
          : `Đã thêm thành viên mới (${updated.length}/${MAX_FAMILY_MEMBERS}).`,
      });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const updated = await deleteFamilyMemberFromDb(session.familyId, memberId);
      setMembers(updated);
      onMembersChanged(updated);
      setMsg({ ok: true, text: 'Đã xoá thành viên khỏi gia đình.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectPreset = (presetId: GatewayProviderPreset) => {
    // Lưu lại URL / API Key / Model hiện tại vào hồ sơ riêng của provider cũ trước khi chuyển
    const updated = saveAiGatewayConfig({
      providerPreset,
      gatewayUrl,
      virtualKey,
      model,
      thinkingLevel,
      systemPersona,
    });
    // Nạp hồ sơ riêng của provider mới (mỗi provider có API Key & Model độc lập, không dùng chung)
    const nextProfile = getProviderProfile(presetId, updated);
    setProviderPreset(presetId);
    setGatewayUrl(nextProfile.gatewayUrl);
    setVirtualKey(nextProfile.apiKey);
    setModel(nextProfile.model);
    setMsg(null);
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
    setBusy(true);
    setMsg(null);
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
        setMsg({
          ok: true,
          text: `Đã tải ${res.models.length} model/combo từ Gateway. Hãy chọn 1 model bên dưới!`,
        });
      } else {
        setAccountModels(res.models || []);
        setMsg({
          ok: false,
          text: res.error || 'Không tải được danh sách model từ Gateway.',
        });
      }
    } finally {
      setBusy(false);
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
    setMsg({
      ok: true,
      text: saved.model
        ? `Đã lưu cấu hình AI & Gateway (${saved.gatewayUrl} • Model: ${saved.model}).`
        : `Đã lưu cấu hình Gateway (${saved.gatewayUrl} • Chưa chọn Model).`,
    });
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
    setMsg(null);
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
      // Lỗi 429/503/hết hạn mức → tự động dò model tốt nhất đang hoạt động
      if (!res.ok && savedCfg.model && isSwitchableModelError(res.status, res.errorType)) {
        setTestingConn(false);
        await handleAutoFindWorkingModel(res);
      }
    } finally {
      setTestingConn(false);
    }
  };

  /**
   * Dò lần lượt các model trên Gateway TỪ TỐT NHẤT ĐẾN TỆ NHẤT,
   * chọn & lưu model đầu tiên phản hồi thành công.
   */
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
        setMsg({
          ok: true,
          text: failedModel
            ? `Model "${failedModel}" đang lỗi — đã tự động chuyển sang model tốt nhất đang hoạt động: "${found.model}".`
            : `Đã chọn model tốt nhất đang hoạt động: "${found.model}".`,
        });
      } else {
        setScanTriedLog(found.tried || []);
        setMsg({ ok: false, text: found.error || 'Không tìm được model nào đang hoạt động.' });
      }
    } finally {
      setScanningModels(false);
      setScanProgress(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await changeCurrentAccountPassword(session.accountId, oldPass, newPass);
      setOldPass('');
      setNewPass('');
      setMsg({ ok: true, text: 'Đã cập nhật mật khẩu thành công.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSupabase = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveSupabaseConfig({
      url: sbUrl,
      anonKey: sbKey,
      enabled: sbEnabled,
    });
    setMsg({
      ok: true,
      text: saved.enabled
        ? 'Đã lưu cấu hình Supabase Auth & Postgres.'
        : 'Đã tắt đồng bộ Supabase.',
    });
  };

  const copyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(session.inviteCode);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // ignore
    }
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-amber-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-950/50 via-slate-900 to-rose-950/50 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <span>
                {accountMode === 'solo'
                  ? 'Hồ Sơ Cá Nhân & Cài Đặt AI Gateway'
                  : `${session.familyName} — Cài Đặt Tài Khoản, Gia Đình & AI Gateway`}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Đang đăng nhập:{' '}
              <strong className="text-amber-300">
                {session.displayName} ({session.username})
              </strong>
              {accountMode === 'family' && (
                <>
                  {' '}
                  • Mã Gia Đình:{' '}
                  <button
                    type="button"
                    onClick={() => void copyInviteCode()}
                    className="inline-flex items-center gap-1 font-mono font-bold text-rose-300 hover:text-rose-200 underline"
                    title="Bấm để sao chép Mã Gia Đình"
                  >
                    <span>{session.inviteCode}</span>
                    {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  </button>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation: 4 mục trong Cài Đặt Tài Khoản */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-slate-950/60 border-b border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => {
              setSection('members');
              setMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
              section === 'members'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {accountMode === 'solo'
                ? 'Hồ Sơ Cá Nhân'
                : `Thành Viên (${members.length}/${MAX_FAMILY_MEMBERS})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('ai_gateway');
              setMsg(null);
              void refreshGatewayHealth();
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
              section === 'ai_gateway'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tài Khoản &amp; Gateway AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('password');
              setMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
              section === 'password'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Đổi Mật Khẩu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('supabase');
              setMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
              section === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Supabase Cloud</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {msg && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs border flex items-center gap-2 ${
                msg.ok
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/40 text-red-300'
              }`}
            >
              {msg.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          {/* MỤC 1: DANH SÁCH THÀNH VIÊN (TỐI ĐA 5 NGƯỜI) */}
          {section === 'members' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs text-slate-400">
                  {accountMode === 'solo' ? (
                    <>
                      Bạn đang ở <strong className="text-amber-300">Chế độ Cá nhân</strong>. Thêm Vợ / Chồng / Người yêu để mở không gian Gia đình và tự động đối chiếu Duyên Phận.
                    </>
                  ) : (
                    <>
                      Mỗi gia đình được phép thêm tối đa{' '}
                      <strong className="text-amber-300">{MAX_FAMILY_MEMBERS} thành viên</strong> để xem
                      Lá Số Tử Vi, Trạch Nhật và Quản Lý Chi Tiêu.
                    </>
                  )}
                </p>
                {members.length < MAX_FAMILY_MEMBERS && !showMemberForm && (
                  <button
                    type="button"
                    onClick={openAddMemberForm}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>
                      {accountMode === 'solo'
                        ? 'Lập Gia Đình / Thêm Người Yêu · Vợ'
                        : `Thêm Thành Viên (${members.length}/${MAX_FAMILY_MEMBERS})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {members.map((m) => {
                  const isCurrent = m.id === session.memberId;
                  const hourLabel =
                    BIRTH_HOUR_OPTIONS.find((h) => h.index === m.birthTimeIndex)?.label ||
                    `Giờ #${m.birthTimeIndex}`;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                        isCurrent
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-slate-950/60 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{m.avatar}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-white truncate">{m.name}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                              {m.gender === '男' ? 'Nam' : 'Nữ'}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${ROLE_BADGE_CLASS[m.role]}`}>
                              {ROLE_LABEL[m.role]}
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 font-semibold">
                                Đang dùng
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {hasCompleteBirthProfile(m) ? (
                              <>Sinh: {m.solarBirthDate}</>
                            ) : (
                              <span className="text-amber-300/90">Chưa nhập hồ sơ lá số</span>
                            )}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {hasCompleteBirthProfile(m) ? hourLabel : 'Bấm biểu tượng bút để bổ sung'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMemberForm(m)}
                          title="Sửa thông tin thành viên"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {members.length > 1 && m.id !== session.memberId && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMember(m.id)}
                            title="Xoá thành viên"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Form Thêm / Chỉnh sửa thành viên */}
              {showMemberForm && (
                <form
                  onSubmit={handleSaveMember}
                  className="p-4 rounded-xl bg-slate-950/90 border border-amber-500/40 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      {editingMemberId
                        ? `Chỉnh sửa thành viên (${editingMemberId})`
                        : 'Thêm thành viên mới vào gia đình'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowMemberForm(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Huỷ
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Tên thành viên
                      </label>
                      <input
                        type="text"
                        value={mName}
                        onChange={(e) => setMName(e.target.value)}
                        placeholder="VD: Bé An / Ông Nội"
                        className="input-field text-xs py-1.5"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Ngày sinh Dương lịch (nhập sau được)
                      </label>
                      <input
                        type="text"
                        value={mBirthDate}
                        onChange={(e) => setMBirthDate(e.target.value)}
                        placeholder="dd/mm/yyyy"
                        className="input-field text-xs py-1.5 num-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Giới tính &amp; Biểu tượng
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={mGender}
                          onChange={(e) => setMGender(e.target.value as '男' | '女')}
                          className="input-field text-xs py-1.5 flex-1"
                        >
                          <option value="男">Nam (男)</option>
                          <option value="女">Nữ (女)</option>
                        </select>
                        <select
                          value={mAvatar}
                          onChange={(e) => setMAvatar(e.target.value)}
                          className="input-field text-sm py-1 w-14 px-1"
                        >
                          {SUGGESTED_AVATARS.map((av) => (
                            <option key={av} value={av}>
                              {av}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Giờ sinh Âm lịch
                      </label>
                      <select
                        value={mBirthHour}
                        onChange={(e) => setMBirthHour(Number(e.target.value))}
                        className="input-field text-xs py-1.5"
                      >
                        {BIRTH_HOUR_OPTIONS.map((h) => (
                          <option key={h.index} value={h.index}>
                            {h.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Vai trò trong gia đình
                      </label>
                      <select
                        value={mRole}
                        onChange={(e) => {
                          const nextRole = e.target.value as FamilyMemberRole;
                          setMRole(nextRole);
                          if (nextRole === 'partner') setMSlotKey('L');
                        }}
                        className="input-field text-xs py-1.5"
                      >
                        <option value="owner">Chủ hộ (Bản thân chính)</option>
                        <option value="partner">Người yêu / Vợ / Chồng</option>
                        <option value="member">Thành viên khác (Con, Bố mẹ...)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Nhóm màu / Ví đại diện
                      </label>
                      <select
                        value={mSlotKey}
                        onChange={(e) => setMSlotKey(e.target.value as 'T' | 'L')}
                        className="input-field text-xs py-1.5"
                      >
                        <option value="T">Nhóm Vàng Hoàng Kim (Slot T)</option>
                        <option value="L">Nhóm Hồng Ngọc (Slot L)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Tên đăng nhập riêng (Tuỳ chọn)
                      </label>
                      <input
                        type="text"
                        value={mUsername}
                        onChange={(e) => setMUsername(e.target.value)}
                        placeholder="Để trống nếu không tạo tài khoản riêng"
                        className="input-field text-xs py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Mật khẩu đăng nhập riêng (Tuỳ chọn)
                      </label>
                      <input
                        type="password"
                        value={mPassword}
                        onChange={(e) => setMPassword(e.target.value)}
                        placeholder="Nhập mật khẩu nếu tạo tài khoản"
                        className="input-field text-xs py-1.5"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowMemberForm(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      {busy ? 'Đang lưu...' : 'Lưu Thành Viên'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* MỤC 2: HỖ TRỢ ĐA NGUỒN AI GATEWAY (9ROUTER, OPENROUTER, GOOGLE AI, CUSTOM) */}
          {section === 'ai_gateway' && (
            <div className="space-y-4">
              {/* Bước 1: Chọn Nguồn Gateway (9Router / OpenRouter / Google AI / Custom) */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/35 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                      <Server className="w-4 h-4" />
                      <span>1. Chọn Nguồn AI Gateway (Lưu API Key Riêng Từng Nhà Cung Cấp)</span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Mỗi nguồn (<strong>9Router</strong>, <strong>OpenRouter</strong>,{' '}
                      <strong>Google AI</strong>, <strong>Groq Free</strong>, <strong>Custom</strong>)
                      đều lưu API Key và Model độc lập.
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

                {/* 5 Nút Chọn Nhanh Nguồn Gateway (lưu key riêng từng nguồn) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {GATEWAY_PRESETS.map((p) => {
                    const isActive = providerPreset === p.id;
                    const prof = getProviderProfile(p.id);
                    const hasSavedKey = Boolean(
                      prof.apiKey && prof.apiKey !== 'sk-lnc4tl-argon-local'
                    );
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

                {/* Nhập Địa chỉ Gateway URL & API Key */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs text-slate-300 font-medium">
                        Địa chỉ Gateway Base URL (/v1)
                      </label>
                      {GATEWAY_PRESETS.find((p) => p.id === providerPreset)?.docsUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const url = GATEWAY_PRESETS.find(
                              (p) => p.id === providerPreset
                            )?.docsUrl;
                            if (url) void openExternalUrl(url);
                          }}
                          className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>
                            {GATEWAY_PRESETS.find((p) => p.id === providerPreset)?.docsLabel}
                          </span>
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
                            <strong className="text-amber-400">
                              Trạm 8787: Chưa gắn Key
                            </strong>
                          )}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      value={virtualKey}
                      onChange={(e) => setVirtualKey(e.target.value)}
                      placeholder={
                        GATEWAY_PRESETS.find((p) => p.id === providerPreset)?.keyPlaceholder ||
                        'Nhập API Key (nếu có)...'
                      }
                      className="input-field text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Bảng Kết Quả Kiểm Tra Kết Nối Toàn Diện */}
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

                {/* Tiến trình dò model tự động (từ mạnh nhất đến yếu nhất) */}
                {scanningModels && scanProgress && (
                  <div className="p-3 rounded-xl border border-sky-500/40 bg-sky-950/40 text-xs text-sky-200 flex items-center gap-2">
                    <RotateCcw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{scanProgress}</span>
                  </div>
                )}

                {/* Bảng nhật ký chi tiết các model vừa dò (khi không tìm thấy model sống) */}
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

              {/* Bước 2: Tải Danh Sách Model (/models) & Tự Chọn Model */}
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
                                saveAiGatewayConfig({
                                  providerPreset,
                                  gatewayUrl,
                                  virtualKey,
                                  model: m.id,
                                });
                                setMsg({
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
                              <p className="text-[10px] text-slate-400 truncate">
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
          )}

          {/* MỤC 3: ĐỔI MẬT KHẨU */}
          {section === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md mx-auto">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Mật khẩu hiện tại của {session.username}
                </label>
                <input
                  type="password"
                  value={oldPass}
                  onChange={(e) => setOldPass(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Mật khẩu mới</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs"
              >
                {busy ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
              </button>
            </form>
          )}

          {/* MỤC 4: CẤU HÌNH SUPABASE CLOUD */}
          {section === 'supabase' && (
            <form onSubmit={handleSaveSupabase} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Supabase Project URL</label>
                <input
                  type="url"
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="input-field text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Supabase Anon Key</label>
                <input
                  type="password"
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="input-field text-xs font-mono"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sbEnabled}
                    onChange={(e) => setSbEnabled(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                  />
                  <span>Kích hoạt đồng bộ Supabase</span>
                </label>
                <button
                  type="button"
                  onClick={() => void copySql()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs text-amber-300 flex items-center gap-1"
                >
                  {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSql ? 'Đã copy SQL' : 'Copy SQL Schema'}</span>
                </button>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                Lưu Cấu Hình Supabase
              </button>
            </form>
          )}
        </div>

        {/* Footer: Đăng Ký Tài Khoản Mới & Đăng xuất / Chuyển tài khoản */}
        <div className="px-6 py-3.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-[11px] text-slate-500">
            Cài đặt Tài khoản, Gia đình &amp; Chuyên Gia Tử Vi AI
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onStartRegisterNewAccount}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Đăng Ký Tài Khoản Mới</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng Xuất / Đổi Tài Khoản</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountSwitchModal;
