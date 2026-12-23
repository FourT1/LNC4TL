// ============================================================================
// daily/QuickJournalCard.tsx — Ghi chú nghiệm lý của ngày đang xem và nút thêm nhật ký
// ============================================================================
import React from 'react';
import { Plus } from 'lucide-react';
import type { JournalEntry } from '../../core/types';

interface QuickJournalCardProps {
  journals: JournalEntry[];
  onAdd: () => void;
}

const QuickJournalCard: React.FC<QuickJournalCardProps> = ({ journals, onAdd }) => (
  <div className="card-glass max-md:rounded-[16px] max-md:p-3.5">
    <div className="flex items-center justify-between gap-2 mb-2">
      <h4 className="text-sm font-bold text-ink">📝 Ghi chú nghiệm lý</h4>
      <button
        type="button"
        onClick={onAdd}
        className="btn-primary btn-quiet max-md:min-h-[44px] max-md:px-3 text-xs py-1 px-2 inline-flex items-center justify-center gap-1 focus-ring"
      >
        <Plus className="w-3.5 h-3.5 md:w-3 md:h-3" strokeWidth={1.5} /> Thêm
      </button>
    </div>
    {journals.length > 0 ? (
      <div className="space-y-2">
        {journals.map((j, i) => (
          <div
            key={j.id ?? i}
            className="text-sm leading-relaxed bg-paper-sunk/50 rounded-lg px-3 py-2.5 border border-line/30 min-w-0 break-words"
          >
            {j.mood && <span className="mr-1">{j.mood}</span>}
            <span className="text-ink-soft">{j.content}</span>
          </div>
        ))}
      </div>
    ) : (
      <p className="text-xs md:text-sm text-ink-mute">Chưa có ghi chú nào cho ngày này.</p>
    )}
  </div>
);

export default QuickJournalCard;
