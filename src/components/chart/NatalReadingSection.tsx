// ============================================================================
// chart/NatalReadingSection.tsx — Luận giải Lá số Tiên Thiên & Vận hạn tháng (mặc định thu gọn)
// ============================================================================
import React from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { NatalAiReadingPayload } from '../../data/natal_ai_readings';

interface NatalReadingSectionProps {
  natalReading: NatalAiReadingPayload;
  readingExpanded: boolean;
  onToggleExpanded: () => void;
}

const NatalReadingSection: React.FC<NatalReadingSectionProps> = ({
  natalReading,
  readingExpanded,
  onToggleExpanded,
}) => (
  <div className="card max-md:rounded-[16px] max-md:p-3.5 border-accent/25 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <BookOpen
            className="w-4 h-4 text-accent-fg shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h3 className="text-sm md:text-base font-bold text-accent-fg">
            {natalReading.title}
          </h3>
        </div>
        {natalReading.subtitle && (
          <p className={`text-xs max-md:text-[14px] text-ink-soft mt-0.5 ${readingExpanded ? '' : 'max-md:hidden'}`}>
            {natalReading.subtitle}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="badge-gold num-tabular">Kỳ {natalReading.periodKey}</span>
        <button
          type="button"
          onClick={onToggleExpanded}
          className="min-h-[44px] md:min-h-0 px-3 md:px-2.5 py-1 rounded-lg bg-paper-sunk hover:bg-line border border-line text-ink-soft text-xs font-medium inline-flex items-center gap-1 transition-colors focus-ring"
        >
          {readingExpanded ? (
            <>
              <ChevronUp className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
              <span>Thu gọn</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
              <span>Mở rộng</span>
            </>
          )}
        </button>
      </div>
    </div>

    {readingExpanded && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-line">
        {natalReading.sections.map((sec, sIdx) => (
          <div
            key={sIdx}
            className="rounded-xl bg-paper-rail/80 border border-line p-3.5 md:p-4 space-y-2"
          >
            <h4 className="text-sm font-bold text-accent-fg">{sec.heading}</h4>
            <div className="space-y-1.5">
              {sec.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm text-ink-soft leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default NatalReadingSection;
