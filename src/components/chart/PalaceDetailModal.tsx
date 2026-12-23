// ============================================================================
// chart/PalaceDetailModal.tsx — Popup chi tiết sao của một cung (chỉ desktop)
// ============================================================================
import React from 'react';
import { X } from 'lucide-react';
import type { PalaceData, StarData } from '../../core/types';
import { getStarDesc } from './chart_helpers';

interface PalaceDetailModalProps {
  palace: PalaceData;
  profileName: string;
  /** Sao Lưu Nhật phủ lên cung (không truyền khi xem Tiên Thiên) */
  overlayStars?: StarData[];
  onClose: () => void;
}

const PalaceDetailModal: React.FC<PalaceDetailModalProps> = ({
  palace,
  profileName,
  overlayStars,
  onClose,
}) => {
  const allStars = [
    ...palace.majorStars.map((s) => ({ ...s, category: 'Chính tinh' })),
    ...palace.minorStars.map((s) => ({ ...s, category: 'Phụ tinh' })),
    ...palace.adjectiveStars.map((s) => ({ ...s, category: 'Tạp diệu' })),
  ];

  return (
    <div
      className="hidden md:flex fixed inset-0 z-40 items-center justify-center p-6 bg-ink/25 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-paper-rail border border-line rounded-xl shadow-2xl max-h-[85vh] overflow-y-auto leading-relaxed"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line/50 sticky top-0 bg-paper-rail">
          <div>
            <h3 className="text-base font-bold text-ink">
              {palace.name} — {profileName}
            </h3>
            <p className="text-sm text-ink-soft">{palace.ganZhi}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-soft hover:text-ink focus-ring"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {allStars.length === 0 ? (
            <p className="text-sm text-ink-mute">Không có sao trong cung này</p>
          ) : (
            allStars.map((star, i) => {
              const desc = getStarDesc(star.name);
              return (
                <div
                  key={i}
                  className="bg-paper-sunk/50 rounded-lg px-4 py-3 border border-line/30"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base text-ink font-medium">{star.name}</span>
                      <span className="text-sm text-ink-mute">{star.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {star.brightness && (
                        <span
                          className={`text-sm ${
                            star.brightness === 'Miếu' || star.brightness === '廟'
                              ? 'text-emerald-700'
                              : star.brightness === 'Vượng' || star.brightness === '旺'
                              ? 'text-sky-700'
                              : star.brightness === 'Đắc' || star.brightness === '得'
                              ? 'text-accent-fg'
                              : star.brightness === 'Hãm' || star.brightness === '陷'
                              ? 'text-red-700'
                              : 'text-ink-soft'
                          }`}
                        >
                          {star.brightness}
                        </span>
                      )}
                      {star.mutagen && (
                        <span
                          className={`text-sm font-bold ${
                            star.mutagen === 'Lộc' || star.mutagen === '禄'
                              ? 'text-emerald-700'
                              : star.mutagen === 'Quyền' || star.mutagen === '权'
                              ? 'text-red-700'
                              : star.mutagen === 'Khoa' || star.mutagen === '科'
                              ? 'text-sky-700'
                              : 'text-orange-700'
                          }`}
                        >
                          Hóa {star.mutagen}
                        </span>
                      )}
                    </div>
                  </div>
                  {desc && (
                    <p className="text-base text-ink-soft mt-1 leading-relaxed">{desc}</p>
                  )}
                </div>
              );
            })
          )}

          {/* Sao Lưu Nhật */}
          {overlayStars && (
            <div className="pt-2 border-t border-sky-600/20">
              <h4 className="text-sm font-bold text-sky-700 mb-2">Sao Lưu Nhật</h4>
              {overlayStars.map((star, i) => {
                const desc = getStarDesc(star.name);
                return (
                  <div
                    key={`ov-${i}`}
                    className="bg-sky-600/5 rounded-lg px-3 py-2 border border-sky-600/20 mb-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-sky-700 font-medium">{star.name}</span>
                      {star.brightness && (
                        <span className="text-sm text-ink-soft">{star.brightness}</span>
                      )}
                    </div>
                    {desc && (
                      <p className="text-base text-ink-soft mt-1 leading-relaxed">{desc}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PalaceDetailModal;
