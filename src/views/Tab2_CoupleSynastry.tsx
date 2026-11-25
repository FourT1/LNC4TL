import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Heart,
  Orbit,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AuthSession,
  FamilyMember,
  PersonId,
  SavedSynastryTarget,
  SynastryPersonInput,
} from '../core/types';
import {
  hasCompleteBirthProfile,
  normalizeSolarBirthDate,
  validateSolarBirthDate,
} from '../core/auth';
import {
  analyzeSingleProfileSynastry,
  analyzeSynastryPair,
  resolveFamilySynastryContext,
} from '../core/synastry_engine';
import {
  deleteSynastryTarget,
  getSavedSynastryTargets,
  saveSynastryTarget,
} from '../data/synastry_targets_store';
import { upsertFamilyMemberInDb } from '../data/db';
import SynastryResultBoard from '../components/synastry/SynastryResultBoard';
import SynastryCustomTargetPanel from '../components/synastry/SynastryCustomTargetPanel';

interface Tab2Props {
  selectedPeople: PersonId[];
  authSession: AuthSession;
  familyMembers: FamilyMember[];
  onMembersChanged: (members: FamilyMember[]) => void;
  onRequestMemberBirthProfile?: (member: FamilyMember, featureName: string) => void;
  embedded?: boolean;
  onBackToChart?: () => void;
}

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
      return analyzeSingleProfileSynastry(selfMember, selfMember.slotKey === 'L' ? 'L' : 'T');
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
      setFormError(
        'Ngày sinh Dương lịch chưa hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 15/08/2001).'
      );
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
    const nextList = deleteSynastryTarget(authSession.familyId, authSession.memberId, targetId);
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

  // CHẾ ĐỘ 1: Đã có người yêu / vợ / chồng trong gia đình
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
            <h1 className="text-lg font-bold text-white">Duyên Phận — Đối Chiếu Trong Gia Đình</h1>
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
            <h1 className="text-lg font-bold text-white">Duyên Phận — Đối Chiếu Trong Gia Đình</h1>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/15 text-rose-200 border border-rose-500/35">
            <Users className="w-3.5 h-3.5 text-rose-400" />
            <span>Tự động đối chiếu ({authSession.familyName})</span>
          </span>
        </div>

        <SynastryResultBoard
          personA={familyPair.pairA}
          personB={familyPair.pairB}
          result={familyPair.result}
          onBackToChart={onBackToChart}
        />
      </div>
    );
  }

  // CHẾ ĐỘ 2: Chưa có người yêu / vợ / chồng trong gia đình
  return (
    <div
      className={`w-full max-w-6xl mx-auto ${containerPadding} space-y-5 min-w-0 animate-fade-in`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-400" />
          <h1 className="text-lg font-bold text-white">Duyên Phận — Nhập Đối Tượng So Sánh</h1>
        </div>
        <span className="text-xs text-slate-400">
          Chưa có người yêu / vợ trong gia đình • Tự do nhập đối tượng để chấm điểm
        </span>
      </div>

      <SynastryCustomTargetPanel
        selfMember={selfMember}
        savedTargets={savedTargets}
        activeTarget={activeTarget}
        targetName={targetName}
        onTargetNameChange={setTargetName}
        targetBirthDate={targetBirthDate}
        onTargetBirthDateChange={setTargetBirthDate}
        targetBirthHour={targetBirthHour}
        onTargetBirthHourChange={setTargetBirthHour}
        targetGender={targetGender}
        onTargetGenderChange={setTargetGender}
        targetAvatar={targetAvatar}
        onTargetAvatarChange={setTargetAvatar}
        formError={formError}
        onSubmit={handleCompareSubmit}
        onPickSavedTarget={handlePickSavedTarget}
        onRemoveSavedTarget={handleRemoveSavedTarget}
        onBackToChart={onBackToChart}
      />

      {activeTarget && customResult ? (
        <SynastryResultBoard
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
                    <span>Thêm {activeTarget.name} làm Người yêu / Vợ vào Gia đình</span>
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
                  <p className={`text-xs ${promoteFeedback.ok ? 'text-emerald-400' : 'text-red-400'}`}>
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
                  <strong>{singleView.soul}</strong>, Thân chủ <strong>{singleView.body}</strong>.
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
                    <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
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
                    <li key={i} className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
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
