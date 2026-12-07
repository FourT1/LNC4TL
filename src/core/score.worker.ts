// score.worker.ts — Tính điểm Trạch Cát cả tháng ngoài main thread cho hồ sơ cá nhân
import type { PersonProfile } from './types';
import { scorePaddedMonth } from './trach_cat_engine';

self.onmessage = (
  e: MessageEvent<{
    requestId: number;
    year: number;
    month0: number;
    profile?: PersonProfile | null;
  }>,
) => {
  const { requestId, year, month0, profile } = e.data;
  try {
    self.postMessage({ requestId, scores: scorePaddedMonth(year, month0, profile) });
  } catch {
    self.postMessage({ requestId, error: true });
  }
};
