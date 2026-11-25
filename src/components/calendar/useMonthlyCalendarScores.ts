import { useState, useEffect, useCallback, useRef } from 'react';
import type { CoupleDayScore, LunarDateInfo } from '../../core/types';
import { getLunarDateInfo } from '../../core/calendar_engine';
import { formatIsoDate } from '../../core/date_utils';
import { scorePaddedMonth } from '../../core/trach_cat_engine';
import profilesData from '../../data/profiles.json';

const hashStr = (s: string): string => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

const profileHash = hashStr(JSON.stringify(profilesData));
const scoreCache = new Map<string, CoupleDayScore[]>();

/**
 * Custom hook tính điểm Trạch Cát tháng trên Web Worker (có fallback + bộ nhớ đệm theo hồ sơ).
 */
export function useMonthlyCalendarScores(currentYear: number, currentMonth: number) {
  const [dayScores, setDayScores] = useState<Map<string, CoupleDayScore>>(new Map());
  const [lunarDays, setLunarDays] = useState<Map<string, LunarDateInfo>>(new Map());
  const [loading, setLoading] = useState(true);

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);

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

  const computeScores = useCallback((y: number, m0: number): Promise<CoupleDayScore[] | null> => {
    const cacheKey = `${y}-${String(m0 + 1).padStart(2, '0')}${profileHash}`;
    const cached = scoreCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const fallback = () => {
      const scores = scorePaddedMonth(y, m0);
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
        e: MessageEvent<{ requestId: number; scores?: CoupleDayScore[]; error?: boolean }>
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
      worker.postMessage({ requestId, year: y, month0: m0 });
    });
  }, []);

  const loadMonthGrid = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setLoading(true);
      try {
        const scoreMap = new Map<string, CoupleDayScore>();
        const lunarMap = new Map<string, LunarDateInfo>();

        const startDate = new Date(currentYear, currentMonth, -6);
        const endDate = new Date(currentYear, currentMonth + 1, 7);

        for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
          const key = formatIsoDate(d);
          try {
            const lunar = getLunarDateInfo(d.getFullYear(), d.getMonth() + 1, d.getDate());
            lunarMap.set(key, lunar);
          } catch {
            // Skip errors
          }
        }
        if (isCancelled()) return;
        setLunarDays(lunarMap);

        const scores = await computeScores(currentYear, currentMonth);
        if (isCancelled() || !scores) return;
        for (const s of scores) scoreMap.set(s.date, s);
        setDayScores(scoreMap);
      } catch (err) {
        console.error('Calendar load error:', err);
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [currentYear, currentMonth, computeScores]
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
