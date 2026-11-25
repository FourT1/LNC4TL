import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ExternalLink,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  CloudSyncConfig,
  GoldLogEntry,
  PersonId,
  TransactionRecord,
  TransactionType,
} from '../core/types';
import { formatDMY, formatIsoDate } from '../core/date_utils';
import {
  calculateExpenseSummary,
  calculateGoldReserveSummary,
  filterTransactionsBySelectedPeople,
  formatVnd,
  getCategoryById,
  getDailyFinancialAstrologyAdvice,
  resolveTransactionType,
} from '../core/expense_engine';
import {
  GOOGLE_DRIVE_FOLDER_BROWSER_URL,
  addGoldVaultLog,
  deleteTransaction,
  getAllTransactions,
  getCloudSyncConfig,
  getDeviceOwner,
  getGoldVaultLogs,
  getTransactionsByMonth,
  isAppsScriptUrl,
  isGoogleDriveFolderWebUrl,
  openExternalUrl,
  setCloudSyncFolderOrUrl,
  syncExpensesWithCloud,
  upsertTransaction,
} from '../data/db';
import { getMorningBriefing } from '../data/morning_news';
import profilesData from '../data/profiles.json';
import TransactionModal from '../components/TransactionModal';
import GoldLogModal from '../components/GoldLogModal';
import ExpenseSummaryCards from '../components/expense/ExpenseSummaryCards';
import CategoryBreakdownCard from '../components/expense/CategoryBreakdownCard';
import GoldReserveVaultPanel from '../components/expense/GoldReserveVaultPanel';
import GoogleDriveSyncModal from '../components/expense/GoogleDriveSyncModal';

interface Tab5Props {
  selectedPeople: PersonId[];
  selectedDate: Date;
  onOpenGoldPrice?: () => void;
  isSoloAccount?: boolean;
  hasBirthProfile?: boolean;
  onRequestBirthProfile?: () => void;
}

