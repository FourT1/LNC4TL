import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Heart,
  Sparkles,
  ArrowRightLeft,
  Orbit,
  Users,
  UserPlus,
  Trash2,
  History,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import type {
  AuthSession,
  FamilyMember,
  PersonId,
  SynastryPersonInput,
  SavedSynastryTarget,
  SynastryResult,
} from '../core/types';
import {
  BIRTH_HOUR_OPTIONS,
  SUGGESTED_AVATARS,
  hasCompleteBirthProfile,
  validateSolarBirthDate,
  normalizeSolarBirthDate,
} from '../core/auth';
import {
  resolveFamilySynastryContext,
  analyzeSynastryPair,
  analyzeSingleProfileSynastry,
} from '../core/synastry_engine';
import {
  getSavedSynastryTargets,
  saveSynastryTarget,
  deleteSynastryTarget,
} from '../data/synastry_targets_store';
import { upsertFamilyMemberInDb } from '../data/db';

interface Tab2Props {
  selectedPeople: PersonId[];
  authSession: AuthSession;
  familyMembers: FamilyMember[];
  onMembersChanged: (members: FamilyMember[]) => void;
  onRequestMemberBirthProfile?: (member: FamilyMember, featureName: string) => void;
  embedded?: boolean;
  onBackToChart?: () => void;
}

const gradeColor = (score: number): string => {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-sky-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-red-400';
};

const scoreBarColor = (score: number): string => {
  if (score >= 80) return 'bg-emerald-400';
  if (score >= 60) return 'bg-sky-400';
  if (score >= 40) return 'bg-amber-400';
  return 'bg-red-400';
};

const hourLabelOf = (index: number): string =>
  BIRTH_HOUR_OPTIONS.find((h) => h.index === index)?.label || `Giờ #${index}`;

interface SynastryReportViewProps {
  personA: SynastryPersonInput;
  personB: SynastryPersonInput;
  result: SynastryResult;
  onBackToChart?: () => void;
  extraAction?: React.ReactNode;
}

