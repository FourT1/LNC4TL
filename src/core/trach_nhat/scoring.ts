// ============================================================================
// trach_nhat/scoring.ts — Chấm điểm 1 ngày theo việc mục tiêu
//   1. Việc mục tiêu nằm trong Nghi (宜) / Kỵ (忌) — có trọng số.
//   2. Hoàng Đạo / Hắc Đạo.  3. 12 Trực.  4. 28 Sao.
//   5–7. Bộ lọc người dùng: Rằm, cuối tuần, bắt buộc Hoàng Đạo.  8. Đại kỵ.
//   9. Xung/hại/hợp tuổi chủ tài khoản & đối phương (mục Hôn nhân).
// ============================================================================
import { isValidBirthTimeIndex, validateSolarBirthDate } from '../auth';
import {
  CRITICAL_KY_PENALTY,
  CRITICAL_KY_SCORE_CAP,
  CRITICAL_WEIGHT,
  HAN_TO_CATEGORY,
  ITEM_WEIGHT,
  SCORE,
  TRUC_TOT,
  TRUC_XAU,
  hanToViet,
  scoreToDoManh,
  scoreToNhan,
} from './constants';
import { isWeekend, startOfDay, toDateKey } from './date_helpers';
import { getDayContext, type DayContext } from './day_context';
import { evaluatePartnerMarriageLiuNhat } from './partner';
import { buildTuoiInfoFromSolarDate, getDayChi, getQuanHeTuoi } from './tuoi';
import type {
  LyDoDiem,
  NgayTotResult,
  QuanHeTuoiItem,
  TieuChiLoc,
  TuoiInfo,
  TuoiLoc,
  ViecTrongDiem,
} from './types';

