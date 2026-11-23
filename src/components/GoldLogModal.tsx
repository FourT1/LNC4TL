import React, { useState, useEffect, useMemo } from 'react';
import { X, Coins, TrendingUp, TrendingDown } from 'lucide-react';
import type { GoldLogEntry } from '../core/types';
import { DEFAULT_GOLD_BRANDS } from '../core/expense_engine';
import { getLunarDateInfo } from '../core/calendar_engine';

interface GoldLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (entry: Omit<GoldLogEntry, 'id'>) => Promise<void>;
  defaultDate: string;
  defaultAction?: 'buy' | 'sell';
  isSoloAccount?: boolean;
  ownerName?: string;
}

export const GoldLogModal: React.FC<GoldLogModalProps> = ({
  isOpen,
  onClose,
  onSave,
  defaultDate,
  defaultAction = 'buy',
  isSoloAccount = false,
  ownerName,
}) => {
  const [action, setAction] = useState<'buy' | 'sell'>(defaultAction);
  const [solarDate, setSolarDate] = useState<string>(defaultDate);
  const [goldChiStr, setGoldChiStr] = useState<string>('1.0');
  const [brand, setBrand] = useState<string>(DEFAULT_GOLD_BRANDS[0]);
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAction(defaultAction);
      setSolarDate(defaultDate);
      setGoldChiStr('1.0');
      setBrand(DEFAULT_GOLD_BRANDS[0]);
      setNote('');
      setErrorMsg(null);
    }
  }, [isOpen, defaultAction, defaultDate]);

  const lunarText = useMemo(() => {
    const parts = solarDate.split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return '';
    try {
      const info = getLunarDateInfo(parts[0], parts[1], parts[2]);
      return `${info.lunarDayName} ${info.lunarMonthName} năm ${info.yearCanChi} (Ngày ${info.dayCanChi})`;
    } catch {
      return '';
    }
  }, [solarDate]);

  if (!isOpen) return null;

  const isBuy = action === 'buy';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const goldChi = parseFloat(goldChiStr.replace(/,/g, '.'));
    if (Number.isNaN(goldChi) || goldChi <= 0) {
      setErrorMsg('Vui lòng nhập số lượng chỉ vàng lớn hơn 0.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        solarDate,
        action,
        goldChi: Math.round(goldChi * 100) / 100,
        brand: brand.trim() || DEFAULT_GOLD_BRANDS[0],
        note:
          note.trim() ||
          (isBuy
            ? `Mua tích sản ${goldChi} chỉ (${brand})`
            : `Bán ra ${goldChi} chỉ (${brand})`),
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-amber-950/60 via-slate-950 to-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {isSoloAccount
                  ? isBuy
                    ? 'Nhập Vàng Mua Vào Kho Cá Nhân'
                    : 'Ghi Nhận Bán Vàng Từ Kho Cá Nhân'
                  : isBuy
                  ? 'Nhập Vàng Mua Vào Kho Dự Trữ Chung'
                  : 'Ghi Nhận Bán Vàng Từ Kho Dự Trữ Chung'}
              </h3>
              <p className="text-[11px] text-amber-300/80">
                {isSoloAccount
                  ? `Kho vàng tích lũy cá nhân của ${ownerName || 'bạn'} • Theo dõi số chỉ tích sản`
                  : 'Kho vàng dự trữ chung của T & L • Theo dõi số chỉ tích sản'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Chuyển đổi Mua vào (+) / Bán ra (-) */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Hành động giao dịch vàng
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setAction('buy')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  isBuy
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Mua Vào (+ Chỉ)
              </button>
              <button
                type="button"
                onClick={() => setAction('sell')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  !isBuy
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                Bán Ra (- Chỉ)
              </button>
            </div>
          </div>

          {/* Ngày giao dịch & Số lượng chỉ vàng */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Ngày {isBuy ? 'mua vào' : 'bán ra'}
              </label>
              <input
                type="date"
                required
                value={solarDate}
                onChange={(e) => setSolarDate(e.target.value)}
                className="input-field text-xs py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-300 mb-1">
                Số lượng Vàng (Chỉ)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.05"
                required
                value={goldChiStr}
                onChange={(e) => setGoldChiStr(e.target.value)}
                placeholder="VD: 1.0 hoặc 2.5"
                className="input-field text-xs py-2 font-extrabold text-amber-300"
                autoFocus
              />
            </div>
          </div>

          {lunarText && (
            <div className="text-[11px] text-slate-400 px-1">🌙 {lunarText}</div>
          )}

          {/* Thương hiệu vàng */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Thương hiệu / Loại vàng
            </label>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="input-field text-xs py-2 text-amber-200 font-semibold"
            >
              {DEFAULT_GOLD_BRANDS.map((b) => (
                <option key={b} value={b} className="bg-slate-900 text-slate-100">
                  🪙 {b}
                </option>
              ))}
            </select>
          </div>

          {/* Ghi chú */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Ghi chú chi tiết
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isBuy
                  ? 'Ví dụ: Mua tích sản tháng 10, tiệm Bảo Tín Minh Châu...'
                  : 'Ví dụ: Bán chốt lời / chuyển đổi mục đích...'
              }
              className="input-field text-xs py-2"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 shadow-md ${
                isBuy
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                  : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
              }`}
            >
              {isSaving
                ? 'Đang lưu...'
                : isBuy
                ? '+ Lưu Nhập Kho Vàng'
                : '- Lưu Xuất Kho Vàng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GoldLogModal;
