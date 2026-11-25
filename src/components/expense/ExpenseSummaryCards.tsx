import React from 'react';
import { TrendingUp, TrendingDown, Scale } from 'lucide-react';
import type { ExpenseSummaryResult, GoldReserveSummary } from '../../core/types';
import { formatVnd } from '../../core/expense_engine';
import profilesData from '../../data/profiles.json';

interface ExpenseSummaryCardsProps {
  summary: ExpenseSummaryResult;
  goldReserve: GoldReserveSummary;
  monthTitle: string;
  isSoloAccount: boolean;
}

/**
 * 3 thẻ KPI dòng tiền (Nguồn Thu, Khoản Chi, Tích Lũy Ròng & Kho Vàng) + Thanh đối chiếu tỷ lệ Thu/Chi.
 */
const ExpenseSummaryCards: React.FC<ExpenseSummaryCardsProps> = ({
  summary,
  goldReserve,
  monthTitle,
  isSoloAccount,
}) => {
  const isPositiveNet = summary.netSavings >= 0;
  const savingsBarPct =
    summary.totalIncome > 0 ? Math.max(0, 100 - summary.expenseRatio) : 0;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Thẻ 1: TỔNG NGUỒN THU */}
        <div className="card border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-[#131722] to-[#131722] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              Tổng Nguồn Thu ({monthTitle})
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Thu nhập (+)
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-300 tracking-tight num-tabular">
            + {formatVnd(summary.totalIncome)}
          </div>
          {!isSoloAccount && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-emerald-500/20 num-tabular">
              <span className="text-sky-300 font-medium">
                {profilesData.T.avatar} {profilesData.T.name}: {formatVnd(summary.totalIncomeT)}
              </span>
              <span className="text-rose-300 font-medium">
                {profilesData.L.avatar} {profilesData.L.name}: {formatVnd(summary.totalIncomeL)}
              </span>
            </div>
          )}
        </div>

        {/* Thẻ 2: TỔNG KHOẢN CHI */}
        <div className="card border-rose-500/35 bg-gradient-to-br from-rose-950/25 via-[#131722] to-[#131722] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4" />
              Tổng Khoản Chi ({monthTitle})
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 num-tabular">
              {summary.transactionCount} giao dịch
            </span>
          </div>
          <div className="text-2xl font-extrabold text-rose-300 tracking-tight num-tabular">
            - {formatVnd(summary.totalExpense)}
          </div>
          {!isSoloAccount && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-rose-500/20 num-tabular">
              <span className="text-sky-300 font-medium">
                {profilesData.T.avatar} {profilesData.T.name}: {formatVnd(summary.totalExpenseT)}
              </span>
              <span className="text-rose-300 font-medium">
                {profilesData.L.avatar} {profilesData.L.name}: {formatVnd(summary.totalExpenseL)}
              </span>
            </div>
          )}
        </div>

        {/* Thẻ 3: TÍCH LŨY RÒNG & KHO VÀNG */}
        <div className="card border-amber-500/40 bg-gradient-to-br from-amber-950/25 via-[#131722] to-[#131722] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <Scale className="w-4 h-4" />
              Tích Lũy Ròng (Thu - Chi)
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border num-tabular ${
                summary.totalIncome > 0 && summary.savingsRate >= 0
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {summary.totalIncome > 0 ? `Tiết kiệm ${summary.savingsRate}%` : 'Dòng tiền ròng'}
            </span>
          </div>

          <div
            className={`text-2xl font-extrabold tracking-tight num-tabular ${
              isPositiveNet ? 'text-white' : 'text-rose-400'
            }`}
          >
            {isPositiveNet ? '+ ' : '- '}
            {formatVnd(Math.abs(summary.netSavings))}
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-amber-500/20">
            <span className="text-amber-300/90 font-medium">
              {isSoloAccount ? '🟡 Kho Vàng Cá Nhân:' : '🟡 Kho Vàng Chung:'}
            </span>
            <strong className="text-amber-300 num-tabular">
              {goldReserve.currentReserveChi} Chỉ ({(goldReserve.currentReserveChi / 10).toFixed(2)} Lượng)
            </strong>
          </div>
        </div>
      </div>

      {/* Thanh tương quan dòng tiền */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-200 flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-400" />
            Tương Quan Dòng Tiền ({monthTitle}): Thu Nhập vs Chi Tiêu
          </span>
          <span
            className={`font-semibold ${
              summary.totalIncome === 0 && summary.totalExpense === 0
                ? 'text-slate-400'
                : isPositiveNet
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {summary.totalIncome === 0 && summary.totalExpense === 0
              ? 'Chưa phát sinh dữ liệu trong tháng'
              : isPositiveNet
              ? `Thặng dư tích lũy tốt (+${formatVnd(summary.netSavings)}) ✨`
              : `Chi vượt thu (${formatVnd(summary.netSavings)}) — Cần cân đối lại`}
          </span>
        </div>

        <div className="w-full h-3.5 rounded-full bg-slate-800 p-0.5 flex overflow-hidden">
          {summary.totalIncome === 0 && summary.totalExpense === 0 ? (
            <div className="w-full h-full rounded-full bg-slate-700/40" />
          ) : (
            <>
              <div
                className="bg-gradient-to-r from-rose-500 to-pink-500 h-full transition-all duration-500"
                style={{ width: `${summary.expenseRatio}%` }}
                title={`Đã chi tiêu: ${summary.expenseRatio}%`}
              />
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-500"
                style={{ width: `${savingsBarPct}%` }}
                title={`Tích lũy giữ lại: ${savingsBarPct}%`}
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              Đã chi:{' '}
              <strong className="text-rose-300">
                {formatVnd(summary.totalExpense)} ({summary.expenseRatio}%)
              </strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              Giữ lại tích lũy:{' '}
              <strong className="text-emerald-300">
                {isPositiveNet ? `+ ${formatVnd(summary.netSavings)}` : '0 đ'} ({savingsBarPct}%)
              </strong>
            </span>
          </div>
          <span>
            Tổng nguồn thu chuẩn (100%):{' '}
            <strong className="text-white">{formatVnd(summary.totalIncome)}</strong>
          </span>
        </div>
      </div>
    </>
  );
};

export default ExpenseSummaryCards;
