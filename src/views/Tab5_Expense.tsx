import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Cloud,
  RefreshCw,
  FolderOpen,
  Pencil,
  Trash2,
  TrendingUp,
  TrendingDown,
  Scale,
  History,
  AlertTriangle,
  ExternalLink,
  X,
  Coins,
} from 'lucide-react';
import type {
  PersonId,
  TransactionType,
  TransactionRecord,
  CloudSyncConfig,
  GoldLogEntry,
} from '../core/types';
import {
  calculateExpenseSummary,
  calculateGoldReserveSummary,
  filterTransactionsBySelectedPeople,
  resolveTransactionType,
  formatVnd,
  getCategoryById,
  getDailyFinancialAstrologyAdvice,
} from '../core/expense_engine';
import {
  getAllTransactions,
  getTransactionsByMonth,
  upsertTransaction,
  deleteTransaction,
  getGoldVaultLogs,
  addGoldVaultLog,
  getCloudSyncConfig,
  setCloudSyncFolderOrUrl,
  pickCloudSyncFolder,
  syncExpensesWithCloud,
  openExternalUrl,
  DEFAULT_GOOGLE_DRIVE_URL,
  GOOGLE_DRIVE_FOLDER_BROWSER_URL,
  isAppsScriptUrl,
  isGoogleDriveFolderWebUrl,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  getDeviceOwner,
} from '../data/db';
import { getMorningBriefing } from '../data/morning_news';
import profilesData from '../data/profiles.json';
import TransactionModal from '../components/TransactionModal';
import GoldLogModal from '../components/GoldLogModal';

interface Tab5Props {
  selectedPeople: PersonId[];
  selectedDate: Date;
}

const formatDisplayDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
};

const toIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const Tab5_Expense: React.FC<Tab5Props> = ({ selectedPeople, selectedDate }) => {
  const [viewYear, setViewYear] = useState<number>(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(selectedDate.getMonth() + 1);
  const [monthTransactions, setMonthTransactions] = useState<TransactionRecord[]>([]);
  const [allTransactions, setAllTransactions] = useState<TransactionRecord[]>([]);
  const [goldLogs, setGoldLogs] = useState<GoldLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Bộ lọc dòng lịch sử: 'all' | 'income' | 'expense'
  const [historyFilter, setHistoryFilter] = useState<'all' | 'income' | 'expense'>('all');

  // Modal thêm / sửa giao dịch thu chi
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  // Modal Kho Vàng Dự Trữ Chung (Mua Vào / Bán Ra)
  const [goldModalOpen, setGoldModalOpen] = useState<boolean>(false);
  const [goldModalAction, setGoldModalAction] = useState<'buy' | 'sell'>('buy');

  // Đồng bộ Cloud Drive (Phương án B)
  const [syncConfig, setSyncConfig] = useState<CloudSyncConfig>(() =>
    getCloudSyncConfig()
  );
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Modal đổi đường dẫn Google Drive
  const [editDriveOpen, setEditDriveOpen] = useState<boolean>(false);
  const [driveInput, setDriveInput] = useState<string>('');
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  // Nhận diện người dùng hiện tại theo phiên đăng nhập (Four -> T, Nyra -> L)
  const [deviceOwner, setDeviceOwner] = useState<PersonId>('T');

  useEffect(() => {
    void getDeviceOwner().then(setDeviceOwner);
  }, []);

  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
  const isBothSelected = (hasT && hasL) || (!hasT && !hasL);

  const activeLabel = isBothSelected
    ? `Cả Hai (${profilesData.T.name} & ${profilesData.L.name})`
    : hasT
    ? `Ví Cá Nhân — ${profilesData.T.name}`
    : `Ví Cá Nhân — ${profilesData.L.name}`;

  // Khi xem chung cả 2 người, tự động chọn ví của người sở hữu máy tính này
  const defaultPersonForModal: PersonId = !isBothSelected ? (hasL ? 'L' : 'T') : deviceOwner;

  const briefing = useMemo(() => getMorningBriefing(new Date()), []);
  const astrologyAdvice = useMemo(
    () => getDailyFinancialAstrologyAdvice(new Date(), selectedPeople),
    [selectedPeople]
  );

  const reloadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mTxs, aTxs, gLogs] = await Promise.all([
        getTransactionsByMonth(viewYear, viewMonth),
        getAllTransactions(),
        getGoldVaultLogs(),
      ]);
      setMonthTransactions(mTxs);
      setAllTransactions(aTxs);
      setGoldLogs(gLogs);
      setSyncConfig(getCloudSyncConfig());
    } catch (err) {
      console.error('[Tab5] Failed to load financial data:', err);
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth]);

  useEffect(() => {
    void reloadData();
  }, [reloadData]);

  // Tính toán tổng hợp tài chính: Nguồn Thu, Khoản Chi, Tích Lũy Ròng & Danh mục
  const summary = useMemo(
    () =>
      calculateExpenseSummary(
        monthTransactions,
        allTransactions,
        selectedPeople,
        briefing.gold9999.sellPrice
      ),
    [monthTransactions, allTransactions, selectedPeople, briefing]
  );

  // Tính toán Kho Vàng Dự Trữ Chung của T & L (không phụ thuộc bộ lọc T/L riêng)
  const goldReserve = useMemo(
    () => calculateGoldReserveSummary(goldLogs),
    [goldLogs]
  );

  // Danh sách giao dịch hiển thị theo bộ lọc T / L / Cả hai và loại Thu / Chi
  const displayedTransactions = useMemo(() => {
    const byPeople = filterTransactionsBySelectedPeople(
      monthTransactions,
      selectedPeople
    );
    if (historyFilter === 'all') return byPeople;
    return byPeople.filter((tx) => resolveTransactionType(tx) === historyFilter);
  }, [monthTransactions, selectedPeople, historyFilter]);

  const changeMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setViewMonth(nextM);
    setViewYear(nextY);
  };

  const openAddModal = (type: TransactionType) => {
    setEditingTx(null);
    setModalDefaultType(type);
    setModalOpen(true);
  };

  const openGoldModal = (action: 'buy' | 'sell') => {
    setGoldModalAction(action);
    setGoldModalOpen(true);
  };

  const handleSaveTransaction = async (
    txData: Omit<TransactionRecord, 'id'> & { id?: string }
  ) => {
    await upsertTransaction(txData);
    await reloadData();
  };

  const handleDeleteTransaction = async (tx: TransactionRecord) => {
    await deleteTransaction(tx.id);
    await reloadData();
  };

  const handleSaveGoldLog = async (entry: Omit<GoldLogEntry, 'id'>) => {
    await addGoldVaultLog(entry);
    await reloadData();
  };

  const handleOpenEditDriveModal = () => {
    setDriveInput(syncConfig.folderPath);
    setCopiedScript(false);
    setEditDriveOpen(true);
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 3500);
    } catch {
      // Fallback copy
      const ta = document.createElement('textarea');
      ta.value = GOOGLE_APPS_SCRIPT_TEMPLATE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 3500);
    }
  };

  const handleSaveDriveInput = async () => {
    const updated = setCloudSyncFolderOrUrl(driveInput);
    setSyncConfig(updated);
    setEditDriveOpen(false);
    if (isAppsScriptUrl(updated.folderPath) || !updated.isWebUrl) {
      await handleManualSync();
    } else {
      setSyncStatusMsg({
        ok: false,
        text: 'Đã lưu link xem thư mục. Hãy dán Web App URL (https://script.google.com/macros/s/.../exec) để tự động đồng bộ ngầm!',
      });
    }
  };

  const handleResetDefaultDrive = () => {
    setDriveInput(DEFAULT_GOOGLE_DRIVE_URL);
  };

  const handleOpenDriveLink = () => {
    // Mở thư mục Google Drive trên trình duyệt để xem các file JSON đã đồng bộ
    void openExternalUrl(GOOGLE_DRIVE_FOLDER_BROWSER_URL);
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncStatusMsg(null);
    try {
      const res = await syncExpensesWithCloud();
      setSyncStatusMsg({ ok: res.ok, text: res.message });
      await reloadData();
    } catch (err) {
      setSyncStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSyncing(false);
    }
  };

  const monthTitle = `Tháng ${String(viewMonth).padStart(2, '0')}/${viewYear}`;
  const isPositiveNet = summary.netSavings >= 0;
  const savingsBarPct =
    summary.totalIncome > 0
      ? Math.max(0, 100 - summary.expenseRatio)
      : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* HEADER BAR */}
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-bold text-white tracking-wide">
                Quản Lý Tài Chính: Nguồn Thu, Chi Tiêu &amp; Kho Vàng
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  isBothSelected
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : hasT
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                }`}
              >
                {activeLabel}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-slate-900 border-slate-700/80 text-slate-300 flex items-center gap-1 shadow-inner">
                <span>💻</span>
                <span>
                  {deviceOwner === 'L'
                    ? `${profilesData.L.avatar} Máy của ${profilesData.L.name}`
                    : `${profilesData.T.avatar} Máy của ${profilesData.T.name}`}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Đối chiếu dòng tiền Thu - Chi • Kho Vàng Dự Trữ Chung (T &amp; L) • Đồng bộ 07:00 sáng
            </p>
          </div>
        </div>

        {/* Bộ điều hướng tháng & Nút Thêm Thu / Chi */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-950/80 border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Tháng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-amber-300 min-w-[105px] text-center">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Tháng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddModal('income')}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            Thêm Nguồn Thu
          </button>

          <button
            type="button"
            onClick={() => openAddModal('expense')}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" />
            Thêm Khoản Chi
          </button>
        </div>
      </div>

      {/* HÀNG 3 THẺ TỔNG QUAN DÒNG TIỀN (NGUỒN THU - KHOẢN CHI - TÍCH LŨY RÒNG & KHO VÀNG CHUNG) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Thẻ 1: TỔNG NGUỒN THU (XANH NGỌC) */}
        <div className="card border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-slate-900 to-slate-900 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              Tổng Nguồn Thu ({monthTitle})
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Thu nhập (+)
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-300 tracking-tight">
            + {formatVnd(summary.totalIncome)}
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t border-emerald-500/20">
            <span className="text-sky-300 font-medium">
              {profilesData.T.avatar} {profilesData.T.name}: {formatVnd(summary.totalIncomeT)}
            </span>
            <span className="text-rose-300 font-medium">
              {profilesData.L.avatar} {profilesData.L.name}: {formatVnd(summary.totalIncomeL)}
            </span>
          </div>
        </div>

        {/* Thẻ 2: TỔNG KHOẢN CHI (ĐỎ HỒNG) */}
        <div className="card border-rose-500/35 bg-gradient-to-br from-rose-950/25 via-slate-900 to-slate-900 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4" />
              Tổng Khoản Chi ({monthTitle})
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
              {summary.transactionCount} giao dịch
            </span>
          </div>
          <div className="text-2xl font-extrabold text-rose-300 tracking-tight">
            - {formatVnd(summary.totalExpense)}
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t border-rose-500/20">
            <span className="text-sky-300 font-medium">
              {profilesData.T.avatar} {profilesData.T.name}: {formatVnd(summary.totalExpenseT)}
            </span>
            <span className="text-rose-300 font-medium">
              {profilesData.L.avatar} {profilesData.L.name}: {formatVnd(summary.totalExpenseL)}
            </span>
          </div>
        </div>

        {/* Thẻ 3: TÍCH LŨY RÒNG (THU - CHI) & KHO VÀNG DỰ TRỮ CHUNG (KHÔNG ĐỊNH GIÁ) */}
        <div className="card border-amber-500/40 bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-900 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <Scale className="w-4 h-4" />
              Tích Lũy Ròng (Thu - Chi)
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                summary.totalIncome > 0 && summary.savingsRate >= 0
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {summary.totalIncome > 0
                ? `Tiết kiệm ${summary.savingsRate}%`
                : 'Dòng tiền ròng'}
            </span>
          </div>

          <div
            className={`text-2xl font-extrabold tracking-tight ${
              isPositiveNet ? 'text-white' : 'text-rose-400'
            }`}
          >
            {isPositiveNet ? '+ ' : '- '}
            {formatVnd(Math.abs(summary.netSavings))}
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-amber-500/20">
            <span className="text-amber-300/90 font-medium">
              🟡 Kho Vàng Dự Trữ Chung (T &amp; L):
            </span>
            <strong className="text-amber-300">
              {goldReserve.currentReserveChi} Chỉ ({(goldReserve.currentReserveChi / 10).toFixed(2)} Lượng)
            </strong>
          </div>
        </div>
      </div>

      {/* THANH TƯƠNG QUAN DÒNG TIỀN (CASHFLOW BALANCE BAR) */}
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

        {/* Thanh Bar kép đối chiếu */}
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

      {/* KHU VỰC ĐỐI CHIẾU 2 CỘT SONG SONG: CƠ CẤU NGUỒN THU VS CƠ CẤU KHOẢN CHI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* CỘT 1: CƠ CẤU NGUỒN THU (INCOME) */}
        <div className="card flex flex-col justify-between space-y-4 border-emerald-500/25">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Cơ Cấu Nguồn Thu — {activeLabel}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Phân tích các nguồn thu nhập của {profilesData.T.name}, {profilesData.L.name}{' '}
                  và cả hai
                </p>
              </div>
              <span className="text-xs font-extrabold text-emerald-300">
                + {formatVnd(summary.totalIncome)}
              </span>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Đang tải dữ liệu...
              </div>
            ) : summary.incomeCategories.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <p className="text-xs text-slate-400">
                  Chưa có khoản thu nhập nào được ghi nhận trong {monthTitle}.
                </p>
                <button
                  type="button"
                  onClick={() => openAddModal('income')}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 transition-colors inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm nguồn thu đầu tiên
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.incomeCategories.map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/90 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{cat.icon}</span>
                        <span className="text-xs font-bold text-slate-100">
                          {cat.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({cat.count} lần)
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-extrabold text-emerald-300">
                          + {formatVnd(cat.amount)}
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CỘT 2: CƠ CẤU KHOẢN CHI (EXPENSE) */}
        <div className="card flex flex-col justify-between space-y-4 border-rose-500/25">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-rose-400 flex items-center gap-2">
                  <TrendingDown className="w-4 h-4" />
                  Cơ Cấu Khoản Chi — {activeLabel}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Phân tích các hạng mục chi tiêu của {profilesData.T.name},{' '}
                  {profilesData.L.name} và cả hai
                </p>
              </div>
              <span className="text-xs font-extrabold text-rose-300">
                - {formatVnd(summary.totalExpense)}
              </span>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Đang tải dữ liệu...
              </div>
            ) : summary.categories.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <p className="text-xs text-slate-400">
                  Chưa có khoản chi tiêu nào được ghi nhận trong {monthTitle}.
                </p>
                <button
                  type="button"
                  onClick={() => openAddModal('expense')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-colors inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm khoản chi đầu tiên
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.categories.map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/90 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{cat.icon}</span>
                        <span className="text-xs font-bold text-slate-100">
                          {cat.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({cat.count} lần)
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-extrabold text-rose-300">
                          - {formatVnd(cat.amount)}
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KHU VỰC LỊCH SỬ GIAO DỊCH (2/3) & ĐỒNG BỘ GOOGLE DRIVE (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LỊCH SỬ GIAO DỊCH THU & CHI (2 PHẦN) */}
        <div className="lg:col-span-2 card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              Lịch Sử Giao Dịch ({monthTitle})
            </h2>

            {/* Bộ lọc Tất cả / Nguồn Thu / Khoản Chi */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setHistoryFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  historyFilter === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Tất cả ({filterTransactionsBySelectedPeople(monthTransactions, selectedPeople).length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('income')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  historyFilter === 'income'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-emerald-300'
                }`}
              >
                Nguồn Thu (+)
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('expense')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  historyFilter === 'expense'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'text-slate-400 hover:text-rose-300'
                }`}
              >
                Khoản Chi (-)
              </button>
            </div>
          </div>

          {displayedTransactions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">
              Không có giao dịch nào khớp với bộ lọc hiện tại.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {displayedTransactions.map((tx) => {
                const cat = getCategoryById(tx.categoryId);
                const isIncome = resolveTransactionType(tx) === 'income';
                const isPersonT = tx.personId === 'T';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/90 hover:border-slate-700 transition-all flex items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold border ${
                          isPersonT
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                        title={isPersonT ? profilesData.T.name : profilesData.L.name}
                      >
                        {tx.personId}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100 truncate">
                          {cat.icon} {tx.note}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          📅 {formatDisplayDate(tx.solarDate)} • {cat.name}
                          {tx.goldChi > 0 && (
                            <span className="ml-1.5 text-amber-300 font-semibold">
                              (+{tx.goldChi} chỉ vào Kho Vàng)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          isIncome ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isIncome ? '+ ' : '- '}
                        {formatVnd(tx.amount)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          title="Chỉnh sửa"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTransaction(tx)}
                          title="Xóa"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* CỘT PHẢI: ĐỒNG BỘ GOOGLE DRIVE */}
        <div className="card flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-emerald-400" />
              Đồng Bộ Google Drive
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                isAppsScriptUrl(syncConfig.folderPath)
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : !syncConfig.isWebUrl
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}
            >
              {isAppsScriptUrl(syncConfig.folderPath)
                ? '🟢 Tự động (Web API)'
                : !syncConfig.isWebUrl
                ? '🔵 Tự động (Thư mục máy)'
                : '🟡 Chế độ xem Web'}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="shrink-0">
                {isAppsScriptUrl(syncConfig.folderPath) ? '⚡' : '📁'}
              </span>
              <span
                className="truncate font-mono text-[11px] text-amber-300 hover:text-amber-200 hover:underline cursor-pointer"
                title={`Đường dẫn hiện tại: ${syncConfig.folderPath}`}
                onClick={handleOpenDriveLink}
              >
                {syncConfig.folderPath}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              🔄 Chu kỳ 07:00 sáng • Lần cuối: {syncConfig.lastSyncTime}
            </p>
            <p className="text-[11px] text-slate-500">
              Đồng bộ cả Thu - Chi cá nhân và Kho Vàng Dự Trữ Chung của 2 người.
            </p>

            {isGoogleDriveFolderWebUrl(syncConfig.folderPath) && !syncStatusMsg && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
                ⚠️ Đang ở link xem thư mục trên trình duyệt (chưa truyền dữ liệu ngầm). Hãy bấm{' '}
                <button
                  type="button"
                  onClick={handleOpenEditDriveModal}
                  className="font-bold text-amber-300 underline hover:text-white"
                >
                  Sửa Link (Thiết lập Phương án A)
                </button>{' '}
                để kết nối Web App đồng bộ tự động 100%!
              </div>
            )}

            {syncStatusMsg && (
              <p
                className={`text-[11px] font-medium leading-relaxed ${
                  syncStatusMsg.ok ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {syncStatusMsg.text}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleOpenEditDriveModal}
              title="Cấu hình Google Apps Script Web App (Phương án A)"
              className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <Pencil className="w-3 h-3 text-amber-400" />
              Sửa Link
            </button>
            <button
              type="button"
              onClick={handleOpenDriveLink}
              title="Mở thư mục Google Drive trên trình duyệt mặc định"
              className="py-1.5 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              Mở Drive
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleManualSync()}
              title="Đồng bộ dữ liệu ngầm ngay lập tức"
              className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              Đồng Bộ
            </button>
          </div>
        </div>
      </div>

      {/* PANEL KHO VÀNG DỰ TRỮ CHUNG (T & L) */}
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
                  Kho Vàng Dự Trữ Chung (T &amp; L)
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40">
                  🤝 Tài sản tích trữ chung của {profilesData.T.name} &amp; {profilesData.L.name}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Theo dõi số lượng chỉ vàng dự trữ thực tế, ngày mua vào, ngày bán ra và thương hiệu vàng
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => openGoldModal('buy')}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
            >
              <Plus className="w-4 h-4" />
              Nhập Vàng Mua Vào
            </button>
            <button
              type="button"
              onClick={() => openGoldModal('sell')}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Minus className="w-4 h-4" />
              Ghi Nhận Bán Vàng
            </button>
          </div>
        </div>

        {/* 3 Ô Chỉ Số Tồn Kho Vàng (Không định giá, không thanh mục tiêu) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-950/75 border border-amber-500/35 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tổng Vàng Dự Trữ Hiện Có (T &amp; L)
            </span>
            <div className="text-2xl font-black text-amber-300">
              {goldReserve.currentReserveChi} Chỉ{' '}
              <span className="text-sm font-bold text-amber-200/80">
                ({(goldReserve.currentReserveChi / 10).toFixed(2)} Lượng / Cây)
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Số lượng vàng thực tế đang nắm giữ trong kho chung
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/75 border border-emerald-500/25 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tổng Đã Mua Vào Tích Lũy
            </span>
            <div className="text-2xl font-black text-emerald-400">
              + {goldReserve.totalBoughtChi} Chỉ
            </div>
            <p className="text-[11px] text-slate-400">
              Qua {goldReserve.buyCount} lần mua vào kho dự trữ
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/75 border border-rose-500/25 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tổng Đã Bán Ra / Chốt Lời
            </span>
            <div className="text-2xl font-black text-rose-400">
              - {goldReserve.totalSoldChi} Chỉ
            </div>
            <p className="text-[11px] text-slate-400">
              {goldReserve.sellCount > 0
                ? `Qua ${goldReserve.sellCount} lần xuất bán từ kho chung`
                : 'Chưa bán ra — Giữ nguyên 100% tích sản'}
            </p>
          </div>
        </div>

        {/* Sổ Theo Dõi Lịch Sử Nhập / Xuất Kho Vàng (5 cột, đã bỏ cột Thao tác theo yêu cầu) */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs">
            <span className="font-bold text-amber-200 flex items-center gap-2">
              📒 Sổ Theo Dõi Lịch Sử Mua Vào &amp; Bán Ra Kho Vàng Chung
            </span>
            <span className="text-[11px] text-slate-400">
              Tổng cộng: {goldLogs.length} bản ghi
            </span>
          </div>

          {goldLogs.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs text-slate-400">
                Kho vàng dự trữ chung chưa có bản ghi nào.
              </p>
              <button
                type="button"
                onClick={() => openGoldModal('buy')}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-colors inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Nhập chỉ vàng đầu tiên vào kho chung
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
                      <tr
                        key={log.id}
                        className="hover:bg-slate-900/50 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-semibold text-slate-200 whitespace-nowrap">
                          📅 {formatDisplayDate(log.solarDate)}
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
                          className={`py-2.5 px-4 font-extrabold whitespace-nowrap ${
                            isBuy ? 'text-amber-300' : 'text-rose-300'
                          }`}
                        >
                          {isBuy ? '+ ' : '- '}
                          {log.goldChi} chỉ
                        </td>
                        <td className="py-2.5 px-4 text-slate-200 font-medium whitespace-nowrap">
                          🪙 {log.brand}
                        </td>
                        <td className="py-2.5 px-4 text-slate-400">
                          {log.note}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* PANEL "TỬ VI TÀI BẠCH HÔM NAY" FULL CHIỀU NGANG (100% WIDTH) NẰM DƯỚI CÁC PANEL QUAN TRỌNG */}
      <div
        className={`w-full p-5 rounded-2xl border space-y-2.5 text-xs shadow-lg ${
          astrologyAdvice.isCaution
            ? 'bg-gradient-to-r from-rose-950/35 via-slate-900 to-rose-950/25 border-rose-500/40 text-rose-200'
            : 'bg-gradient-to-r from-amber-950/35 via-slate-900 to-amber-950/25 border-amber-500/40 text-amber-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            {astrologyAdvice.isCaution ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{astrologyAdvice.title}</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-950/70 border border-slate-700/80 text-amber-300">
            ⏰ Khung giờ cát lành: {astrologyAdvice.luckyHours}
          </span>
        </div>

        <p className="text-slate-200 leading-relaxed text-[13px]">
          {astrologyAdvice.advice}
        </p>

        <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            🔮 Luận giải tự động theo lá số Lưu Nhật và Trạch Nhật của {activeLabel}
          </span>
          <span>
            ⏰ Khung giờ tốt xuất tiền / giao dịch: <strong className="text-slate-200">{astrologyAdvice.luckyHours}</strong>
          </span>
        </div>
      </div>

      {/* MODAL THÊM / SỬA GIAO DỊCH THU CHI */}
      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        defaultDate={toIsoDate(selectedDate)}
        defaultPerson={defaultPersonForModal}
        defaultType={modalDefaultType}
        existingTransaction={editingTx}
      />

      {/* MODAL NHẬP / XUẤT KHO VÀNG DỰ TRỮ CHUNG */}
      <GoldLogModal
        isOpen={goldModalOpen}
        onClose={() => setGoldModalOpen(false)}
        onSave={handleSaveGoldLog}
        defaultDate={toIsoDate(selectedDate)}
        defaultAction={goldModalAction}
      />

      {/* MODAL THAY ĐỔI ĐƯỜNG DẪN GOOGLE DRIVE & THIẾT LẬP PHƯƠNG ÁN A */}
      {editDriveOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setEditDriveOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden space-y-4 p-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Cấu Hình Đồng Bộ Tự Động Google Drive (Phương Án A)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Kết nối trực tiếp với thư mục Drive ID: 17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditDriveOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-bold">
                  Đường dẫn Web App URL (Google Apps Script) hoặc Thư mục máy tính:
                </label>
                <textarea
                  rows={2}
                  value={driveInput}
                  onChange={(e) => setDriveInput(e.target.value)}
                  placeholder="Dán link https://script.google.com/macros/s/.../exec vào đây để tự động đồng bộ ngầm"
                  className="input-field text-xs py-2 font-mono text-amber-300 w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaultDrive}
                  className="text-amber-400 hover:text-amber-300 underline underline-offset-2 text-[11px]"
                >
                  ↺ Khôi phục link thư mục mặc định
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const picked = await pickCloudSyncFolder();
                    if (picked) {
                      setDriveInput(picked);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  Hoặc chọn thư mục máy tính (Google Drive Desktop)
                </button>
              </div>

              {/* Hướng dẫn Phương Án A: Google Apps Script Web App */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-emerald-500/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    ⚡ Thiết lập Phương án A (Đồng bộ ngầm qua Internet trong 1 phút)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyAppsScript()}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                        copiedScript
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {copiedScript ? '✓ Đã sao chép mã Script!' : '📋 1. Sao chép mã Apps Script'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void openExternalUrl('https://script.google.com/home/start')}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-semibold text-[11px] inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      2. Mở Google Apps Script
                    </button>
                  </div>
                </div>

                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300 leading-relaxed">
                  <li>
                    Bấm nút <strong>"1. Sao chép mã Apps Script"</strong> ở trên (mã đã gắn sẵn ID thư mục Google Drive của bạn).
                  </li>
                  <li>
                    Bấm <strong>"2. Mở Google Apps Script"</strong> → bấm <strong>Dự án mới (New project)</strong> → xóa đoạn mã cũ trong khung soạn thảo và <strong>Dán (Ctrl+V)</strong> mã vừa sao chép vào → bấm biểu tượng Lưu 💾.
                  </li>
                  <li>
                    Ở góc phải trên cùng, bấm <strong>Triển khai (Deploy)</strong> → <strong>Tùy chọn triển khai mới (New deployment)</strong> → chọn biểu tượng bánh răng ⚙️ kế bên "Chọn loại" → chọn <strong>Ứng dụng web (Web app)</strong>.
                  </li>
                  <li>
                    Mục <em>"Ai có quyền truy cập (Who has access)"</em> chọn <strong>Bất kỳ ai (Anyone)</strong> → bấm <strong>Triển khai (Deploy)</strong> (cấp quyền truy cập Drive nếu Google hỏi).
                  </li>
                  <li>
                    Copy đường dẫn <strong>URL ứng dụng web</strong> (có dạng <code className="text-amber-300">https://script.google.com/macros/s/.../exec</code>) dán vào ô bên trên rồi bấm <strong>Lưu &amp; Đồng Bộ Ngay</strong>!
                  </li>
                </ol>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditDriveOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleSaveDriveInput()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
              >
                Lưu &amp; Đồng Bộ Ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tab5_Expense;
