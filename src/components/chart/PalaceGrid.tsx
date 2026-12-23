// ============================================================================
// chart/PalaceGrid.tsx — Lưới Tinh Bàn 4×4: 12 cung ở viền ngoài, ô giữa truyền từ ngoài vào
// ============================================================================
import React from 'react';
import type { PalaceData } from '../../core/types';
import PalaceCard from '../PalaceCard';
import { Particles, ParticlesEffect } from '../vendor/animate-ui/Particles';
import { palaceGridPositions, type PalaceOverlayMap } from './chart_helpers';

interface PalaceGridProps {
  palaces: PalaceData[];
  activeIdx: number | null;
  overlayData: PalaceOverlayMap | null;
  /** Lần bung vụn vàng gần nhất: cung nào và đếm số lần */
  burst: { idx: number; n: number };
  /** Nội dung ô Thiên Bàn 2×2 ở giữa */
  center: React.ReactNode;
  onPalaceClick: (idx: number) => void;
}

const PalaceGrid: React.FC<PalaceGridProps> = ({
  palaces,
  activeIdx,
  overlayData,
  burst,
  center,
  onPalaceClick,
}) => {
  const grid: (React.ReactNode | null)[][] = [
    [null, null, null, null],
    [null, null, null, null],
    [null, null, null, null],
    [null, null, null, null],
  ];

  palaces.forEach((palace, idx) => {
    if (idx >= 12) return;
    const pos = palaceGridPositions[idx];
    const overlay = overlayData?.get(idx);
    const card = (
      <PalaceCard
        key={idx}
        palace={palace}
        isActive={activeIdx === idx}
        onClick={() => onPalaceClick(idx)}
        overlay={overlay}
      />
    );
    grid[pos.row][pos.col] = (
      // Vụn vàng bung từ giữa cung vừa chạm (Animate UI · particles)
      <Particles key={idx} className="h-full min-w-0" animate={burst.idx === idx}>
        {card}
        <ParticlesEffect
          key={`fx-${burst.n}`}
          count={10}
          radius={46}
          duration={0.9}
          holdDelay={0.02}
          style={{ top: '50%' }}
          className="w-1.5 h-1.5 rounded-full bg-accent-hover shadow-[0_0_6px_rgba(138,90,28,0.5)] z-20"
        />
      </Particles>
    );
  });

  return (
    <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-1 md:gap-2 auto-rows-[minmax(88px,auto)] md:auto-rows-[minmax(160px,auto)] w-full min-w-0">
      {grid[0].map((cell, col) => (
        <div key={`0-${col}`} className="min-w-0 h-full">
          {cell}
        </div>
      ))}
      <div className="min-w-0 h-full">{grid[1][0]}</div>
      {center}
      <div className="min-w-0 h-full">{grid[1][3]}</div>
      <div className="min-w-0 h-full">{grid[2][0]}</div>
      <div className="min-w-0 h-full">{grid[2][3]}</div>
      {grid[3].map((cell, col) => (
        <div key={`3-${col}`} className="min-w-0 h-full">
          {cell}
        </div>
      ))}
    </div>
  );
};

export default PalaceGrid;
