// ============================================================================
// daily/useDayReading.ts — Dữ liệu của một ngày: âm lịch, điểm, sao Lưu Nhật, sự kiện,
// ghi chú và luận giải AI. Dùng chung cho Nhật Vận (Windows) và Hôm Nay (điện thoại).
// ============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { hasFullNatalProfile } from '../../core/auth';
import { getLunarDateInfo } from '../../core/calendar_engine';
import { formatIsoDate } from '../../core/date_utils';
import { scoreDayForPerson } from '../../core/trach_cat_engine';
import { getDailyHoroscope, getNatalChart } from '../../core/tuvi_engine';
import type {
  CalendarEvent,
  DailyHoroscope,
  DayScore,
  JournalEntry,
  LunarDateInfo,
  NatalChart,
  PersonProfile,
} from '../../core/types';
import { getEventsByDate, getJournalsByDate } from '../../data/db';
import {
  buildDailyAiReading,
  fetchMasterDailyAiReading,
  type DailyAiReadingResult,
} from '../../data/natal_ai_readings';
import { getProfileFingerprint } from '../../data/profile_store';

/** `dataVersion` tăng lên thì nạp lại (vd. vừa đồng bộ xong từ máy chủ). */
export function useDayReading(date: Date, activeProfile: PersonProfile | null, dataVersion = 0) {
  const profileFp = getProfileFingerprint(activeProfile);
  /** Hồ sơ đủ ngày giờ sinh để dựng lá số */
  const canRenderNatal = hasFullNatalProfile(activeProfile);
  const dateStr = formatIsoDate(date);

  const [lunarInfo, setLunarInfo] = useState<LunarDateInfo | null>(null);
  const [horoscope, setHoroscope] = useState<DailyHoroscope | null>(null);
  const [dayScore, setDayScore] = useState<DayScore | null>(null);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const y = date.getFullYear();
      const m = date.getMonth() + 1;
      const d = date.getDate();
      const dateIztro = `${y}-${m}-${d}`;

      const [lunar, horo, score, evts, jnls] = await Promise.allSettled([
        Promise.resolve(getLunarDateInfo(y, m, d)),
        Promise.resolve(
          activeProfile && canRenderNatal ? getDailyHoroscope(activeProfile, dateIztro) : null
        ),
        Promise.resolve(scoreDayForPerson(y, m, d, activeProfile)),
        getEventsByDate(dateStr),
        getJournalsByDate(dateStr),
      ]);

      setLunarInfo(lunar.status === 'fulfilled' ? lunar.value : null);
      setHoroscope(horo.status === 'fulfilled' ? horo.value : null);
      setDayScore(score.status === 'fulfilled' ? score.value : null);
      setEvents(evts.status === 'fulfilled' ? evts.value : []);
      setJournals(jnls.status === 'fulfilled' ? jnls.value : []);
    } catch (err) {
      console.error('[useDayReading] Tải dữ liệu ngày thất bại:', err);
    } finally {
      setLoading(false);
    }
  }, [date, dateStr, activeProfile, canRenderNatal]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  const reloadJournals = async () => {
    setJournals(await getJournalsByDate(dateStr));
  };

  const natalChart = useMemo<NatalChart | null>(() => {
    if (!activeProfile || !canRenderNatal) return null;
    try {
      return getNatalChart(activeProfile);
    } catch {
      return null;
    }
  }, [activeProfile, canRenderNatal]);

  const baseDailyAi = useMemo<DailyAiReadingResult | null>(() => {
    if (!activeProfile) return null;
    try {
      return buildDailyAiReading(date, activeProfile);
    } catch (err) {
      console.error('[useDayReading] buildDailyAiReading error:', err);
      return null;
    }
  }, [date, activeProfile]);

  // Kết quả "Luận sâu" qua AI Gateway, chỉ dùng cho đúng ngày và hồ sơ đã hỏi
  const aiScopeKey = `${dateStr}:${profileFp}`;
  const [upgradedAi, setUpgradedAi] = useState<{ key: string; data: DailyAiReadingResult } | null>(null);
  const [upgradingAi, setUpgradingAi] = useState(false);
  const dailyAi = upgradedAi && upgradedAi.key === aiScopeKey ? upgradedAi.data : baseDailyAi;

  const upgradeDailyAi = async () => {
    if (!activeProfile || upgradingAi) return;
    setUpgradingAi(true);
    try {
      const data = await fetchMasterDailyAiReading(date, activeProfile);
      setUpgradedAi({ key: aiScopeKey, data });
    } catch (err) {
      console.error('[useDayReading] fetchMasterDailyAiReading error:', err);
    } finally {
      setUpgradingAi(false);
    }
  };

  return {
    dateStr,
    canRenderNatal,
    lunarInfo,
    horoscope,
    dayScore,
    journals,
    events,
    loading,
    natalChart,
    dailyAi,
    upgradingAi,
    upgradeDailyAi,
    reloadJournals,
  };
}
