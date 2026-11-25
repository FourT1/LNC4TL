import React from 'react';
import { Coins, Minus, Plus, TrendingUp } from 'lucide-react';
import type { GoldLogEntry, GoldReserveSummary } from '../../core/types';
import { formatDMY } from '../../core/date_utils';
import profilesData from '../../data/profiles.json';

interface GoldReserveVaultPanelProps {
  goldReserve: GoldReserveSummary;
  goldLogs: GoldLogEntry[];
  isSoloAccount: boolean;
  onOpenGoldPrice?: () => void;
  onOpenGoldModal: (action: 'buy' | 'sell') => void;
}

/**
 * Khu vực Kho Vàng Dự Trữ (Cá nhân / Chung T & L) và Sổ lịch sử Mua vào / Bán ra.
 */
const GoldReserveVaultPanel: React.FC<GoldReserveVaultPanelProps> = ({
  goldReserve,
  goldLogs,
  isSoloAccount,
  onOpenGoldPrice,
  onOpenGoldModal,
}) => {
  return (
    <div className="card border-amber-500/45 bg-gradient-to-br from-amber-950/20 via-slate-900 to-slate-900 space-y-5">
      {/* Header Kho Vàng */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/45 flex items-center justify-center text-amber-300 shadow-inner">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-extrabold text-amber-300 tracking-wide">
                {isSoloAccount ? 'Kho Vàng Tích Lũy Cá Nhân' : 'Kho Vàng Dự Trữ Chung (T & L)'}
              </h2>
              {!isSoloAccount && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40">
                  🤝 Tài sản tích trữ chung của {profilesData.T.name} &amp; {profilesData.L.name}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Theo dõi số lượng chỉ vàng dự trữ thực tế, ngày mua vào, ngày bán ra và thương hiệu vàng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onOpenGoldPrice && (
            <button
              type="button"
              onClick={onOpenGoldPrice}
              title="Mở tab Giá Vàng trực tiếp & biểu đồ"
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1.5 transition-colors focus-ring"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Xem Giá Vàng →</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenGoldModal('buy')}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" />
            Nhập Vàng Mua Vào
          </button>
          <button
            type="button"
            onClick={() => onOpenGoldModal('sell')}
            className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <Minus className="w-4 h-4" />
            Ghi Nhận Bán Vàng
          </button>
        </div>
      </div>

      {/* 3 Ô Chỉ Số Tồn Kho Vàng */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-subtle border-amber-500/35 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isSoloAccount
              ? 'Tổng Vàng Dự Trữ Hiện Có'
              : 'Tổng Vàng Dự Trữ Hiện Có (T & L)'}
          </span>
          <div className="text-2xl font-black text-amber-300 num-tabular">
            {goldReserve.currentReserveChi} Chỉ{' '}
            <span className="text-sm font-bold text-amber-200/80">
              ({(goldReserve.currentReserveChi / 10).toFixed(2)} Lượng / Cây)
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {isSoloAccount
              ? 'Số lượng vàng thực tế đang nắm giữ trong kho cá nhân'
              : 'Số lượng vàng thực tế đang nắm giữ trong kho chung'}
          </p>
        </div>

        <div className="card-subtle border-emerald-500/25 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tổng Đã Mua Vào Tích Lũy
          </span>
          <div className="text-2xl font-black text-emerald-400 num-tabular">
            + {goldReserve.totalBoughtChi} Chỉ
          </div>
          <p className="text-[11px] text-slate-400 num-tabular">
            Qua {goldReserve.buyCount} lần mua vào kho dự trữ
          </p>
        </div>

        <div className="card-subtle border-rose-500/25 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tổng Đã Bán Ra / Chốt Lời
          </span>
          <div className="text-2xl font-black text-rose-400 num-tabular">
            - {goldReserve.totalSoldChi} Chỉ
          </div>
          <p className="text-[11px] text-slate-400 num-tabular">
            {goldReserve.sellCount > 0
              ? isSoloAccount
                ? `Qua ${goldReserve.sellCount} lần xuất bán từ kho cá nhân`
                : `Qua ${goldReserve.sellCount} lần xuất bán từ kho chung`
              : 'Chưa bán ra — Giữ nguyên 100% tích sản'}
          </p>
        </div>
      </div>

      {/* Sổ Theo Dõi Lịch Sử Nhập / Xuất Kho Vàng */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200 flex items-center gap-2">
            {isSoloAccount
              ? '📒 Sổ Theo Dõi Lịch Sử Mua Vào & Bán Ra Kho Vàng Cá Nhân'
              : '📒 Sổ Theo Dõi Lịch Sử Mua Vào & Bán Ra Kho Vàng Chung'}
          </span>
          <span className="text-[11px] text-slate-400">Tổng cộng: {goldLogs.length} bản ghi</span>
        </div>

        {goldLogs.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs text-slate-400">
              {isSoloAccount
                ? 'Kho vàng tích lũy cá nhân chưa có bản ghi nào.'
                : 'Kho vàng dự trữ chung chưa có bản ghi nào.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenGoldModal('buy')}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-colors inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Nhập chỉ vàng đầu tiên
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[290px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900/90 text-[11px] font-bold uppercase text-slate-400 border-b border-slate-800">
                  <th className="py-2.5 px-4">Ngày Giao Dịch</th>
                  <th className="py-2.5 px-4">Hành Động</th>
                  <th className="py-2.5 px-4">Số Lượng Chỉ</th>
                  <th className="py-2.5 px-4">Thương Hiệu Vàng</th>
                  <th className="py-2.5 px-4">Ghi Chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {goldLogs.map((log) => {
                  const isBuy = log.action === 'buy';
                  return (
                    <tr key={log.id} className="hover:bg-slate-900/50 transition-colors">
                      <td className="py-2.5 px-4 font-semibold text-slate-200 whitespace-nowrap num-tabular">
                        📅 {formatDMY(log.solarDate)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                            isBuy
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                          }`}
                        >
                          {isBuy ? '🟢 Mua Vào (+)' : '🔴 Bán Ra (-)'}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-4 font-extrabold whitespace-nowrap num-tabular ${
                          isBuy ? 'text-amber-300' : 'text-rose-300'
                        }`}
                      >
                        {isBuy ? '+ ' : '- '}
                        {log.goldChi} chỉ
                      </td>
                      <td className="py-2.5 px-4 text-slate-200 font-medium whitespace-nowrap">
                        🪙 {log.brand}
                      </td>
                      <td className="py-2.5 px-4 text-slate-400">{log.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default GoldReserveVaultPanel;
