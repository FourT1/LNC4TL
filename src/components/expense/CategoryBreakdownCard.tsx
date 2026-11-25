import React from 'react';
import { Plus, TrendingDown, TrendingUp } from 'lucide-react';
import type { CategoryStatItem } from '../../core/types';
import { formatVnd } from '../../core/expense_engine';
import profilesData from '../../data/profiles.json';

interface CategoryBreakdownCardProps {
  kind: 'income' | 'expense';
  categories: CategoryStatItem[];
  totalAmount: number;
  activeLabel: string;
  monthTitle: string;
  loading: boolean;
  isSoloAccount: boolean;
  onAddFirst: () => void;
}

/**
 * Thẻ phân tích cơ cấu hạng mục Thu / Chi (tái sử dụng chung cho cả 2 cột Cơ cấu Nguồn Thu và Khoản Chi).
 */
const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  kind,
  categories,
  totalAmount,
  activeLabel,
  monthTitle,
  loading,
  isSoloAccount,
  onAddFirst,
}) => {
  const isIncome = kind === 'income';
  const sign = isIncome ? '+ ' : '- ';
  const cardBorder = isIncome ? 'border-emerald-500/25' : 'border-rose-500/25';
  const headingColor = isIncome ? 'text-emerald-400' : 'text-rose-400';
  const amountColor = isIncome ? 'text-emerald-300' : 'text-rose-300';
  const titleText = isIncome ? 'Cơ Cấu Nguồn Thu' : 'Cơ Cấu Khoản Chi';
  const descPrefix = isIncome
    ? 'Phân tích các nguồn thu nhập của'
    : 'Phân tích các hạng mục chi tiêu của';
  const emptyText = isIncome
    ? `Chưa có khoản thu nhập nào được ghi nhận trong ${monthTitle}.`
    : `Chưa có khoản chi tiêu nào được ghi nhận trong ${monthTitle}.`;
  const emptyBtnClass = isIncome
    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
    : 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25';
  const emptyBtnLabel = isIncome ? 'Thêm nguồn thu đầu tiên' : 'Thêm khoản chi đầu tiên';

  return (
    <div className={`card flex flex-col justify-between space-y-4 ${cardBorder}`}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2
              className={`text-sm font-bold uppercase tracking-wider ${headingColor} flex items-center gap-2`}
            >
              {isIncome ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              {titleText} — {activeLabel}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isSoloAccount
                ? `${descPrefix} ${profilesData.T.name}`
                : `${descPrefix} ${profilesData.T.name}, ${profilesData.L.name} và cả hai`}
            </p>
          </div>
          <span className={`text-xs font-extrabold ${amountColor}`}>
            {sign}
            {formatVnd(totalAmount)}
          </span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Đang tải dữ liệu...</div>
        ) : categories.length === 0 ? (
          <div className="py-10 text-center space-y-2.5">
            <p className="text-xs text-slate-400">{emptyText}</p>
            <button
              type="button"
              onClick={onAddFirst}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1 ${emptyBtnClass}`}
            >
              <Plus className="w-3.5 h-3.5" /> {emptyBtnLabel}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {categories.map((cat) => (
              <div
                key={cat.categoryId}
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/90 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{cat.icon}</span>
                    <span className="text-xs font-bold text-slate-100">{cat.name}</span>
                    <span className="text-[11px] text-slate-500">({cat.count} lần)</span>
                  </div>
                  <div className="text-right">
                    <span className={`text-xs font-extrabold ${amountColor}`}>
                      {sign}
                      {formatVnd(cat.amount)}
                    </span>
                    <span className="ml-1.5 text-[11px] font-semibold text-slate-400">
                      ({cat.percentage}%)
                    </span>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`${cat.barColorClass} h-full rounded-full transition-all duration-500`}
                    style={{ width: `${Math.max(cat.percentage, 3)}%` }}
                  />
                </div>

                {!isSoloAccount && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sky-300/90">
                        {profilesData.T.avatar} {profilesData.T.name}:{' '}
                        <strong>{formatVnd(cat.amountT)}</strong>
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="text-rose-300/90">
                        {profilesData.L.avatar} {profilesData.L.name}:{' '}
                        <strong>{formatVnd(cat.amountL)}</strong>
                      </span>
                    </div>
                    <span className="text-slate-300">
                      Cả hai: <strong>{formatVnd(cat.amountT + cat.amountL)}</strong>
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CategoryBreakdownCard;