/** Khối hiển thị kết quả đối chiếu & chấm điểm Duyên Phận dùng chung cho cả 2 chế độ */
const SynastryReportView: React.FC<SynastryReportViewProps> = ({
  personA,
  personB,
  result,
  onBackToChart,
  extraAction,
}) => {
  return (
    <div className="space-y-5">
      {/* Overview Card dạng Hero ngang cân đối cho màn hình PC */}
      <div className="card glow-rose space-y-3">
        <div className="flex items-center justify-center gap-6 sm:gap-12 py-3 flex-wrap">
          {/* Người A */}
          {onBackToChart ? (
            <button
              type="button"
              onClick={onBackToChart}
              title="Mở Tinh Bàn kiểm chứng lá số"
              className="text-center rounded-xl px-4 py-2 hover:bg-slate-800/60 transition-colors focus-ring min-w-[120px]"
            >
              <div className="text-4xl mb-1">{personA.avatar}</div>
              <p className="text-base font-bold text-amber-400">{personA.name}</p>
              <p className="text-[11px] text-slate-400 num-tabular mt-0.5">
                {personA.solarBirthDate}
              </p>
            </button>
          ) : (
            <div className="text-center min-w-[120px]">
              <div className="text-4xl mb-1">{personA.avatar}</div>
              <p className="text-base font-bold text-amber-400">{personA.name}</p>
              <p className="text-[11px] text-slate-400 num-tabular mt-0.5">
                {personA.solarBirthDate}
              </p>
            </div>
          )}

          {/* Heart + Score */}
          <div className="text-center px-6">
            <div className="text-2xl text-rose-400 mb-1">♥</div>
            <div
              className={`text-4xl font-bold num-tabular ${gradeColor(result.overallScore)}`}
            >
              {result.overallScore}
            </div>
            <p className="text-xs text-slate-400 mt-1">trên 100</p>
            <div className="mt-2">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${
                  result.overallScore >= 80
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : result.overallScore >= 60
                    ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                    : result.overallScore >= 40
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-red-500/15 text-red-400 border-red-500/30'
                }`}
              >
                {result.overallGrade}
              </span>
            </div>
          </div>

          {/* Người B */}
          {onBackToChart ? (
            <button
              type="button"
              onClick={onBackToChart}
              title="Mở Tinh Bàn kiểm chứng lá số"
              className="text-center rounded-xl px-4 py-2 hover:bg-slate-800/60 transition-colors focus-ring min-w-[120px]"
            >
              <div className="text-4xl mb-1">{personB.avatar}</div>
              <p className="text-base font-bold text-rose-400">{personB.name}</p>
              <p className="text-[11px] text-slate-400 num-tabular mt-0.5">
                {personB.solarBirthDate}
              </p>
            </button>
          ) : (
            <div className="text-center min-w-[120px]">
              <div className="text-4xl mb-1">{personB.avatar}</div>
              <p className="text-base font-bold text-rose-400">{personB.name}</p>
              <p className="text-[11px] text-slate-400 num-tabular mt-0.5">
                {personB.solarBirthDate}
              </p>
            </div>
          )}
        </div>

        {extraAction && (
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center flex-wrap gap-2">
            {extraAction}
          </div>
        )}
      </div>

      {/* 3 cột phân tích: Ngũ Hành - Mệnh Thê - Phi Tinh */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
        {/* Ngũ Hành */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-white">Ngũ Hành Tương Hợp</h3>
          </div>

          <div className="flex items-center justify-center gap-3 mb-3">
            <span className="badge-gold">
              {personA.name}: {result.wuxingCompatibility.elementT}
            </span>
            <span className="text-xs text-slate-500">↔</span>
            <span className="badge-rose">
              {personB.name}: {result.wuxingCompatibility.elementL}
            </span>
          </div>

          <p className="text-sm text-center text-slate-300 mb-3 leading-relaxed">
            {result.wuxingCompatibility.relationship}
          </p>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(
                  result.wuxingCompatibility.score
                )}`}
              >
                {result.wuxingCompatibility.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(
                  result.wuxingCompatibility.score
                )}`}
                style={{ width: `${result.wuxingCompatibility.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed">
            {result.wuxingCompatibility.description}
          </p>
        </div>

        {/* Mệnh - Thê */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <ArrowRightLeft className="w-4 h-4 text-rose-400" />
            <h3 className="text-base font-bold text-white">Mệnh - Thê Tương Tác</h3>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(
                  result.palaceInteraction.score
                )}`}
              >
                {result.palaceInteraction.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(
                  result.palaceInteraction.score
                )}`}
                style={{ width: `${result.palaceInteraction.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            {result.palaceInteraction.description}
          </p>

          {result.palaceInteraction.highlights.length > 0 && (
            <ul className="space-y-1">
              {result.palaceInteraction.highlights.map((h, i) => (
                <li
                  key={i}
                  className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5"
                >
                  <span className="text-rose-400 mt-0.5">•</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Phi Tinh Tứ Hóa */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Orbit className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">Phi Tinh Tứ Hóa</h3>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Điểm</span>
              <span
                className={`num-tabular font-semibold ${gradeColor(
                  result.phiTinhAnalysis.score
                )}`}
              >
                {result.phiTinhAnalysis.score}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${scoreBarColor(
                  result.phiTinhAnalysis.score
                )}`}
                style={{ width: `${result.phiTinhAnalysis.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed mb-3">
            {result.phiTinhAnalysis.description}
          </p>

          {result.phiTinhAnalysis.highlights.length > 0 && (
            <ul className="space-y-1">
              {result.phiTinhAnalysis.highlights.map((h, i) => (
                <li
                  key={i}
                  className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5"
                >
                  <span className="text-sky-400 mt-0.5">•</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Tổng kết */}
      <div className="card border-rose-500/20">
        <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
          <span>Tổng Kết</span>
        </h3>
        <p className="text-base text-slate-300 leading-relaxed">
          {result.overallDescription}
        </p>
      </div>
    </div>
  );
};

const Tab2_CoupleSynastry: React.FC<Tab2Props> = ({
  authSession,
  familyMembers,
  onMembersChanged,
  onRequestMemberBirthProfile,
  embedded = false,
  onBackToChart,
}) => {
  const synastryContext = useMemo(
    () => resolveFamilySynastryContext(authSession.memberId, familyMembers),
    [authSession.memberId, familyMembers]
  );

  const selfMember = synastryContext.selfMember;

  // Thứ tự ổn định (owner trước, partner sau) để kết quả cặp gia đình nhất quán dù ai đăng nhập
  const familyPair = useMemo(() => {
    if (synastryContext.mode !== 'family_couple' || !synastryContext.partnerMember) {
      return null;
    }
    const partner = synastryContext.partnerMember;
    const [pairA, pairB] =
      selfMember.role === 'owner' ? [selfMember, partner] : [partner, selfMember];
    return {
      pairA,
      pairB,
      result: analyzeSynastryPair(pairA, pairB),
    };
  }, [synastryContext, selfMember]);

  // State cho chế độ nhập tay đối tượng (khi chưa có người yêu / vợ / chồng trong gia đình)
  const [savedTargets, setSavedTargets] = useState<SavedSynastryTarget[]>([]);
  const [activeTarget, setActiveTarget] = useState<SavedSynastryTarget | null>(null);

  const [targetName, setTargetName] = useState('');
  const [targetBirthDate, setTargetBirthDate] = useState('');
  const [targetBirthHour, setTargetBirthHour] = useState<number>(6);
  const [targetGender, setTargetGender] = useState<'男' | '女'>(() =>
    selfMember.gender === '男' ? '女' : '男'
  );
  const [targetAvatar, setTargetAvatar] = useState<string>(() =>
    selfMember.gender === '男' ? '🦋' : '🐉'
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmPromote, setConfirmPromote] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [promoteFeedback, setPromoteFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Nạp lịch sử đối tượng đã so sánh theo tài khoản hiện tại
  useEffect(() => {
    if (synastryContext.mode !== 'custom_target') return;
    const list = getSavedSynastryTargets(authSession.familyId, authSession.memberId);
    setSavedTargets(list);
    if (list.length > 0) {
      const latest = list[0];
      setActiveTarget(latest);
      setTargetName(latest.name);
      setTargetBirthDate(latest.solarBirthDate);
      setTargetBirthHour(latest.birthTimeIndex);
      setTargetGender(latest.gender);
      setTargetAvatar(latest.avatar);
    } else {
      setActiveTarget(null);
      setTargetName('');
      setTargetBirthDate('');
      setTargetBirthHour(6);
      setTargetGender(selfMember.gender === '男' ? '女' : '男');
      setTargetAvatar(selfMember.gender === '男' ? '🦋' : '🐉');
    }
    setFormError(null);
    setConfirmPromote(false);
    setPromoteFeedback(null);
  }, [
    synastryContext.mode,
    authSession.familyId,
    authSession.memberId,
    selfMember.gender,
  ]);

  useEffect(() => {
    setConfirmPromote(false);
    setPromoteFeedback(null);
  }, [activeTarget?.id]);

  const customResult = useMemo(() => {
    if (synastryContext.mode !== 'custom_target' || !activeTarget) return null;
    return analyzeSynastryPair(selfMember, activeTarget);
  }, [synastryContext.mode, selfMember, activeTarget]);

  const singleView = useMemo(() => {
    if (synastryContext.mode !== 'custom_target') return null;
    try {
      return analyzeSingleProfileSynastry(
        selfMember,
        selfMember.slotKey === 'L' ? 'L' : 'T'
      );
    } catch (err) {
      console.error('Single synastry error:', err);
      return null;
    }
  }, [synastryContext.mode, selfMember]);

  const handleCompareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setPromoteFeedback(null);

    if (!hasCompleteBirthProfile(selfMember)) {
      onRequestMemberBirthProfile?.(selfMember, 'Duyên Phận');
      setFormError('Vui lòng bổ sung hồ sơ lá số của bạn trước khi chấm điểm Duyên Phận.');
      return;
    }

    const cleanName = targetName.trim();
    if (!cleanName) {
      setFormError('Vui lòng nhập tên đối tượng cần so sánh.');
      return;
    }
    if (!validateSolarBirthDate(targetBirthDate)) {
      setFormError('Ngày sinh Dương lịch chưa hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/2001).');
      return;
    }

    const normalizedDate = normalizeSolarBirthDate(targetBirthDate);
    const candidate: SynastryPersonInput = {
      id: `target_${Date.now()}`,
      name: cleanName,
      gender: targetGender,
      solarBirthDate: normalizedDate,
      birthTimeIndex: targetBirthHour,
      avatar: targetAvatar || '🌟',
    };

    const evaluated = analyzeSynastryPair(selfMember, candidate);
    const nextList = saveSynastryTarget(authSession.familyId, authSession.memberId, {
      ...candidate,
      lastScore: evaluated.overallScore,
      lastGrade: evaluated.overallGrade,
    });
    setSavedTargets(nextList);
    setActiveTarget(
      nextList[0] || {
        ...candidate,
        savedAt: new Date().toISOString(),
        lastScore: evaluated.overallScore,
        lastGrade: evaluated.overallGrade,
      }
    );
    setTargetName(cleanName);
    setTargetBirthDate(normalizedDate);
  };

  const handlePickSavedTarget = (item: SavedSynastryTarget) => {
    setFormError(null);
    setActiveTarget(item);
    setTargetName(item.name);
    setTargetBirthDate(item.solarBirthDate);
    setTargetBirthHour(item.birthTimeIndex);
    setTargetGender(item.gender);
    setTargetAvatar(item.avatar);
  };

  const handleRemoveSavedTarget = (targetId: string) => {
    const nextList = deleteSynastryTarget(
      authSession.familyId,
      authSession.memberId,
      targetId
    );
    setSavedTargets(nextList);
    if (activeTarget?.id === targetId) {
      setActiveTarget(nextList[0] || null);
    }
  };

  const handlePromoteToPartner = async () => {
    if (!activeTarget || promoting) return;
    setPromoting(true);
    setPromoteFeedback(null);
    try {
      const updated = await upsertFamilyMemberInDb({
        familyId: authSession.familyId,
        memberId: synastryContext.placeholderPartnerId || undefined,
        name: activeTarget.name,
        gender: activeTarget.gender,
        solarBirthDate: activeTarget.solarBirthDate,
        birthTimeIndex: activeTarget.birthTimeIndex,
        avatar: activeTarget.avatar,
        role: 'partner',
        slotKey: 'L',
      });
      if (mountedRef.current) {
        setConfirmPromote(false);
        onMembersChanged(updated);
      }
    } catch (err) {
      if (mountedRef.current) {
        setPromoteFeedback({
          ok: false,
          text: err instanceof Error ? err.message : String(err),
        });
      }
    } finally {
      if (mountedRef.current) {
        setPromoting(false);
      }
    }
  };

  const containerPadding = embedded ? 'px-5 pb-5 pt-3' : 'p-5';

  // CHẾ ĐỘ 1: Đã có người yêu / vợ / chồng trong gia đình -> Tự động đối chiếu ngay
  if (synastryContext.mode === 'family_couple' && familyPair) {
    const missingMember = !hasCompleteBirthProfile(familyPair.pairA)
      ? familyPair.pairA
      : !hasCompleteBirthProfile(familyPair.pairB)
      ? familyPair.pairB
      : null;

    if (missingMember) {
      return (
        <div
          className={`w-full max-w-4xl mx-auto ${containerPadding} space-y-5 min-w-0 animate-fade-in`}
        >
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-400" />
            <h1 className="text-lg font-bold text-white">
              Duyên Phận — Đối Chiếu Trong Gia Đình
            </h1>
          </div>

          <div className="card border-amber-500/35 text-center py-8 space-y-3">
            <div className="text-3xl">{missingMember.avatar}</div>
            <h2 className="text-base font-bold text-amber-300">
              Cần bổ sung hồ sơ lá số của {missingMember.name}
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              Để đối chiếu tương hợp Ngũ hành, Mệnh – Phu Thê và Phi Tinh chính xác, hãy nhập Ngày sinh Dương lịch, Giờ sinh và Giới tính cho {missingMember.name}.
            </p>
            {onRequestMemberBirthProfile && (
              <button
                type="button"
                onClick={() => onRequestMemberBirthProfile(missingMember, 'Duyên Phận')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all focus-ring"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Bổ sung hồ sơ lá số cho {missingMember.name}</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`w-full max-w-6xl mx-auto ${containerPadding} space-y-5 min-w-0 animate-fade-in`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-400" />
            <h1 className="text-lg font-bold text-white">
              Duyên Phận — Đối Chiếu Trong Gia Đình
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/15 text-rose-200 border border-rose-500/35">
            <Users className="w-3.5 h-3.5 text-rose-400" />
            <span>Tự động đối chiếu ({authSession.familyName})</span>
          </span>
        </div>

        <SynastryReportView
          personA={familyPair.pairA}
          personB={familyPair.pairB}
          result={familyPair.result}
          onBackToChart={onBackToChart}
        />
      </div>
    );
  }

  // CHẾ ĐỘ 2: Chưa có người yêu / vợ / chồng trong gia đình -> Nhập thông tin đối tượng
  return (
    <div
      className={`w-full max-w-6xl mx-auto ${containerPadding} space-y-5 min-w-0 animate-fade-in`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-400" />
          <h1 className="text-lg font-bold text-white">
            Duyên Phận — Nhập Đối Tượng So Sánh
          </h1>
        </div>
        <span className="text-xs text-slate-400">
          Chưa có người yêu / vợ trong gia đình • Tự do nhập đối tượng để chấm điểm
        </span>
      </div>

      {/* Khối nhập đối tượng + Hồ sơ bản thân + Lịch sử gần đây */}
      <div className="card border-rose-500/25 space-y-4">
        {/* Thông tin bản thân đang đối chiếu */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl shrink-0">{selfMember.avatar}</span>
            <div className="min-w-0">
              <p className="text-xs text-slate-400">Hồ sơ của bạn</p>
              <p className="text-sm font-bold text-amber-300 truncate">
                {selfMember.name}{' '}
                <span className="text-xs font-normal text-slate-400 num-tabular">
                  ({selfMember.gender === '男' ? 'Nam' : 'Nữ'} • {selfMember.solarBirthDate} •{' '}
                  {hourLabelOf(selfMember.birthTimeIndex)})
                </span>
              </p>
            </div>
          </div>
          {onBackToChart && (
            <button
              type="button"
              onClick={onBackToChart}
              className="text-xs text-amber-300 hover:text-amber-200 underline focus-ring"
            >
              Xem Tinh Bàn của bạn
            </button>
          )}
        </div>

        {/* Lịch sử đối tượng đã so sánh gần đây */}
        {savedTargets.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>Đã so sánh gần đây ({savedTargets.length}/10)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {savedTargets.map((item) => {
                const isSelected = activeTarget?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border text-xs transition-all ${
                      isSelected
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
                        : 'bg-[#0e1118] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handlePickSavedTarget(item)}
                      className="inline-flex items-center gap-1.5 focus-ring rounded"
                      title={`${item.name} • Sinh ${item.solarBirthDate} • ${hourLabelOf(
                        item.birthTimeIndex
                      )}`}
                    >
                      <span>{item.avatar}</span>
                      <span className="font-semibold">{item.name}</span>
                      {typeof item.lastScore === 'number' && (
                        <span className="num-tabular text-[11px] px-1.5 py-0.2 rounded bg-slate-900/90 text-amber-300 font-bold">
                          {item.lastScore}đ
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSavedTarget(item.id)}
                      className="p-1 rounded text-slate-500 hover:text-red-400 transition-colors"
                      title="Xoá khỏi lịch sử so sánh"
                      aria-label={`Xoá ${item.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Form nhập thông tin đối tượng so sánh */}
        <form onSubmit={handleCompareSubmit} className="space-y-3">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                Tên đối tượng
              </label>
              <input
                type="text"
                value={targetName}
                onChange={(e) => setTargetName(e.target.value)}
                placeholder="VD: Minh Anh"
                className="input-field text-xs py-2"
                required
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                Ngày sinh Dương lịch
              </label>
              <input
                type="text"
                value={targetBirthDate}
                onChange={(e) => setTargetBirthDate(e.target.value)}
                placeholder="dd/mm/yyyy"
                className="input-field text-xs py-2 num-tabular"
                required
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                Giờ sinh Âm lịch
              </label>
              <select
                value={targetBirthHour}
                onChange={(e) => setTargetBirthHour(Number(e.target.value))}
                className="input-field text-xs py-2"
              >
                {BIRTH_HOUR_OPTIONS.map((h) => (
                  <option key={h.index} value={h.index}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                Giới tính &amp; Biểu tượng
              </label>
              <div className="flex gap-1.5">
                <select
                  value={targetGender}
                  onChange={(e) => setTargetGender(e.target.value as '男' | '女')}
                  className="input-field text-xs py-2 flex-1"
                >
                  <option value="女">Nữ (女)</option>
                  <option value="男">Nam (男)</option>
                </select>
                <select
                  value={targetAvatar}
                  onChange={(e) => setTargetAvatar(e.target.value)}
                  className="input-field text-sm py-1.5 w-14 px-1 text-center"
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

          <div className="flex items-center justify-end pt-1">
            <button
              type="submit"
              className="btn-rose px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 focus-ring"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>So Sánh &amp; Chấm Điểm Duyên Phận</span>
            </button>
          </div>
        </form>
      </div>

      {/* Kết quả chấm điểm với đối tượng đã nhập / chọn lại */}
      {activeTarget && customResult ? (
        <SynastryReportView
          personA={selfMember}
          personB={activeTarget}
          result={customResult}
          onBackToChart={onBackToChart}
          extraAction={
            synastryContext.canPromoteToPartner ? (
              <div className="w-full flex flex-col items-center gap-2">
                {!confirmPromote ? (
                  <button
                    type="button"
                    onClick={() => setConfirmPromote(true)}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-ring"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      Thêm {activeTarget.name} làm Người yêu / Vợ vào Gia đình
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="text-slate-300">
                      Lưu <strong className="text-rose-300">{activeTarget.name}</strong> (
                      {activeTarget.solarBirthDate}) làm bạn đời trong Gia đình?
                    </span>
                    <button
                      type="button"
                      disabled={promoting}
                      onClick={() => void handlePromoteToPartner()}
                      className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50 focus-ring"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{promoting ? 'Đang lưu...' : 'Xác nhận lưu'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={promoting}
                      onClick={() => setConfirmPromote(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 focus-ring"
                    >
                      Huỷ
                    </button>
                  </div>
                )}

                {promoteFeedback && (
                  <p
                    className={`text-xs ${
                      promoteFeedback.ok ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {promoteFeedback.text}
                  </p>
                )}
              </div>
            ) : undefined
          }
        />
      ) : !hasCompleteBirthProfile(selfMember) ? (
        <div className="card border-amber-500/35 text-center py-8 space-y-3">
          <div className="text-3xl">{selfMember.avatar}</div>
          <h2 className="text-base font-bold text-amber-300">
            Cần bổ sung hồ sơ lá số của bạn để chấm điểm Duyên Phận
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Nhập Ngày sinh Dương lịch, Giờ sinh Âm lịch và Giới tính của bạn trước khi đối chiếu với đối tượng so sánh.
          </p>
          {onRequestMemberBirthProfile && (
            <button
              type="button"
              onClick={() => onRequestMemberBirthProfile(selfMember, 'Duyên Phận')}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all focus-ring"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Bổ sung hồ sơ lá số ngay</span>
            </button>
          )}
        </div>
      ) : (
        /* Khi chưa chọn/nhập đối tượng nào: Hiển thị góc nhìn tình duyên cá nhân */
        singleView && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
              <div className="card">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Ngũ Hành Cục</h3>
                </div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  <span className="badge-gold">{singleView.fiveElement}</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Bản mệnh của {selfMember.name} thuộc hành{' '}
                  <strong>{singleView.element}</strong> ({singleView.fiveElement}), Mệnh chủ{' '}
                  <strong>{singleView.soul}</strong>, Thân chủ{' '}
                  <strong>{singleView.body}</strong>.
                </p>
              </div>

              <div className="card">
                <div className="flex items-center gap-2 mb-3">
                  <ArrowRightLeft className="w-4 h-4 text-rose-400" />
                  <h3 className="text-base font-bold text-white">
                    Cung {singleView.phuThePalaceName}{' '}
                    {singleView.phuTheGanZhi && `(${singleView.phuTheGanZhi})`}
                  </h3>
                </div>
                <ul className="space-y-1.5">
                  {singleView.phuTheHighlights.map((h, i) => (
                    <li
                      key={i}
                      className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5"
                    >
                      <span className="text-rose-400 mt-0.5">•</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card">
                <div className="flex items-center gap-2 mb-3">
                  <Orbit className="w-4 h-4 text-sky-400" />
                  <h3 className="text-base font-bold text-white">Tứ Hóa Bản Mệnh</h3>
                </div>
                <ul className="space-y-1.5">
                  {singleView.mutagenHighlights.map((h, i) => (
                    <li
                      key={i}
                      className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5"
                    >
                      <span className="text-sky-400 mt-0.5">•</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {singleView.loveSummary.length > 0 && (
              <div className="card border-rose-500/20">
                <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
                  <span>Luận Giải Tình Cảm Của {selfMember.name}</span>
                </h3>
                <div className="space-y-1.5">
                  {singleView.loveSummary.map((line, i) => (
                    <p key={i} className="text-sm text-slate-300 leading-relaxed">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};

export default Tab2_CoupleSynastry;
