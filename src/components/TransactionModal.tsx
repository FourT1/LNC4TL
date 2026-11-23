import React, { useState, useEffect, useMemo } from 'react';
import { X, Wallet, Coins, TrendingUp, TrendingDown } from 'lucide-react';
import type { PersonId, TransactionType, TransactionRecord } from '../core/types';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  resolveTransactionType,
  formatVnd,
  parseGoldSellPricePerChi,
} from '../core/expense_engine';
import { getLunarDateInfo } from '../core/calendar_engine';
import { getMorningBriefing } from '../data/morning_news';
import profilesData from '../data/profiles.json';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tx: Omit<TransactionRecord, 'id'> & { id?: string }) => Promise<void>;
  defaultDate: string; // 'YYYY-MM-DD'
  defaultPerson: PersonId;
  defaultType?: TransactionType;
  isSoloAccount?: boolean;
  existingTransaction?: TransactionRecord | null;
}

const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  defaultDate,
  defaultPerson,
  defaultType = 'expense',
  isSoloAccount = false,
  existingTransaction,
}) => {
  const [txType, setTxType] = useState<TransactionType>(defaultType);
  const [personId, setPersonId] = useState<PersonId>(defaultPerson);
  const [solarDate, setSolarDate] = useState<string>(defaultDate);
  const [categoryId, setCategoryId] = useState<string>('food');
  const [amountStr, setAmountStr] = useState<string>('');
  const [goldChiStr, setGoldChiStr] = useState<string>('1');
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const briefing = useMemo(() => getMorningBriefing(new Date()), []);
  const goldPricePerChi = useMemo(
    () => parseGoldSellPricePerChi(briefing.gold9999.sellPrice),
    [briefing]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (existingTransaction) {
      const resolvedType = resolveTransactionType(existingTransaction);
      setTxType(resolvedType);
      setPersonId(existingTransaction.personId);
      setSolarDate(existingTransaction.solarDate);
      setCategoryId(existingTransaction.categoryId);
      setAmountStr(String(existingTransaction.amount || ''));
      setGoldChiStr(
        existingTransaction.goldChi > 0 ? String(existingTransaction.goldChi) : '1'
      );
      setNote(existingTransaction.note || '');
    } else {
      setTxType(defaultType);
      setPersonId(defaultPerson);
      setSolarDate(defaultDate);
      setCategoryId(
        defaultType === 'income'
          ? defaultPerson === 'L'
            ? 'business'
            : 'salary'
          : 'food'
      );
      setAmountStr('');
      setGoldChiStr('1');
      setNote('');
    }
  }, [isOpen, existingTransaction, defaultDate, defaultPerson, defaultType]);

  // Tính ngày âm lịch tương ứng để hiển thị dưới ô chọn ngày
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

  const activeCategoryPool =
    txType === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;

  const handleSwitchType = (newType: TransactionType) => {
    setTxType(newType);
    if (newType === 'income') {
      setCategoryId(personId === 'L' ? 'business' : 'salary');
    } else {
      setCategoryId('food');
    }
  };

  // Khi chọn danh mục vàng 9999 hoặc đổi số chỉ vàng, gợi ý số tiền tương ứng nếu chưa nhập
  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    if (newCatId === 'gold' && !amountStr) {
      const chi = parseFloat(goldChiStr) || 1;
      setAmountStr(String(Math.round(chi * goldPricePerChi)));
    }
  };

  const handleGoldChiChange = (val: string) => {
    setGoldChiStr(val);
    const chi = parseFloat(val);
    if (!Number.isNaN(chi) && chi > 0) {
      setAmountStr(String(Math.round(chi * goldPricePerChi)));
    }
  };

  if (!isOpen) return null;

  const numericAmount = Math.max(
    0,
    Math.round(Number(amountStr.replace(/[^\d]/g, '')) || 0)
  );
  const numericGoldChi =
    txType === 'expense' && categoryId === 'gold'
      ? Math.max(0, parseFloat(goldChiStr) || 0)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      setErrorMsg('Vui lòng nhập số tiền hợp lệ lớn hơn 0.');
      return;
    }
    if (txType === 'expense' && categoryId === 'gold' && numericGoldChi <= 0) {
      setErrorMsg('Vui lòng nhập số chỉ vàng 9999 tích lũy lớn hơn 0.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const fallbackCatName =
        activeCategoryPool.find((c) => c.id === categoryId)?.name ??
        (txType === 'income' ? 'Nguồn thu' : 'Chi tiêu');

      await onSave({
        id: existingTransaction?.id,
        solarDate,
        personId,
        type: txType,
        categoryId,
        amount: numericAmount,
        goldChi: numericGoldChi,
        note:
          note.trim() ||
          (txType === 'expense' && categoryId === 'gold'
            ? `Mua ${numericGoldChi} chỉ vàng nhẫn 9999`
            : fallbackCatName),
        createdAt: existingTransaction?.createdAt,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950/60 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                txType === 'income'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  : 'bg-rose-500/20 border-rose-500/40 text-rose-400'
              }`}
            >
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {existingTransaction
                  ? 'Chỉnh Sửa Giao Dịch'
                  : txType === 'income'
                  ? 'Thêm Nguồn Thu Nhập Mới'
                  : 'Thêm Khoản Chi Tiêu Mới'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Ghi nhận vào cơ sở dữ liệu &amp; đồng bộ Google Drive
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Chuyển đổi Loại Giao Dịch: Nguồn Thu (+) vs Khoản Chi (-) */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => handleSwitchType('income')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                txType === 'income'
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Nguồn Thu (+)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchType('expense')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                txType === 'expense'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              Khoản Chi (-)
            </button>
          </div>

          {/* Người phát sinh (ẩn với tài khoản cá nhân) */}
          {!isSoloAccount && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                {txType === 'income'
                  ? 'Người nhận nguồn thu / Ví ghi nhận'
                  : 'Người chi tiêu / Ví ghi nhận'}
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPersonId('T')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 ${
                    personId === 'T'
                      ? 'bg-sky-500/20 text-sky-300 border-sky-400 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span>{profilesData.T.avatar}</span>
                  <span>Ví của {profilesData.T.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPersonId('L')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 ${
                    personId === 'L'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span>{profilesData.L.avatar}</span>
                  <span>Ví của {profilesData.L.name}</span>
                </button>
              </div>
            </div>
          )}

          {/* Ngày giao dịch & Số tiền */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Ngày giao dịch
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
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Số tiền (VNĐ)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder={txType === 'income' ? 'Ví dụ: 20000000' : 'Ví dụ: 250000'}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value.replace(/[^\d]/g, ''))}
                className={`input-field text-xs py-2 font-bold ${
                  txType === 'income' ? 'text-emerald-300' : 'text-amber-300'
                }`}
              />
            </div>
          </div>

          {/* Hiển thị ngày âm lịch & preview số tiền */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
            {lunarText && <span className="text-slate-400">🌙 {lunarText}</span>}
            {numericAmount > 0 && (
              <span
                className={`font-semibold ${
                  txType === 'income' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {txType === 'income' ? '+ ' : '- '}
                {formatVnd(numericAmount)}
              </span>
            )}
          </div>

          {/* Danh mục thu / chi */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              {txType === 'income' ? 'Danh mục nguồn thu' : 'Danh mục khoản chi'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {activeCategoryPool.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`p-2 rounded-xl border text-left transition-all flex items-center gap-1.5 ${
                      active
                        ? txType === 'income'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                          : 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-sm shrink-0">{cat.icon}</span>
                    <span className="text-[11px] truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ô nhập số chỉ vàng nếu chọn danh mục Mua Vàng 9999 */}
          {txType === 'expense' && categoryId === 'gold' && (
            <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" />
                  Số chỉ Vàng Nhẫn 9999 mua tích lũy
                </label>
                <span className="text-[11px] text-amber-400/80">
                  Giá 07:00: {formatVnd(goldPricePerChi)}/chỉ
                </span>
              </div>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={goldChiStr}
                onChange={(e) => handleGoldChiChange(e.target.value)}
                placeholder="Ví dụ: 1.0"
                className="input-field text-xs py-2 text-amber-300 font-bold"
              />
              <p className="text-[11px] text-slate-400">
                💡 Hệ thống tự động cộng số chỉ vàng này vào kho tích sản và định giá lại mỗi 07:00 sáng.
              </p>
            </div>
          )}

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
                txType === 'income'
                  ? 'Ví dụ: Nhận lương tháng 10, Thưởng dự án AI, Doanh thu bán hàng...'
                  : 'Ví dụ: Ăn tối cuối tuần, Mua 1 chỉ vàng DOJI, Gia hạn server...'
              }
              className="input-field text-xs py-2"
            />
          </div>

          {/* Footer buttons */}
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
              disabled={saving}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 shadow-md ${
                txType === 'income'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
              }`}
            >
              {saving
                ? 'Đang lưu...'
                : existingTransaction
                ? 'Cập Nhật'
                : txType === 'income'
                ? 'Lưu Nguồn Thu'
                : 'Lưu Khoản Chi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;
