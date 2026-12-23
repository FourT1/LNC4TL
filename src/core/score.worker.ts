// score.worker.ts — Tính điểm Trạch Cát ngoài main thread cho hồ sơ cá nhân:
// cả tháng (lưới Lịch) hoặc một danh sách ngày (kết quả Tìm Ngày Đẹp)
import type { DayScore, PersonProfile } from './types';
import { scoreDayForPerson, scorePaddedMonth } from './trach_cat_engine';

interface MonthRequest {
  requestId: number;
  year: number;
  month0: number;
  profile?: PersonProfile | null;
}

interface DatesRequest {
  /** Các ngày 'YYYY-MM-DD' */
  dates: string[];
  profile?: PersonProfile | null;
}

/** Trả dần từng nhóm ngày để thẻ kết quả có điểm sớm */
const DATES_PER_MESSAGE = 5;

self.onmessage = (e: MessageEvent<MonthRequest | DatesRequest>) => {
  if ('dates' in e.data) {
    const { dates, profile } = e.data;
    for (let i = 0; i < dates.length; i += DATES_PER_MESSAGE) {
      const scores = dates.slice(i, i + DATES_PER_MESSAGE).map((date): [string, DayScore] => {
        const [y, m, d] = date.split('-').map(Number);
        return [date, scoreDayForPerson(y, m, d, profile)];
      });
      self.postMessage({ scores });
    }
    return;
  }

  const { requestId, year, month0, profile } = e.data;
  try {
    self.postMessage({ requestId, scores: scorePaddedMonth(year, month0, profile) });
  } catch {
    self.postMessage({ requestId, error: true });
  }
};
