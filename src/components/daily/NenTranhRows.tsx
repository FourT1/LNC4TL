// ============================================================================
// daily/NenTranhRows.tsx — Hai dòng "Nên" / "Tránh", mỗi dòng tối đa 4 việc lớn
// ============================================================================
import React from 'react';
import { pickMajorItems } from '../../core/trach_nhat';
import type { LunarDateInfo } from '../../core/types';

const NenTranhRows: React.FC<{ info: LunarDateInfo }> = ({ info }) => (
  <dl className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-sm leading-snug">
    <dt className="font-bold text-emerald-700">Nên</dt>
    <dd className="text-ink">{pickMajorItems(info.yiList).join(', ') || 'Không có việc nổi bật'}</dd>
    <dt className="font-bold text-red-700">Tránh</dt>
    <dd className="text-ink">{pickMajorItems(info.jiList).join(', ') || 'Không có việc nổi bật'}</dd>
  </dl>
);

export default NenTranhRows;
