// ============================================================================
// trach-nhat/useTrachNhatSearch.ts — State bộ lọc + kết quả tìm ngày tốt.
// Chỉ gọi engine (findGoodDays, bestDayPerCategory), không tự tính lịch.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_EVENT_TITLE,
  bestDayPerCategory,
  buildTuoiInfoFromSolarDate,
  findGoodDays,
} from '../../core/trach_nhat_engine';
import type {
  DoManh,
  NgayTotResult,
  PartnerTempInput,
  TuoiLoc,
  ViecCategory,
} from '../../core/trach_nhat_engine';
import { UNKNOWN_BIRTH_TIME_INDEX, validateSolarBirthDate } from '../../core/auth';
import type { PersonProfile } from '../../core/types';
import { addDays, parseIso, resultMonthKey, toIso } from './dateHelpers';

/** Số dòng hiển thị mỗi lần (ban đầu và mỗi lần bấm "Xem thêm"). */
const PAGE_SIZE = 40;

export type SortMode = 'score' | 'date';
export type BestPerCategory = ReturnType<typeof bestDayPerCategory>;

export interface ResultGroup {
  key: string;
  label: string;
  days: NgayTotResult[];
}

export function useTrachNhatSearch(selectedDate: Date, userProfile: PersonProfile | null) {
  const hasValidSelfBirth = Boolean(
    userProfile?.solarBirthDate && validateSolarBirthDate(userProfile.solarBirthDate)
  );
  const defaultTuoi: TuoiLoc = hasValidSelfBirth ? 'self' : 'none';
  // Mặc định đối phương khác giới với chủ hồ sơ.
  const defaultPartnerGender: '男' | '女' = userProfile?.gender === '女' ? '男' : '女';

  const [cats, setCats] = useState<ViecCategory[]>(['honNhan']);
  const [startIso, setStartIso] = useState(() => toIso(selectedDate));
  const [rangeDays, setRangeDays] = useState(90);
  const [minLevel, setMinLevel] = useState<DoManh>('kha');
  const [onlyHuangDao, setOnlyHuangDao] = useState(false);
  const [onlyWeekend, setOnlyWeekend] = useState(false);
  const [onlyRam, setOnlyRam] = useState(false);
  const [tuoiLoc, setTuoiLoc] = useState<TuoiLoc>(defaultTuoi);

  // Thông tin đối phương tạm thời (chỉ phục vụ mục Hôn nhân, tự động huỷ khi đóng panel)
  const [partnerBirthDate, setPartnerBirthDate] = useState('');
  const [partnerGender, setPartnerGender] = useState<'男' | '女'>(defaultPartnerGender);
  const [partnerBirthTimeIndex, setPartnerBirthTimeIndex] = useState<number>(
    UNKNOWN_BIRTH_TIME_INDEX
  );

  const [results, setResults] = useState<NgayTotResult[] | null>(null);
  const [rangeUsed, setRangeUsed] = useState<{ from: Date; to: Date } | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('score');
  const [error, setError] = useState('');

  const [bestOpen, setBestOpen] = useState(false);
  const [best, setBest] = useState<BestPerCategory | null>(null);

  const mountedRef = useRef(false);

  const startDate = useMemo(() => parseIso(startIso), [startIso]);
  // Ngày kết thúc = ngày bắt đầu + (số ngày − 1), tối thiểu 1 ngày.
  const endDate = useMemo(
    () => (startDate ? addDays(startDate, Math.max(1, rangeDays) - 1) : null),
    [startDate, rangeDays]
  );

  const selfTuoiInfo = useMemo(
    () =>
      userProfile?.solarBirthDate
        ? buildTuoiInfoFromSolarDate(userProfile.solarBirthDate, userProfile.name)
        : null,
    [userProfile?.solarBirthDate, userProfile?.name]
  );

  const hasHonNhan = cats.includes('honNhan');
  const partnerTrimmed = partnerBirthDate.trim();
  const isPartnerDateValid = partnerTrimmed !== '' && validateSolarBirthDate(partnerTrimmed);

  const partnerTuoiInfo = useMemo(
    () => (isPartnerDateValid ? buildTuoiInfoFromSolarDate(partnerTrimmed, 'Đối phương') : null),
    [isPartnerDateValid, partnerTrimmed]
  );

  const activePartnerTemp = useMemo<PartnerTempInput | null>(() => {
    if (!hasHonNhan || !isPartnerDateValid) return null;
    return {
      solarBirthDate: partnerTrimmed,
      gender: partnerGender,
      birthTimeIndex: partnerBirthTimeIndex,
    };
  }, [hasHonNhan, isPartnerDateValid, partnerTrimmed, partnerGender, partnerBirthTimeIndex]);

  const clearPartnerTemp = useCallback(() => {
    setPartnerBirthDate('');
    setPartnerGender(defaultPartnerGender);
    setPartnerBirthTimeIndex(UNKNOWN_BIRTH_TIME_INDEX);
  }, [defaultPartnerGender]);

  const toggleCat = (cat: ViecCategory) => {
    setCats((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  const runSearch = useCallback(() => {
    if (cats.length === 0) {
      setError('Hãy chọn ít nhất một nhóm việc.');
      return;
    }
    if (!startDate) {
      setError('Ngày bắt đầu không hợp lệ.');
      return;
    }
    if (hasHonNhan && partnerTrimmed !== '' && !isPartnerDateValid) {
      setError(
        'Ngày sinh đối phương chưa đúng định dạng dd/mm/yyyy (hoặc bấm Xoá nhanh nếu chưa dùng).'
      );
      return;
    }

    setError('');
    try {
      const to = addDays(startDate, Math.max(1, rangeDays) - 1);
      const found = findGoodDays({
        categories: cats,
        doManhToiThieu: minLevel,
        chiHoangDao: onlyHuangDao,
        chiCuoiTuan: onlyWeekend,
        chiNgayRam: onlyRam,
        tuoiLoc,
        userProfile,
        partnerTemp: activePartnerTemp,
        tuNgay: startDate,
        denNgay: to,
      });
      setResults(found);
      setRangeUsed({ from: startDate, to });
      setVisibleCount(PAGE_SIZE);
      setExpandedKey(null);
      setBest(null);
      setBestOpen(false);
    } catch (err) {
      console.error('[TrachNhatPanel] Lỗi khi tìm ngày:', err);
      setError('Có lỗi khi tính toán. Vui lòng thử lại.');
      setResults([]);
    }
  }, [
    cats,
    startDate,
    hasHonNhan,
    partnerTrimmed,
    isPartnerDateValid,
    rangeDays,
    minLevel,
    onlyHuangDao,
    onlyWeekend,
    onlyRam,
    tuoiLoc,
    userProfile,
    activePartnerTemp,
  ]);

  // Tự tìm một lần khi mở panel.
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    runSearch();
  }, [runSearch]);

  const handleReset = () => {
    setCats(['honNhan']);
    setStartIso(toIso(selectedDate));
    setRangeDays(90);
    setMinLevel('kha');
    setOnlyHuangDao(false);
    setOnlyWeekend(false);
    setOnlyRam(false);
    setTuoiLoc(defaultTuoi);
    clearPartnerTemp();
    setResults(null);
    setRangeUsed(null);
    setBest(null);
    setBestOpen(false);
    setExpandedKey(null);
    setVisibleCount(PAGE_SIZE);
    setSortMode('score');
    setError('');
  };

  // Bộ lọc đổi thì gợi ý "ngày tốt nhất" cũ không còn đúng → xoá để tính lại.
  useEffect(() => {
    setBest(null);
    setBestOpen(false);
  }, [
    cats,
    startIso,
    rangeDays,
    minLevel,
    onlyHuangDao,
    onlyWeekend,
    onlyRam,
    tuoiLoc,
    userProfile,
    activePartnerTemp,
  ]);

  const toggleBest = () => {
    if (best) {
      setBestOpen((v) => !v);
      return;
    }
    if (!startDate) return;
    try {
      const list = bestDayPerCategory(startDate, addDays(startDate, Math.max(1, rangeDays) - 1), {
        doManhToiThieu: minLevel,
        chiHoangDao: onlyHuangDao,
        chiCuoiTuan: onlyWeekend,
        chiNgayRam: onlyRam,
        tuoiLoc,
        userProfile,
        partnerTemp: activePartnerTemp,
      });
      setBest(list);
      setBestOpen(true);
    } catch (err) {
      console.error('[TrachNhatPanel] Lỗi khi gợi ý ngày:', err);
      setError('Không tính được gợi ý ngày. Vui lòng thử lại.');
    }
  };

  // "Xếp hạng": điểm giảm dần trên toàn bộ khoảng.
  // "Theo tháng": ngày tăng dần, rồi mới cắt 40 dòng đầu.
  const ordered = useMemo(() => {
    if (!results) return [];
    const list =
      sortMode === 'date'
        ? [...results].sort((a, b) => a.dateKey.localeCompare(b.dateKey))
        : results;
    return list.slice(0, visibleCount);
  }, [results, visibleCount, sortMode]);

  const grouped = useMemo<ResultGroup[]>(() => {
    if (sortMode === 'score') {
      return ordered.length > 0 ? [{ key: 'rank', label: '', days: ordered }] : [];
    }

    const map = new Map<string, NgayTotResult[]>();
    for (const r of ordered) {
      const key = resultMonthKey(r);
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, days]) => ({
      key,
      label: `Tháng ${days[0].solarMonth}/${days[0].solarYear}`,
      days,
    }));
  }, [ordered, sortMode]);

  const eventTitle = cats.length > 0 ? CATEGORY_EVENT_TITLE[cats[0]] : 'Sự kiện';

  const showMore = () => setVisibleCount((n) => n + PAGE_SIZE);
  const toggleExpanded = (key: string) =>
    setExpandedKey((prev) => (prev === key ? null : key));

  return {
    // Bộ lọc
    cats,
    toggleCat,
    startIso,
    setStartIso,
    rangeDays,
    setRangeDays,
    endDate,
    minLevel,
    setMinLevel,
    onlyHuangDao,
    setOnlyHuangDao,
    onlyWeekend,
    setOnlyWeekend,
    onlyRam,
    setOnlyRam,
    tuoiLoc,
    setTuoiLoc,
    selfTuoiInfo,
    // Đối phương tạm (Hôn nhân)
    hasHonNhan,
    defaultPartnerGender,
    partnerBirthDate,
    setPartnerBirthDate,
    partnerGender,
    setPartnerGender,
    partnerBirthTimeIndex,
    setPartnerBirthTimeIndex,
    partnerTuoiInfo,
    clearPartnerTemp,
    // Hành động
    error,
    runSearch,
    handleReset,
    // Kết quả
    results,
    rangeUsed,
    visibleCount,
    showMore,
    expandedKey,
    toggleExpanded,
    sortMode,
    setSortMode,
    grouped,
    eventTitle,
    best,
    bestOpen,
    toggleBest,
  };
}

export type TrachNhatSearch = ReturnType<typeof useTrachNhatSearch>;
