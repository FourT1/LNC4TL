// ============================================================================
// trach-nhat/useDayScores.ts — Điểm chung (điểm Lịch hiện) của các ngày trong kết quả.
// Mỗi ngày tốn ~30ms để dựng sao Lưu Nhật nên tính ở Web Worker, xong nhóm nào điền nhóm đó.
// ============================================================================
import { useEffect, useState } from 'react';
import type { DayScore, PersonProfile } from '../../core/types';
import { getProfileFingerprint } from '../../data/profile_store';

const cache = new Map<string, DayScore>();

/** Trả hàm tra điểm theo 'YYYY-MM-DD'; undefined khi chưa tính xong. */
export function useDayScores(dates: string[], profile: PersonProfile | null, enabled: boolean) {
  const [, setFilled] = useState(0);
  const fingerprint = getProfileFingerprint(profile);
  const wanted = dates.join(',');

  useEffect(() => {
    if (!enabled) return;
    const missing = wanted.split(',').filter((d) => d && !cache.has(`${fingerprint}|${d}`));
    if (missing.length === 0) return;
    const worker = new Worker(new URL('../../core/score.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ scores: Array<[string, DayScore]> }>) => {
      for (const [date, score] of e.data.scores) cache.set(`${fingerprint}|${date}`, score);
      setFilled((n) => n + 1);
    };
    worker.onerror = (e) => console.error('[useDayScores] Không tính được điểm chung:', e.message);
    worker.postMessage({ dates: missing, profile });
    // Đổi việc giữa chừng → bỏ hẳn lượt tính cũ
    return () => worker.terminate();
    // `profile` đi theo `fingerprint`: hồ sơ đổi nội dung thì dấu vân tay cũng đổi
  }, [wanted, fingerprint, enabled]);

  return (date: string): DayScore | undefined => cache.get(`${fingerprint}|${date}`);
}
