// ============================================================================
// expense_engine.ts — Engine thuần TypeScript xử lý Quản Lý Tài Chính:
// Nguồn Thu (Income) - Khoản Chi (Expense) - Tích Lũy Ròng & Vàng 9999.
// Không import React. Phục vụ tính toán cho T, L và chế độ Gộp Đôi Lứa.
// ============================================================================

import type {
  PersonId,
  TransactionType,
  ExpenseCategory,
  TransactionRecord,
  CategoryStatItem,
  ExpenseSummaryResult,
  GoldLogEntry,
  GoldReserveSummary,
} from './types';
import { getLunarDateInfo } from './calendar_engine';
import { getDailyHoroscope } from './tuvi_engine';
import profilesData from '../data/profiles.json';

/** Danh sách thương hiệu vàng 9999 gợi ý */
export const DEFAULT_GOLD_BRANDS: string[] = [
  'DOJI Hưng Thịnh Vượng (9999)',
  'PNJ Nhẫn Trơn (9999)',
  'Bảo Tín Minh Châu (9999)',
  'Phú Quý Nhẫn Tròn (9999)',
  'SJC Nhẫn Tròn (9999)',
  'Khác',
];

/** Danh sách các danh mục Nguồn Thu (Income) cho T và L */
export const DEFAULT_INCOME_CATEGORIES: ExpenseCategory[] = [
  {
    id: 'salary',
    name: 'Lương & Chuyên môn',
    icon: '💼',
    type: 'income',
    barColorClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  {
    id: 'business',
    name: 'Kinh doanh & Doanh số',
    icon: '🏬',
    type: 'income',
    barColorClass: 'bg-teal-400',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
  },
  {
    id: 'bonus',
    name: 'Thưởng dự án & Hoa hồng',
    icon: '🚀',
    type: 'income',
    barColorClass: 'bg-sky-400',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  {
    id: 'gold_profit',
    name: 'Chốt lời Vàng & Đầu tư',
    icon: '🪙',
    type: 'income',
    barColorClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'other_income',
    name: 'Thu nhập & Quà tặng khác',
    icon: '🎁',
    type: 'income',
    barColorClass: 'bg-cyan-400',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
];

/** Danh sách các danh mục Khoản Chi (Expense) mặc định cho T và L */
export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  {
    id: 'gold',
    name: 'Vàng Nhẫn 9999 Tích Lũy',
    icon: '🟡',
    type: 'expense',
    barColorClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'food',
    name: 'Ăn uống & Siêu thị',
    icon: '🍽️',
    type: 'expense',
    barColorClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  {
    id: 'dating',
    name: 'Hẹn hò & Kỷ niệm',
    icon: '💖',
    type: 'expense',
    barColorClass: 'bg-rose-400',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  {
    id: 'tech',
    name: 'Công nghệ & Thiết bị AI',
    icon: '💻',
    type: 'expense',
    barColorClass: 'bg-sky-500',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  {
    id: 'shopping',
    name: 'Mua sắm & Làm đẹp',
    icon: '💄',
    type: 'expense',
    barColorClass: 'bg-pink-500',
    badgeClass: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
  },
  {
    id: 'living',
    name: 'Sinh hoạt & Nhà cửa',
    icon: '🏠',
    type: 'expense',
    barColorClass: 'bg-indigo-500',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  {
    id: 'transport',
    name: 'Đi lại & Xăng xe',
    icon: '🚗',
    type: 'expense',
    barColorClass: 'bg-cyan-500',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  {
    id: 'health',
    name: 'Sức khỏe & Thể thao',
    icon: '💊',
    type: 'expense',
    barColorClass: 'bg-teal-500',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
  },
  {
    id: 'other',
    name: 'Chi tiêu khác',
    icon: '📦',
    type: 'expense',
    barColorClass: 'bg-slate-400',
    badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  },
];

export const ALL_FINANCE_CATEGORIES: ExpenseCategory[] = [
  ...DEFAULT_INCOME_CATEGORIES,
  ...DEFAULT_EXPENSE_CATEGORIES,
];

const INCOME_CAT_ID_SET = new Set(DEFAULT_INCOME_CATEGORIES.map((c) => c.id));

/** Xác định giao dịch là Nguồn Thu ('income') hay Khoản Chi ('expense') */
export function resolveTransactionType(tx: TransactionRecord): TransactionType {
  if (tx.type === 'income' || INCOME_CAT_ID_SET.has(tx.categoryId)) {
    return 'income';
  }
  return 'expense';
}

/** Tra cứu nhanh danh mục (cả thu lẫn chi) theo ID */
export function getCategoryById(categoryId: string): ExpenseCategory {
  return (
    ALL_FINANCE_CATEGORIES.find((c) => c.id === categoryId) ??
    DEFAULT_EXPENSE_CATEGORIES[DEFAULT_EXPENSE_CATEGORIES.length - 1]
  );
}

/** Định dạng số tiền sang chuẩn VNĐ (ví dụ: 18.450.000 đ) */
export function formatVnd(amount: number): string {
  const rounded = Math.round(amount || 0);
  return `${rounded.toLocaleString('vi-VN')} đ`;
}

/**
 * Chuyển chuỗi giá vàng bán ra mỗi lượng (ví dụ "141.800.000 đ/lượng")
 * sang đơn giá 1 chỉ vàng (1 lượng = 10 chỉ).
 */
export function parseGoldSellPricePerChi(sellPricePerLuongStr: string): number {
  const digitsOnly = sellPricePerLuongStr.replace(/[^\d]/g, '');
  const perLuong = Number(digitsOnly);
  if (!perLuong || Number.isNaN(perLuong)) {
    return 14180000;
  }
  return Math.round(perLuong / 10);
}

/**
 * Lọc danh sách giao dịch theo người đang được chọn trên thanh công cụ (T, L hoặc Cả hai).
 */
export function filterTransactionsBySelectedPeople(
  transactions: TransactionRecord[],
  selectedPeople: PersonId[]
): TransactionRecord[] {
  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
  if (hasT && hasL) return transactions;
  if (hasT) return transactions.filter((t) => t.personId === 'T');
  if (hasL) return transactions.filter((t) => t.personId === 'L');
  return transactions;
}

/**
 * Xây dựng mảng thống kê theo từng danh mục cho một nhóm (Thu hoặc Chi).
 */
function buildCategoryStats(
  categoryPool: ExpenseCategory[],
  transactions: TransactionRecord[],
  totalDisplayed: number,
  isBothSelected: boolean,
  hasT: boolean
): CategoryStatItem[] {
  const catMap = new Map<
    string,
    { amountT: number; amountL: number; countT: number; countL: number }
  >();

  for (const cat of categoryPool) {
    catMap.set(cat.id, { amountT: 0, amountL: 0, countT: 0, countL: 0 });
  }

  for (const tx of transactions) {
    const entry = catMap.get(tx.categoryId) ?? {
      amountT: 0,
      amountL: 0,
      countT: 0,
      countL: 0,
    };
    if (tx.personId === 'T') {
      entry.amountT += tx.amount;
      entry.countT += 1;
    } else {
      entry.amountL += tx.amount;
      entry.countL += 1;
    }
    catMap.set(tx.categoryId, entry);
  }

  const stats: CategoryStatItem[] = [];
  for (const cat of categoryPool) {
    const stat = catMap.get(cat.id);
    if (!stat) continue;

    const amount = isBothSelected
      ? stat.amountT + stat.amountL
      : hasT
      ? stat.amountT
      : stat.amountL;

    const count = isBothSelected
      ? stat.countT + stat.countL
      : hasT
      ? stat.countT
      : stat.countL;

    if (amount <= 0 && stat.amountT <= 0 && stat.amountL <= 0) {
      continue;
    }

    const percentage =
      totalDisplayed > 0 ? Math.round((amount / totalDisplayed) * 100) : 0;

    stats.push({
      categoryId: cat.id,
      name: cat.name,
      icon: cat.icon,
      type: cat.type,
      barColorClass: cat.barColorClass,
      badgeClass: cat.badgeClass,
      amount,
      percentage,
      amountT: stat.amountT,
      amountL: stat.amountL,
      count,
    });
  }

  stats.sort(
    (a, b) =>
      b.amount - a.amount || b.amountT + b.amountL - (a.amountT + a.amountL)
  );
  return stats;
}

/**
 * Tính toán tổng hợp dòng tiền: Nguồn Thu, Khoản Chi, Tích Lũy Ròng, Tỷ Lệ Tiết Kiệm,
 * Kho Vàng 9999 và cơ cấu từng danh mục cho T, L và cả 2 người.
 */
export function calculateExpenseSummary(
  monthTransactions: TransactionRecord[],
  allTimeTransactions: TransactionRecord[],
  selectedPeople: PersonId[],
  goldSellPriceStr: string
): ExpenseSummaryResult {
  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
  const isBothSelected = (hasT && hasL) || (!hasT && !hasL);

  const monthIncomeTxs: TransactionRecord[] = [];
  const monthExpenseTxs: TransactionRecord[] = [];

  let totalIncomeT = 0;
  let totalIncomeL = 0;
  let totalExpenseT = 0;
  let totalExpenseL = 0;

  for (const tx of monthTransactions) {
    const txType = resolveTransactionType(tx);
    if (txType === 'income') {
      monthIncomeTxs.push(tx);
      if (tx.personId === 'T') totalIncomeT += tx.amount;
      if (tx.personId === 'L') totalIncomeL += tx.amount;
    } else {
      monthExpenseTxs.push(tx);
      if (tx.personId === 'T') totalExpenseT += tx.amount;
      if (tx.personId === 'L') totalExpenseL += tx.amount;
    }
  }

  const totalIncome = isBothSelected
    ? totalIncomeT + totalIncomeL
    : hasT
    ? totalIncomeT
    : totalIncomeL;

  const totalExpense = isBothSelected
    ? totalExpenseT + totalExpenseL
    : hasT
    ? totalExpenseT
    : totalExpenseL;

  // Tích lũy ròng (Net Savings) và Tỷ lệ tiết kiệm %
  const netSavings = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;
  const expenseRatio =
    totalIncome > 0
      ? Math.min(100, Math.max(0, Math.round((totalExpense / totalIncome) * 100)))
      : totalExpense > 0
      ? 100
      : 0;

  // Tính tổng số chỉ vàng 9999 tích lũy toàn thời gian
  let goldChiT = 0;
  let goldChiL = 0;
  for (const tx of allTimeTransactions) {
    if (tx.goldChi && tx.goldChi > 0) {
      if (tx.personId === 'T') goldChiT += tx.goldChi;
      if (tx.personId === 'L') goldChiL += tx.goldChi;
    }
  }
  goldChiT = Math.round(goldChiT * 100) / 100;
  goldChiL = Math.round(goldChiL * 100) / 100;

  const totalGoldChi = isBothSelected
    ? Math.round((goldChiT + goldChiL) * 100) / 100
    : hasT
    ? goldChiT
    : goldChiL;

  const goldPricePerChi = parseGoldSellPricePerChi(goldSellPriceStr);
  const goldValueVnd = Math.round(totalGoldChi * goldPricePerChi);

  // Cơ cấu danh mục Nguồn Thu & Khoản Chi
  const incomeCategories = buildCategoryStats(
    DEFAULT_INCOME_CATEGORIES,
    monthIncomeTxs,
    totalIncome,
    isBothSelected,
    hasT
  );
  const expenseCategories = buildCategoryStats(
    DEFAULT_EXPENSE_CATEGORIES,
    monthExpenseTxs,
    totalExpense,
    isBothSelected,
    hasT
  );

  const filteredTxCount = filterTransactionsBySelectedPeople(
    monthTransactions,
    selectedPeople
  ).length;

  return {
    totalIncome,
    totalIncomeT,
    totalIncomeL,
    totalExpense,
    totalExpenseT,
    totalExpenseL,
    netSavings,
    savingsRate,
    expenseRatio,
    totalGoldChi,
    goldChiT,
    goldChiL,
    goldValueVnd,
    goldPricePerChi,
    transactionCount: filteredTxCount,
    incomeCategories,
    categories: expenseCategories,
  };
}

/**
 * Hợp nhất (merge) danh sách giao dịch nội bộ và giao dịch đọc từ file Cloud Sync
 * dựa trên ID duy nhất và thời gian cập nhật (updatedAt).
 */
export function mergeTransactionLists(
  localList: TransactionRecord[],
  remoteList: TransactionRecord[]
): TransactionRecord[] {
  const map = new Map<string, TransactionRecord>();
  for (const item of localList) {
    if (item && item.id) {
      map.set(item.id, item);
    }
  }
  for (const remote of remoteList) {
    if (!remote || !remote.id) continue;
    const existing = map.get(remote.id);
    if (!existing) {
      map.set(remote.id, remote);
    } else {
      const existingTime = existing.updatedAt ?? existing.createdAt ?? '';
      const remoteTime = remote.updatedAt ?? remote.createdAt ?? '';
      if (remoteTime > existingTime) {
        map.set(remote.id, remote);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.solarDate.localeCompare(a.solarDate)
  );
}

/**
 * Phân tích sao lưu ngày tại Cung Tài Bạch kết hợp Hoàng Đạo / Hắc Đạo
 * để đưa ra lời khuyên dòng tiền thu chi & tích lũy vàng trong ngày.
 */
export function getDailyFinancialAstrologyAdvice(
  date: Date,
  selectedPeople: PersonId[]
): {
  title: string;
  advice: string;
  luckyHours: string;
  isCaution: boolean;
} {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const dateStr = `${y}-${m}-${d}`;
  const lunar = getLunarDateInfo(y, m, d);

  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
  const isBoth = (hasT && hasL) || (!hasT && !hasL);

  let hasHaoTaiStar = false;
  let hasLocStar = false;

  const checkPerson = (personId: PersonId) => {
    try {
      const profile = personId === 'T' ? profilesData.T : profilesData.L;
      const horo = getDailyHoroscope(profile as any, dateStr);
      for (const ov of horo.daily.palaceOverlays) {
        for (const s of ov.stars) {
          if (s.name.includes('Kình') || s.name.includes('Đà') || s.name.includes('Hao')) {
            hasHaoTaiStar = true;
          }
          if (s.name.includes('Lộc') || s.name.includes('Mã') || s.name.includes('Khôi')) {
            hasLocStar = true;
          }
        }
        for (const mut of ov.mutagens) {
          if (mut.includes('Kỵ')) hasHaoTaiStar = true;
          if (mut.includes('Lộc') || mut.includes('Quyền')) hasLocStar = true;
        }
      }
    } catch {
      // Bỏ qua nếu lỗi nhỏ
    }
  };

  if (isBoth || hasT) checkPerson('T');
  if (isBoth || hasL) checkPerson('L');

  const isCaution = !lunar.isHuangDao && hasHaoTaiStar;

  if (isBoth) {
    return {
      title: 'Tử Vi Tài Bạch Đôi Lứa Hôm Nay',
      advice: isCaution
        ? `Ngày ${lunar.dayCanChi} (${lunar.zhi}) có sao lưu chủ về hao tán nhẹ — Hai bạn nên ưu tiên chi tiêu thiết yếu theo kế hoạch, hạn chế mua sắm bốc đồng.`
        : hasLocStar || lunar.isHuangDao
        ? `Ngày ${lunar.dayCanChi} (${lunar.isHuangDao ? 'Hoàng Đạo' : 'Bình Hòa'}) cát tinh Lộc Tồn chiếu sáng — Khí vận rất tốt để hai bạn đón nguồn thu mới và tích lũy Vàng Nhẫn 9999.`
        : `Ngày ${lunar.dayCanChi} dòng tiền vận hành ổn định — Thích hợp đối chiếu thu chi trong tháng và duy trì kỷ luật tích sản.`,
      luckyHours: 'Giờ Thìn (07h–09h) & Giờ Tỵ (09h–11h)',
      isCaution,
    };
  }

  if (hasT) {
    return {
      title: `Tử Vi Tài Bạch — ${profilesData.T.name} (Mệnh Thiên Phủ)`,
      advice: isCaution
        ? `Hôm nay (${lunar.dayCanChi}) cung Tài Bạch cần lấy sự điềm tĩnh của kho Thiên Phủ làm gốc; cân nhắc kỹ trước khi thanh toán thiết bị hoặc dịch vụ lớn.`
        : `Khí vận ngày ${lunar.dayCanChi} tương trợ Mệnh Thiên Phủ — Thuận lợi đón lộc từ công việc kỹ thuật/AI và tích lũy tài sản bền vững.`,
      luckyHours: 'Giờ Thìn (07h–09h) & Giờ Thân (15h–17h)',
      isCaution,
    };
  }

  return {
    title: `Tử Vi Tài Bạch — ${profilesData.L.name} (Mệnh Liêm Trinh)`,
    advice: isCaution
      ? `Hôm nay (${lunar.dayCanChi}) nên ưu tiên giữ chặt ngân sách cá nhân, tránh mua sắm ngoài dự kiến để bảo toàn nguồn vốn tích lũy.`
      : `Cách cục Tử Phủ Vũ Tướng đắc khí trong ngày ${lunar.dayCanChi} — Vận tài lộc hanh thông, rất cát lành cho doanh thu kinh doanh và tích trữ Vàng Nhẫn 9999.`,
    luckyHours: 'Giờ Tỵ (09h–11h) & Giờ Dậu (17h–19h)',
    isCaution,
  };
}

/**
 * Tính toán lượng vàng dự trữ chung của T và L từ nhật ký Kho Vàng (`gold_vault`).
 * Công thức: Dự trữ hiện tại = Tổng Mua Vào - Tổng Đã Bán Ra.
 */
export function calculateGoldReserveSummary(
  goldLogs: GoldLogEntry[]
): GoldReserveSummary {
  let totalBoughtChi = 0;
  let totalSoldChi = 0;
  let buyCount = 0;
  let sellCount = 0;

  for (const log of goldLogs) {
    const chi = Math.max(0, Number(log.goldChi || 0));
    if (chi <= 0) continue;
    if (log.action === 'sell') {
      totalSoldChi += chi;
      sellCount += 1;
    } else {
      totalBoughtChi += chi;
      buyCount += 1;
    }
  }

  totalBoughtChi = Math.round(totalBoughtChi * 100) / 100;
  totalSoldChi = Math.round(totalSoldChi * 100) / 100;
  const currentReserveChi = Math.max(
    0,
    Math.round((totalBoughtChi - totalSoldChi) * 100) / 100
  );

  return {
    currentReserveChi,
    totalBoughtChi,
    totalSoldChi,
    buyCount,
    sellCount,
  };
}

/** Hợp nhất danh sách nhật ký Kho Vàng theo ID duy nhất */
export function mergeGoldLogEntries(
  localLogs: GoldLogEntry[],
  remoteLogs: GoldLogEntry[]
): GoldLogEntry[] {
  const map = new Map<string, GoldLogEntry>();
  for (const item of localLogs) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of remoteLogs) {
    if (item && item.id && !map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.solarDate.localeCompare(a.solarDate)
  );
}
