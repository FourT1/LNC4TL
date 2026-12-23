// ============================================================================
// trach-nhat/ResultsSection.tsx — Cột kết quả: tiêu đề, chế độ xếp, gợi ý theo
// từng việc, danh sách thẻ ngày (nhóm theo tháng khi chọn "Theo tháng")
// ============================================================================
import React from 'react';
import { CalendarDays } from 'lucide-react';
import { formatDMY } from '../../core/calendar_engine';
import type { PersonProfile } from '../../core/types';
import { useIsMobileViewport } from '../shared/useIsMobileViewport';
import BestPerCategory from './BestPerCategory';
import DayCard from './DayCard';
import { toDate } from './dateHelpers';
import { useDayScores } from './useDayScores';
import type { TrachNhatSearch } from './useTrachNhatSearch';

export interface ResultsSectionProps {
  search: TrachNhatSearch;
  userProfile: PersonProfile | null;
  onDateSelect: (date: Date) => void;
  onAddEvent: (date: Date, title?: string) => void;
}

const ResultsSection: React.FC<ResultsSectionProps> = ({
  search,
  userProfile,
  onDateSelect,
  onAddEvent,
}) => {
  const {
    results,
    rangeUsed,
    sortMode,
    setSortMode,
    best,
    bestOpen,
    toggleBest,
    grouped,
    expandedKey,
    toggleExpanded,
    eventTitle,
    visibleCount,
    showMore,
  } = search;
  const isMobile = useIsMobileViewport();
  const dayScoreOf = useDayScores(
    grouped.flatMap((g) => g.days.map((r) => r.dateKey)),
    userProfile,
    isMobile
  );

  return (
    <section className="p-4 sm:p-5 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">Kết quả</h3>
          <p className="text-xs max-md:text-[14px] max-md:leading-5 text-ink-mute mt-0.5">
            {results
              ? `${results.length} ngày phù hợp`
              : 'Chưa tìm — bấm “Tìm ngày đẹp” để bắt đầu'}
            {rangeUsed && (
              <span className="max-sm:block num-tabular">
                <span className="max-sm:hidden"> · </span>
                {formatDMY(rangeUsed.from)} – {formatDMY(rangeUsed.to)}
              </span>
            )}
          </p>
        </div>

        {results && results.length > 1 && (
          <div className="flex items-center gap-0.5 bg-paper-rail border border-line rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setSortMode('score')}
              aria-pressed={sortMode === 'score'}
              className={`px-2.5 py-1 rounded-md text-xs max-md:text-[14px] font-medium transition-colors ${
                sortMode === 'score'
                  ? 'bg-accent/20 text-accent-fg'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              Xếp hạng
            </button>
            <button
              type="button"
              onClick={() => setSortMode('date')}
              aria-pressed={sortMode === 'date'}
              className={`px-2.5 py-1 rounded-md text-xs max-md:text-[14px] font-medium transition-colors ${
                sortMode === 'date'
                  ? 'bg-accent/20 text-accent-fg'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              Theo tháng
            </button>
          </div>
        )}
      </div>

      {/* Gợi ý theo từng việc */}
      <BestPerCategory
        best={best}
        bestOpen={bestOpen}
        onToggle={toggleBest}
        onDateSelect={onDateSelect}
      />

      {!results ? (
        <div className="rounded-xl border border-dashed border-line/60 py-12 text-center">
          <CalendarDays className="w-8 h-8 text-ink-mute mx-auto mb-2" />
          <p className="text-sm text-ink-soft">Chưa có kết quả</p>
          <p className="text-xs text-ink-mute mt-1">
            Chọn nhóm việc, khoảng ngày rồi bấm “Tìm ngày đẹp”.
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line/60 py-12 text-center">
          <p className="text-sm font-medium text-ink-soft">
            Không có ngày nào đạt bộ lọc hiện tại
          </p>
          <p className="text-xs text-ink-mute mt-1 leading-relaxed">
            Thử hạ mức tối thiểu, tăng khoảng ngày hoặc bỏ bớt điều kiện lọc.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div key={group.key}>
              {group.label && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {group.label}
                  </span>
                  <div className="flex-1 h-px bg-paper-sunk" />
                  <span className="text-[11px] max-md:text-[12px] text-ink-mute">{group.days.length} ngày</span>
                </div>
              )}
              <div className="space-y-2">
                {group.days.map((r, idx) => (
                  <DayCard
                    key={r.dateKey}
                    r={r}
                    mobile={isMobile}
                    dayScore={dayScoreOf(r.dateKey)}
                    rank={sortMode === 'score' ? idx + 1 : undefined}
                    expanded={expandedKey === r.dateKey}
                    onToggle={() => toggleExpanded(r.dateKey)}
                    onPick={() => onDateSelect(toDate(r))}
                    onAdd={() => onAddEvent(toDate(r), eventTitle)}
                  />
                ))}
              </div>
            </div>
          ))}

          {visibleCount < results.length && (
            <button type="button" onClick={showMore} className="btn-secondary w-full">
              Xem thêm {Math.min(40, results.length - visibleCount)} ngày
            </button>
          )}
        </div>
      )}

      <p className="mt-4 text-[11px] max-md:text-[14px] text-ink-mute leading-relaxed">
        Điểm cao hơn nghĩa là nhiều tiêu chí thuận hơn — không phải bảo đảm tuyệt đối. Nên
        đối chiếu thêm với tuổi, phương hướng và phong tục địa phương.
      </p>
    </section>
  );
};

export default ResultsSection;