const Tab5_Expense: React.FC<Tab5Props> = ({
  selectedPeople,
  selectedDate,
  onOpenGoldPrice,
  isSoloAccount = false,
  hasBirthProfile = true,
  onRequestBirthProfile,
}) => {
  const [viewYear, setViewYear] = useState<number>(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(selectedDate.getMonth() + 1);
  const [monthTransactions, setMonthTransactions] = useState<TransactionRecord[]>([]);
  const [allTransactions, setAllTransactions] = useState<TransactionRecord[]>([]);
  const [goldLogs, setGoldLogs] = useState<GoldLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  const [goldModalOpen, setGoldModalOpen] = useState<boolean>(false);
  const [goldModalAction, setGoldModalAction] = useState<'buy' | 'sell'>('buy');

  const [syncConfig, setSyncConfig] = useState<CloudSyncConfig>(() => getCloudSyncConfig());
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editDriveOpen, setEditDriveOpen] = useState<boolean>(false);

  const [deviceOwner, setDeviceOwner] = useState<PersonId>('T');
  useEffect(() => {
    void getDeviceOwner().then(setDeviceOwner);
  }, []);

  const hasT = isSoloAccount || selectedPeople.includes('T');
  const hasL = !isSoloAccount && selectedPeople.includes('L');
  const isBothSelected = !isSoloAccount && ((hasT && hasL) || (!hasT && !hasL));

  const activeLabel = isSoloAccount
    ? `Ví Cá Nhân — ${profilesData.T.name}`
    : isBothSelected
    ? `Cả Hai (${profilesData.T.name} & ${profilesData.L.name})`
    : hasT
    ? `Ví Cá Nhân — ${profilesData.T.name}`
    : `Ví Cá Nhân — ${profilesData.L.name}`;

  const defaultPersonForModal: PersonId = isSoloAccount
    ? 'T'
    : !isBothSelected
    ? hasL
      ? 'L'
      : 'T'
    : deviceOwner;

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

  const goldReserve = useMemo(() => calculateGoldReserveSummary(goldLogs), [goldLogs]);

  const displayedTransactions = useMemo(() => {
    const byPeople = filterTransactionsBySelectedPeople(monthTransactions, selectedPeople);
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

  const handleSaveDriveInput = async (folderOrUrl: string) => {
    const updated = setCloudSyncFolderOrUrl(folderOrUrl);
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

  const monthTitle = `Tháng ${String(viewMonth).padStart(2, '0')}/${viewYear}`;

  return (
    <div className="p-5 max-w-7xl mx-auto space-y-5 animate-fade-in">
      {/* HEADER BAR */}
      <div className="card py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-bold text-white tracking-wide">
                Nguồn Thu, Chi Tiêu &amp; Kho Vàng
              </h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isBothSelected
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                    : hasT
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                }`}
              >
                {activeLabel}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isSoloAccount
                ? `Đối chiếu dòng tiền Thu – Chi & Kho Vàng Cá Nhân của ${profilesData.T.name}`
                : `Đối chiếu dòng tiền Thu – Chi • Kho Vàng Dự Trữ Chung (${profilesData.T.name} & ${profilesData.L.name})`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-[#0e1118] border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-ring"
              title="Tháng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-amber-300 min-w-[105px] text-center num-tabular">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-ring"
              title="Tháng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddModal('income')}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/20 focus-ring"
          >
            <Plus className="w-4 h-4" />
            Thêm Nguồn Thu
          </button>

          <button
            type="button"
            onClick={() => openAddModal('expense')}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20 focus-ring"
          >
            <Plus className="w-4 h-4" />
            Thêm Khoản Chi
          </button>
        </div>
      </div>

      {/* 3 thẻ tổng quan & thanh tương quan */}
      <ExpenseSummaryCards
        summary={summary}
        goldReserve={goldReserve}
        monthTitle={monthTitle}
        isSoloAccount={isSoloAccount}
      />

      {/* 2 cột song song dùng chung CategoryBreakdownCard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <CategoryBreakdownCard
          kind="income"
          categories={summary.incomeCategories}
          totalAmount={summary.totalIncome}
          activeLabel={activeLabel}
          monthTitle={monthTitle}
          loading={loading}
          isSoloAccount={isSoloAccount}
          onAddFirst={() => openAddModal('income')}
        />
        <CategoryBreakdownCard
          kind="expense"
          categories={summary.categories}
          totalAmount={summary.totalExpense}
          activeLabel={activeLabel}
          monthTitle={monthTitle}
          loading={loading}
          isSoloAccount={isSoloAccount}
          onAddFirst={() => openAddModal('expense')}
        />
      </div>

      {/* Lịch sử giao dịch + Đồng bộ Google Drive */}
      <div className="space-y-4">
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              Lịch Sử Giao Dịch ({monthTitle})
            </h2>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1118] border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setHistoryFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors num-tabular focus-ring ${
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
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors focus-ring ${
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
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors focus-ring ${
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
            <p className="text-xs text-slate-400 text-center py-8">
              Không có giao dịch nào khớp với bộ lọc hiện tại.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {displayedTransactions.map((tx) => {
                const cat = getCategoryById(tx.categoryId);
                const isIncome = resolveTransactionType(tx) === 'income';
                const isPersonT = tx.personId === 'T';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl bg-[#0e1118]/90 border border-slate-800/90 hover:border-slate-700 transition-all flex items-center justify-between gap-2"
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
                        <p className="text-[11px] text-slate-400 mt-0.5 num-tabular">
                          📅 {formatDMY(tx.solarDate)} • {cat.name}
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
                        className={`text-xs font-bold num-tabular ${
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
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors focus-ring"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTransaction(tx)}
                          title="Xóa"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors focus-ring"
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

        {/* Thanh trạng thái đồng bộ Google Drive */}
        <div className="card-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-200">Đồng Bộ Google Drive</span>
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
                    ? '🔵 Thư mục máy'
                    : '🟡 Chế độ xem Web'}
                </span>
                <span className="text-[11px] text-slate-400 truncate">
                  Chu kỳ 07:00 • Lần cuối: {syncConfig.lastSyncTime}
                </span>
              </div>

              {syncStatusMsg ? (
                <p
                  className={`text-[11px] font-medium mt-0.5 ${
                    syncStatusMsg.ok ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {syncStatusMsg.text}
                </p>
              ) : (
                isGoogleDriveFolderWebUrl(syncConfig.folderPath) && (
                  <p className="text-[11px] text-amber-200/90 mt-0.5">
                    ⚠️ Đang ở link xem thư mục — hãy bấm{' '}
                    <button
                      type="button"
                      onClick={() => setEditDriveOpen(true)}
                      className="font-semibold text-amber-300 underline hover:text-white"
                    >
                      Cấu hình
                    </button>{' '}
                    để dán Web App URL đồng bộ ngầm.
                  </p>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditDriveOpen(true)}
              title="Cấu hình Google Apps Script Web App hoặc thư mục đồng bộ"
              className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1 transition-colors focus-ring"
            >
              <Pencil className="w-3 h-3 text-amber-400" />
              Cấu hình
            </button>
            <button
              type="button"
              onClick={() => void openExternalUrl(GOOGLE_DRIVE_FOLDER_BROWSER_URL)}
              title="Mở thư mục Google Drive trên trình duyệt mặc định"
              className="py-1.5 px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium flex items-center gap-1 transition-colors focus-ring"
            >
              <ExternalLink className="w-3 h-3" />
              Mở Drive
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleManualSync()}
              title="Đồng bộ dữ liệu ngầm ngay lập tức"
              className="py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-50 focus-ring"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              Đồng Bộ
            </button>
          </div>
        </div>
      </div>

      {/* Kho vàng */}
      <GoldReserveVaultPanel
        goldReserve={goldReserve}
        goldLogs={goldLogs}
        isSoloAccount={isSoloAccount}
        onOpenGoldPrice={onOpenGoldPrice}
        onOpenGoldModal={openGoldModal}
      />

      {/* Tử Vi Tài Bạch */}
      {!hasBirthProfile ? (
        <div className="w-full p-5 rounded-2xl border border-amber-500/35 bg-[#131722] flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <p className="font-bold text-amber-300">Tử Vi Tài Bạch Hôm Nay</p>
              <p className="text-slate-400 mt-0.5">
                Cần bổ sung hồ sơ lá số (Ngày sinh, Giờ sinh, Giới tính) để xem luận giải vận tiền tài theo ngày sinh.
              </p>
            </div>
          </div>
          {onRequestBirthProfile && (
            <button
              type="button"
              onClick={onRequestBirthProfile}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all focus-ring"
            >
              Nhập hồ sơ lá số ngay
            </button>
          )}
        </div>
      ) : (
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

          <p className="text-slate-200 leading-relaxed text-[13px]">{astrologyAdvice.advice}</p>

          <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>🔮 Luận giải tự động theo lá số Lưu Nhật và Trạch Nhật của {activeLabel}</span>
            <span>
              ⏰ Khung giờ tốt xuất tiền / giao dịch:{' '}
              <strong className="text-slate-200">{astrologyAdvice.luckyHours}</strong>
            </span>
          </div>
        </div>
      )}

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        defaultDate={formatIsoDate(selectedDate)}
        defaultPerson={defaultPersonForModal}
        defaultType={modalDefaultType}
        isSoloAccount={isSoloAccount}
        existingTransaction={editingTx}
      />

      <GoldLogModal
        isOpen={goldModalOpen}
        onClose={() => setGoldModalOpen(false)}
        onSave={handleSaveGoldLog}
        defaultDate={formatIsoDate(selectedDate)}
        defaultAction={goldModalAction}
        isSoloAccount={isSoloAccount}
        ownerName={profilesData.T.name}
      />

      <GoogleDriveSyncModal
        isOpen={editDriveOpen}
        initialPath={syncConfig.folderPath}
        onClose={() => setEditDriveOpen(false)}
        onSave={handleSaveDriveInput}
      />
    </div>
  );
};

export default Tab5_Expense;
