import React, { useState, useEffect } from 'react';
import { X, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { FamilyMember } from '../core/types';
import { validateSolarBirthDate } from '../core/auth';
import { upsertFamilyMemberInDb } from '../data/db';
import ModalShell from './shared/ModalShell';
import BirthProfileFields from './shared/BirthProfileFields';

interface BirthProfileRequiredModalProps {
  isOpen: boolean;
  featureName: string;
  targetMember: FamilyMember | null;
  familyId: string;
  onClose: () => void;
  onSaved: (updatedMembers: FamilyMember[]) => void;
}

/**
 * Popup yêu cầu nhập Hồ sơ Lá Số (Ngày sinh Dương lịch, Giờ sinh Âm lịch, Giới tính)
 * khi tài khoản mới chưa nhập hồ sơ lá số muốn dùng các tính năng Tử Vi / Trạch Nhật / Duyên Phận.
 */
const BirthProfileRequiredModal: React.FC<BirthProfileRequiredModalProps> = ({
  isOpen,
  featureName,
  targetMember,
  familyId,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [solarBirthDate, setSolarBirthDate] = useState('');
  const [birthTimeIndex, setBirthTimeIndex] = useState<number>(6);
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !targetMember) return;
    setName(targetMember.name || '');
    setSolarBirthDate(targetMember.solarBirthDate || '');
    setBirthTimeIndex(
      typeof targetMember.birthTimeIndex === 'number' ? targetMember.birthTimeIndex : 6
    );
    setGender(targetMember.gender === '女' ? '女' : '男');
    setErrorMsg(null);
  }, [isOpen, targetMember]);

  if (!isOpen || !targetMember) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Vui lòng nhập tên hiển thị.');
      return;
    }
    if (!validateSolarBirthDate(solarBirthDate)) {
      setErrorMsg('Ngày sinh Dương lịch không hợp lệ (định dạng chuẩn: dd/mm/yyyy, VD: 05/01/2000).');
      return;
    }

    setBusy(true);
    try {
      const updated = await upsertFamilyMemberInDb({
        familyId,
        memberId: targetMember.id,
        name: cleanName,
        gender,
        solarBirthDate,
        birthTimeIndex,
        avatar: targetMember.avatar || '🐉',
        role: targetMember.role,
        slotKey: targetMember.slotKey === 'L' ? 'L' : 'T',
        requireBirthDate: true,
      });
      onSaved(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-md"
      panelClassName="rounded-2xl bg-slate-900 border border-amber-500/40 shadow-2xl overflow-hidden animate-palette-in"
    >
        <div className="px-5 py-4 bg-gradient-to-r from-amber-950/55 via-slate-900 to-rose-950/35 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Nhập Hồ Sơ Lá Số Để Dùng {featureName}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {targetMember.avatar} Hồ sơ: {targetMember.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
            Tính năng <strong className="text-amber-300">{featureName}</strong> cần Ngày sinh Dương lịch, Giờ sinh Âm lịch và Giới tính để an sao Tử Vi chính xác.
          </p>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1">Tên hiển thị</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên trên lá số"
              className="input-field text-sm"
              required
            />
          </div>

          <BirthProfileFields
            birthDate={solarBirthDate}
            onBirthDateChange={setSolarBirthDate}
            birthTimeIndex={birthTimeIndex}
            onBirthTimeIndexChange={setBirthTimeIndex}
            gender={gender}
            onGenderChange={setGender}
            requiredBirthDate
            autoFocusBirthDate
            layout="stacked"
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors focus-ring"
            >
              Để sau
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all disabled:opacity-50 focus-ring"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{busy ? 'Đang lưu...' : 'Lưu Hồ Sơ Lá Số & Tiếp Tục'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};

export default BirthProfileRequiredModal;
