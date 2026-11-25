import React from 'react';
import { AlertCircle, Heart, History, Trash2 } from 'lucide-react';
import type { FamilyMember, SavedSynastryTarget } from '../../core/types';
import { BIRTH_HOUR_OPTIONS } from '../../core/auth';
import AvatarPicker from '../shared/AvatarPicker';

const hourLabelOf = (index: number): string =>
  BIRTH_HOUR_OPTIONS.find((h) => h.index === index)?.label || `Giờ #${index}`;

interface SynastryCustomTargetPanelProps {
  selfMember: FamilyMember;
  savedTargets: SavedSynastryTarget[];
  activeTarget: SavedSynastryTarget | null;
  targetName: string;
  onTargetNameChange: (val: string) => void;
  targetBirthDate: string;
  onTargetBirthDateChange: (val: string) => void;
  targetBirthHour: number;
  onTargetBirthHourChange: (val: number) => void;
  targetGender: '男' | '女';
  onTargetGenderChange: (val: '男' | '女') => void;
  targetAvatar: string;
  onTargetAvatarChange: (val: string) => void;
  formError: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onPickSavedTarget: (item: SavedSynastryTarget) => void;
  onRemoveSavedTarget: (targetId: string) => void;
  onBackToChart?: () => void;
}

/**
 * Khối hồ sơ bản thân, lịch sử đối tượng so sánh gần đây và form nhập đối tượng Duyên Phận.
 */
const SynastryCustomTargetPanel: React.FC<SynastryCustomTargetPanelProps> = ({
  selfMember,
  savedTargets,
  activeTarget,
  targetName,
  onTargetNameChange,
  targetBirthDate,
  onTargetBirthDateChange,
  targetBirthHour,
  onTargetBirthHourChange,
  targetGender,
  onTargetGenderChange,
  targetAvatar,
  onTargetAvatarChange,
  formError,
  onSubmit,
  onPickSavedTarget,
  onRemoveSavedTarget,
  onBackToChart,
}) => {
  return (
    <div className="card border-rose-500/25 space-y-4">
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
                    onClick={() => onPickSavedTarget(item)}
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
                    onClick={() => onRemoveSavedTarget(item.id)}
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

      <form onSubmit={onSubmit} className="space-y-3">
        {formError && (
          <div className="px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-1">
            <label className="block text-[11px] text-slate-400 mb-1">Tên đối tượng</label>
            <input
              type="text"
              value={targetName}
              onChange={(e) => onTargetNameChange(e.target.value)}
              placeholder="VD: Minh Anh"
              className="input-field text-xs py-2"
              required
            />
          </div>

          <div className="lg:col-span-1">
            <label className="block text-[11px] text-slate-400 mb-1">Ngày sinh Dương lịch</label>
            <input
              type="text"
              value={targetBirthDate}
              onChange={(e) => onTargetBirthDateChange(e.target.value)}
              placeholder="dd/mm/yyyy"
              className="input-field text-xs py-2 num-tabular"
              required
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Giờ sinh Âm lịch</label>
            <select
              value={targetBirthHour}
              onChange={(e) => onTargetBirthHourChange(Number(e.target.value))}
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
                onChange={(e) => onTargetGenderChange(e.target.value as '男' | '女')}
                className="input-field text-xs py-2 flex-1"
              >
                <option value="女">Nữ (女)</option>
                <option value="男">Nam (男)</option>
              </select>
              <AvatarPicker
                value={targetAvatar}
                onChange={onTargetAvatarChange}
                className="input-field text-sm py-1.5 w-14 px-1 text-center"
              />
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
  );
};

export default SynastryCustomTargetPanel;
