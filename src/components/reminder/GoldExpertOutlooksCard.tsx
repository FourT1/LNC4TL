// ============================================================================
// GoldExpertOutlooksCard.tsx — Khối hiển thị 3–5 nhận định giá vàng mới nhất
// của các chuyên gia, chiến lược gia & tổ chức tài chính uy tín thế giới.
// ============================================================================

import React from 'react';
import { ExternalLink, MessageSquareQuote } from 'lucide-react';
import type { GoldExpertOutlook } from '../../core/gold_expert_engine';
import { openExternalUrl } from '../../data/db';

interface GoldExpertOutlooksCardProps {
  outlooks: GoldExpertOutlook[];
}

function fmtHoursAgo(hoursAgo: number): string {
  if (hoursAgo < 1) return 'Vừa xong';
  if (hoursAgo < 24) return `${Math.round(hoursAgo)} giờ trước`;
  return `${Math.round(hoursAgo / 24)} ngày trước`;
}

const GoldExpertOutlooksCard: React.FC<GoldExpertOutlooksCardProps> = ({ outlooks }) => {
  if (!outlooks || outlooks.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl p-4 bg-[#191f2e] border border-amber-400/30 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <MessageSquareQuote className="w-4 h-4 text-amber-400 shrink-0" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            🎙️ Nhận Định Giá Vàng — Chuyên Gia &amp; Tổ Chức Quốc Tế
          </h4>
        </div>
        <span className="text-[11px] text-slate-400 num-tabular">
          {outlooks.length} góc nhìn mới nhất
        </span>
      </div>

      <div className="space-y-2">
        {outlooks.map((ex) => {
          const stanceBadge =
            ex.stance === 'bullish'
              ? {
                  cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                  text: '↑ Tích cực',
                }
              : ex.stance === 'bearish'
                ? {
                    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
                    text: '↓ Thận trọng',
                  }
                : {
                    cls: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
                    text: '• Trung lập',
                  };

          const dateLabel = ex.publishedAt
            ? new Date(ex.publishedAt).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
              })
            : null;

          return (
            <div
              key={ex.id}
              className="p-2.5 rounded-lg bg-[#131722] border border-slate-800 hover:border-amber-500/35 transition-colors space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-white">{ex.expertName}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border ${stanceBadge.cls}`}
                  >
                    {stanceBadge.text}
                  </span>
                  {ex.priceTarget && (
                    <span className="px-1.5 py-0.5 rounded text-[10.5px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35 num-tabular">
                      Mốc {ex.priceTarget}
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] text-slate-500 num-tabular">
                  {fmtHoursAgo(ex.hoursAgo)}
                  {dateLabel ? ` • ${dateLabel}` : ''}
                </span>
              </div>

              <p className="text-xs font-semibold text-slate-100 leading-snug">{ex.title}</p>

              {ex.summary && ex.summary !== ex.title && (
                <p className="text-[11.5px] text-slate-400 leading-relaxed line-clamp-2">
                  {ex.summary}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                <span className="text-slate-500 font-semibold truncate">Nguồn: {ex.source}</span>
                <a
                  href={ex.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    void openExternalUrl(ex.url);
                  }}
                  className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  Xem bài gốc
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GoldExpertOutlooksCard;
