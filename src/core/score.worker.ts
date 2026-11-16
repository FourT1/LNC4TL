// score.worker.ts — Tính điểm Trạch Cát cả tháng ngoài main thread
import { scorePaddedMonth } from './trach_cat_engine';

self.onmessage = (e: MessageEvent<{ requestId: number; year: number; month0: number }>) => {
  const { requestId, year, month0 } = e.data;
  try {
    self.postMessage({ requestId, scores: scorePaddedMonth(year, month0) });
  } catch {
    self.postMessage({ requestId, error: true });
  }
};
