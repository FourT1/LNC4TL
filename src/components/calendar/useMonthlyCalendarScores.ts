import { useState, useEffect, useCallback, useRef } from 'react';
import type { DayScore, LunarDateInfo, PersonProfile } from '../../core/types';
import { getLunarDateInfo } from '../../core/calendar_engine';
import { formatIsoDate } from '../../core/date_utils';
import { scorePaddedMonth, type DatedDayScore } from '../../core/trach_cat_engine';
import { getProfileFingerprint } from '../../data/profile_store';

/** Bộ nhớ đệm điểm Trạch Cát tháng gắn theo dấu vân tay hồ sơ cá nhân */
const scoreCache = new Map<string, DatedDayScore[]>();

/**
 * Custom hook tính điểm Trạch Cát tháng cho cá nhân trên Web Worker
 * (hỗ trợ cả trạng thái chưa nhập ngày/giờ sinh, có fallback + cache theo hồ sơ).
 */
export function useMonthlyCalendarScores(
  currentYear: number,
  currentMonth: number,
  profile: PersonProfile | null
) {
  const [dayScores, setDayScores] = useState<Map<string, DayScore>>(new Map());
  const [lunarDays, setLunarDays] = useState<Map<string, LunarDateInfo>>(new Map());
  const [loading, setLoading] = useState(true);

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const profileRef = useRef<PersonProfile | null>(profile);
  profileRef.current = profile;

  const profileFingerprint = getProfileFingerprint(profile);

  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('../../core/score.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      workerRef.current = null;
    }
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const computeScores = useCallback(
    (
      y: number,
      m0: number,
      activeProfile: PersonProfile | null,
      fingerprint: string
    ): Promise<DatedDayScore[] | null> => {
      const cacheKey = `${y}-${String(m0 + 1).padStart(2, '0')}:${fingerprint}`;
      const cached = scoreCache.get(cacheKey);
      if (cached) return Promise.resolve(cached);

      const fallback = () => {
        const scores = scorePaddedMonth(y, m0, activeProfile);
        scoreCache.set(cacheKey, scores);
        return scores;
      };

      const worker = workerRef.current;
      if (!worker) return Promise.resolve(fallback());

      const requestId = ++reqIdRef.current;
      return new Promise((resolve) => {
        const cleanup = () => {
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
        };
        const onMessage = (
          e: MessageEvent<{ requestId: number; scores?: DatedDayScore[]; error?: boolean }>
        ) => {
          if (e.data.requestId !== requestId) return;
          cleanup();
          if (requestId !== reqIdRef.current) return resolve(null);
          if (e.data.error || !e.data.scores) return resolve(fallback());
          scoreCache.set(cacheKey, e.data.scores);
          resolve(e.data.scores);
        };
        const onError = () => {
          cleanup();
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          resolve(requestId === reqIdRef.current ? fallback() : null);
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({ requestId, year: y, month0: m0, profile: activeProfile });
      });
    },
    []
  );

  const loadMonthGrid = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setLoading(true);
      try {
        const scoreMap = new Map<string, DayScore>();
        const lunarMap = new Map<string, LunarDateInfo>();

        const startDate = new Date(currentYear, currentMonth, -6);
        const endDate = new Date(currentYear, currentMonth + 1, 7);

        for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
          const key = formatIsoDate(d);
          try {
            const lunar = getLunarDateInfo(d.getFullYear(), d.getMonth() + 1, d.getDate());
            lunarMap.set(key, lunar);
          } catch {
            // Bỏ qua lỗi cục bộ nếu ngày ngoài phạm vi
          }
        }
        if (isCancelled()) return;
        setLunarDays(lunarMap);

        const scores = await computeScores(
          currentYear,
          currentMonth,
          profileRef.current,
          profileFingerprint
        );
        if (isCancelled() || !scores) return;
        for (const item of scores) {
          scoreMap.set(item.date, item.score);
        }
        setDayScores(scoreMap);
      } catch (err) {
        console.error('Calendar load error:', err);
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [currentYear, currentMonth, profileFingerprint, computeScores]
  );

  useEffect(() => {
    let cancelled = false;
    void loadMonthGrid(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadMonthGrid]);

  return { dayScores, lunarDays, loading };
}