/** Chấm điểm 1 ngày từ dữ liệu lịch đã dựng sẵn (dùng lại cho nhiều nhóm việc). */
export function scoreWithContext(date: Date, ctx: DayContext, tieuChi: TieuChiLoc): NgayTotResult {
  const { info, nghi, ky } = ctx;
  const lyDo: LyDoDiem[] = [];
  const viecNen: ViecTrongDiem[] = [];
  const viecTranh: ViecTrongDiem[] = [];
  let diem: number = SCORE.base;
  let scoreCap: number = 100;

  const cats = tieuChi.categories;

  // 1) Việc mục tiêu có trong Nghi / Kỵ — cộng và trừ ĐỘC LẬP, có trọng số.
  if (cats.length > 0) {
    const catSet = new Set(cats);
    const seenNghi = new Set<string>();
    const seenKy = new Set<string>();
    let hitPoints = 0;
    let missPoints = 0;
    let hitCount = 0;
    let missCount = 0;
    const criticalKyNames: string[] = [];

    for (const v of nghi) {
      if (seenNghi.has(v)) continue;
      const catsOf = HAN_TO_CATEGORY.get(v);
      if (!catsOf || !catsOf.some((c) => catSet.has(c))) continue;
      seenNghi.add(v);
      hitCount += 1;
      hitPoints += SCORE.nghiPerWeight * (ITEM_WEIGHT[v] ?? 1);
      viecNen.push({ han: v, vi: hanToViet(v), loai: 'nghi' });
    }

    for (const v of ky) {
      if (seenKy.has(v)) continue;
      const catsOf = HAN_TO_CATEGORY.get(v);
      if (!catsOf || !catsOf.some((c) => catSet.has(c))) continue;
      seenKy.add(v);
      missCount += 1;
      const w = ITEM_WEIGHT[v] ?? 1;
      missPoints += SCORE.kyPerWeight * w;
      if (w >= CRITICAL_WEIGHT) criticalKyNames.push(hanToViet(v));
      viecTranh.push({ han: v, vi: hanToViet(v), loai: 'ky' });
    }

    if (hitCount > 0) {
      const bonus = Math.min(SCORE.nghiMax, hitPoints);
      diem += bonus;
      lyDo.push({
        huong: 'cong',
        text: `${hitCount} việc thuộc nhóm đang chọn nằm trong mục Nghi`,
        diem: bonus,
      });
    }

    if (missCount > 0) {
      const pen = Math.min(SCORE.kyMax, missPoints);
      diem -= pen;
      lyDo.push({
        huong: 'tru',
        text: `${missCount} việc thuộc nhóm đang chọn nằm trong mục Kỵ`,
        diem: -pen,
      });
    }

    if (hitCount === 0 && missCount === 0) {
      diem += SCORE.noMatch;
      lyDo.push({
        huong: 'tru',
        text: 'Ngày không nhắc tới việc đang tìm (trung tính)',
        diem: SCORE.noMatch,
      });
    }

    // Việc trọng yếu nằm trong Kỵ → trừ thêm và chặn điểm tối đa.
    if (criticalKyNames.length > 0) {
      diem -= CRITICAL_KY_PENALTY;
      scoreCap = Math.min(scoreCap, CRITICAL_KY_SCORE_CAP);
      lyDo.push({
        huong: 'tru',
        text: `Việc trọng yếu nằm trong mục Kỵ (${criticalKyNames.join(', ')}) — điểm tối đa ${CRITICAL_KY_SCORE_CAP}`,
        diem: -CRITICAL_KY_PENALTY,
      });
    }

    // "Dư sự vật thủ": chỉ nên làm đúng việc đã ghi, việc khác bớt tốt.
    if (hitCount === 0 && (nghi.includes('馀事勿取') || nghi.includes('余事勿取'))) {
      diem += SCORE.duSuVatThu;
      lyDo.push({
        huong: 'tru',
        text: 'Ngày "Dư sự vật thủ" — chỉ nên làm việc đã ghi',
        diem: SCORE.duSuVatThu,
      });
    }
  }

  // 2) Hoàng Đạo / Hắc Đạo
  if (info.isHuangDao) {
    diem += SCORE.hoangDao;
    lyDo.push({ huong: 'cong', text: 'Ngày Hoàng Đạo', diem: SCORE.hoangDao });
  } else {
    diem += SCORE.hacDao;
    lyDo.push({ huong: 'tru', text: 'Ngày Hắc Đạo', diem: SCORE.hacDao });
  }

  // 3) 12 Trực
  const trucText = String(info.zhi || '');
  if (TRUC_TOT.has(trucText)) {
    diem += SCORE.trucTot;
    lyDo.push({
      huong: 'cong',
      text: `Trực ${trucText} — thuận cho nhiều việc`,
      diem: SCORE.trucTot,
    });
  } else if (TRUC_XAU.has(trucText)) {
    diem += SCORE.trucXau;
    lyDo.push({
      huong: 'tru',
      text: `Trực ${trucText} — nên thận trọng`,
      diem: SCORE.trucXau,
    });
  }

  // 4) 28 Tú
  const xiuText = String(info.xiu || '');
  const xiuLuck = String(info.xiuLuck || '');
  if (xiuLuck.includes('Cát') || xiuLuck.includes('吉')) {
    diem += SCORE.saoCat;
    lyDo.push({
      huong: 'cong',
      text: `Nhị thập bát tú: ${xiuText} (${xiuLuck})`,
      diem: SCORE.saoCat,
    });
  } else if (xiuLuck.includes('Hung') || xiuLuck.includes('凶')) {
    diem += SCORE.saoHung;
    lyDo.push({
      huong: 'tru',
      text: `Nhị thập bát tú: ${xiuText} (${xiuLuck})`,
      diem: SCORE.saoHung,
    });
  }

  // 5) Rằm (chỉ khi người dùng bật bộ lọc)
  if (tieuChi.chiNgayRam) {
    if (info.lunarDay === 15) {
      diem += SCORE.ramBonus;
      lyDo.push({ huong: 'cong', text: 'Đúng ngày Rằm (âm lịch 15)', diem: SCORE.ramBonus });
    } else {
      diem += SCORE.ramPenalty;
      lyDo.push({ huong: 'tru', text: 'Không phải ngày Rằm', diem: SCORE.ramPenalty });
    }
  }

  // 6) Cuối tuần (chỉ khi người dùng bật bộ lọc)
  if (tieuChi.chiCuoiTuan) {
    if (isWeekend(date)) {
      diem += SCORE.weekendBonus;
      lyDo.push({ huong: 'cong', text: 'Rơi vào cuối tuần', diem: SCORE.weekendBonus });
    } else {
      diem += SCORE.weekendPenalty;
      lyDo.push({ huong: 'tru', text: 'Ngày trong tuần', diem: SCORE.weekendPenalty });
    }
  }

  // 7) Bắt buộc Hoàng Đạo
  if (tieuChi.chiHoangDao && !info.isHuangDao) {
    diem += SCORE.forceHoangDaoPenalty;
    lyDo.push({
      huong: 'tru',
      text: 'Bắt buộc Hoàng Đạo nhưng ngày này là Hắc Đạo',
      diem: SCORE.forceHoangDaoPenalty,
    });
  }

  // 8) Đại kỵ
  if (ky.includes('诸事不宜')) {
    diem += SCORE.chuSuBatNghi;
    lyDo.push({
      huong: 'tru',
      text: 'Ngày "Chư sự bất nghi" — đại kỵ mọi việc',
      diem: SCORE.chuSuBatNghi,
    });
  }

  // 9) Xét xung/hại/hợp Chi tuổi chủ tài khoản & đối phương (mục Hôn nhân)
  const tuoiLoc: TuoiLoc = tieuChi.tuoiLoc ?? 'none';
  const quanHeTuoi: QuanHeTuoiItem[] = [];
  let biXungTuoi = false;
  const dayChi = getDayChi(info);
  const dateKey = toDateKey(date);

  const applyTuoiCheck = (tInfo: TuoiInfo | null): void => {
    if (!tInfo) return;
    const qh = getQuanHeTuoi(tInfo.chi, dayChi);
    if (!qh) return;
    quanHeTuoi.push({ label: tInfo.label, chi: tInfo.chi, quanHe: qh });
    if (qh === 'lucXung') {
      biXungTuoi = true;
      diem += SCORE.tuoiLucXung;
      lyDo.push({
        huong: 'tru',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Xung với ngày (${dayChi})`,
        diem: SCORE.tuoiLucXung,
      });
    } else if (qh === 'lucHai') {
      diem += SCORE.tuoiLucHai;
      lyDo.push({
        huong: 'tru',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Hại với ngày (${dayChi})`,
        diem: SCORE.tuoiLucHai,
      });
    } else if (qh === 'lucHop') {
      diem += SCORE.tuoiLucHop;
      lyDo.push({
        huong: 'cong',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Lục Hợp với ngày (${dayChi})`,
        diem: SCORE.tuoiLucHop,
      });
    } else if (qh === 'tamHop') {
      diem += SCORE.tuoiTamHop;
      lyDo.push({
        huong: 'cong',
        text: `Tuổi ${tInfo.label} (${tInfo.canChi}) Tam Hợp với ngày (${dayChi})`,
        diem: SCORE.tuoiTamHop,
      });
    }
  };

  if (tuoiLoc === 'self' && tieuChi.userProfile?.solarBirthDate) {
    const selfTuoi = buildTuoiInfoFromSolarDate(
      tieuChi.userProfile.solarBirthDate,
      tieuChi.userProfile.name || 'Bản mệnh',
    );
    applyTuoiCheck(selfTuoi);
  }

  // Riêng danh mục Hôn nhân có đối phương tạm thời hợp lệ:
  // (i) Luôn xét xung/hợp tuổi năm của Đối phương.
  // (ii) Nếu có giờ sinh Âm lịch (0..12), xét thêm sao Lưu Nhật tại cung Mệnh & Phu Thê của đối phương.
  if (
    cats.includes('honNhan') &&
    tieuChi.partnerTemp?.solarBirthDate &&
    validateSolarBirthDate(tieuChi.partnerTemp.solarBirthDate)
  ) {
    const partnerTuoi = buildTuoiInfoFromSolarDate(
      tieuChi.partnerTemp.solarBirthDate,
      'Đối phương',
    );
    applyTuoiCheck(partnerTuoi);

    if (isValidBirthTimeIndex(tieuChi.partnerTemp.birthTimeIndex)) {
      const partnerLiuNhat = evaluatePartnerMarriageLiuNhat(tieuChi.partnerTemp, dateKey);
      if (partnerLiuNhat) {
        diem += partnerLiuNhat.diem;
        lyDo.push(partnerLiuNhat);
      }
    }
  }

  const rawScore = Math.round(diem);
  diem = Math.max(0, Math.min(scoreCap, rawScore));
  // Nếu bị chặn trần, ghi thêm dòng để tổng các lý do khớp với điểm hiển thị.
  if (rawScore > diem) {
    lyDo.push({
      huong: 'tru',
      text: `Điểm gốc ${rawScore} bị giới hạn tối đa ${diem} vì việc trọng yếu nằm trong Kỵ`,
      diem: diem - rawScore,
    });
  }
  const doManh = scoreToDoManh(diem);

  return {
    solarYear: date.getFullYear(),
    solarMonth: date.getMonth() + 1,
    solarDay: date.getDate(),
    dateKey,
    dayOfWeek: info.dayOfWeek,
    dowIndex: date.getDay(),
    info,
    diem,
    doManh,
    nhan: scoreToNhan(diem),
    lyDo,
    viecNen,
    viecTranh,
    tietKhi: info.jieQi || '',
    truc: trucText,
    nhiThapBatTu: xiuText,
    nhiThapBatTuMo: xiuLuck,
    hoangDao: !!info.isHuangDao,
    tuoiLoc,
    quanHeTuoi,
    biXungTuoi,
  };
}

export function evaluateDay(date: Date, tieuChi: TieuChiLoc): NgayTotResult {
  const d = startOfDay(date);
  return scoreWithContext(d, getDayContext(d), tieuChi);
}
