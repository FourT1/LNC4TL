// ============================================================================
// vendor/animate-ui/Particles.tsx — vụn hạt bung ra từ một điểm.
// Chép từ Animate UI `primitives/effects/particles` (MIT + Commons Clause,
// Copyright (c) 2025 Elliot Sutton — xem LICENSE.md), chỉnh cho React 18:
//  - bỏ prop `ref` kiểu React 19, bỏ `asChild/Slot`, context dùng createContext thường;
//  - giảm chuyển động → không vẽ hạt.
// ============================================================================
import * as React from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { useIsInView, useShouldReduceMotion, type UseIsInViewOptions } from './utils';

type Side = 'top' | 'bottom' | 'left' | 'right';
type Align = 'start' | 'center' | 'end';

const ParticlesContext = React.createContext<{ animate: boolean; isInView: boolean } | null>(null);

function useParticles() {
  const ctx = React.useContext(ParticlesContext);
  if (!ctx) throw new Error('ParticlesEffect phải nằm trong <Particles>');
  return ctx;
}

export type ParticlesProps = Omit<HTMLMotionProps<'div'>, 'children'> & {
  animate?: boolean;
  children: React.ReactNode;
} & UseIsInViewOptions;

export function Particles({
  animate = true,
  inView = false,
  inViewMargin = '0px',
  inViewOnce = true,
  children,
  style,
  ...props
}: ParticlesProps) {
  const { ref, isInView } = useIsInView<HTMLDivElement>({ inView, inViewOnce, inViewMargin });
  return (
    <ParticlesContext.Provider value={{ animate, isInView }}>
      <motion.div ref={ref} style={{ position: 'relative', ...style }} {...props}>
        {children}
      </motion.div>
    </ParticlesContext.Provider>
  );
}

export type ParticlesEffectProps = Omit<HTMLMotionProps<'div'>, 'children'> & {
  side?: Side;
  align?: Align;
  count?: number;
  radius?: number;
  spread?: number;
  duration?: number;
  holdDelay?: number;
  sideOffset?: number;
  alignOffset?: number;
  delay?: number;
};

export function ParticlesEffect({
  side = 'top',
  align = 'center',
  count = 6,
  radius = 30,
  spread = 360,
  duration = 0.8,
  holdDelay = 0.05,
  sideOffset = 0,
  alignOffset = 0,
  delay = 0,
  transition,
  style,
  ...props
}: ParticlesEffectProps) {
  const { animate, isInView } = useParticles();
  const reduce = useShouldReduceMotion();

  const isVertical = side === 'top' || side === 'bottom';
  const alignPct = align === 'start' ? '0%' : align === 'end' ? '100%' : '50%';
  const top = isVertical
    ? side === 'top'
      ? `calc(0% - ${sideOffset}px)`
      : `calc(100% + ${sideOffset}px)`
    : `calc(${alignPct} + ${alignOffset}px)`;
  const left = isVertical
    ? `calc(${alignPct} + ${alignOffset}px)`
    : side === 'left'
      ? `calc(0% - ${sideOffset}px)`
      : `calc(100% + ${sideOffset}px)`;

  const containerStyle: React.CSSProperties = {
    position: 'absolute',
    top,
    left,
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  };

  // Chia đều góc: vòng tròn đủ 360° thì chia cho count, cung hở thì chia cho count-1.
  const fullCircle = spread % 360 === 0 && spread !== 0;
  const angleStep =
    (spread * (Math.PI / 180)) / (fullCircle ? Math.max(1, count) : Math.max(1, count - 1));

  return (
    <AnimatePresence>
      {animate &&
        isInView &&
        !reduce &&
        [...Array(count)].map((_, i) => {
          const angle = i * angleStep;
          const x = Math.round(Math.cos(angle) * radius * 100) / 100;
          const y = Math.round(Math.sin(angle) * radius * 100) / 100;
          return (
            <motion.div
              key={i}
              style={{ ...containerStyle, ...style }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ x: `${x}px`, y: `${y}px`, scale: [0, 1, 0], opacity: [0, 1, 0] }}
              transition={{ duration, delay: delay + i * holdDelay, ease: 'easeOut', ...transition }}
              {...props}
            />
          );
        })}
    </AnimatePresence>
  );
}
