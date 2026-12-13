// ============================================================================
// vendor/animate-ui/SplittingText.tsx — chữ hiện lần lượt từng ký tự / từ.
// Chép từ Animate UI `primitives/texts/splitting` (MIT + Commons Clause,
// Copyright (c) 2025 Elliot Sutton — xem LICENSE.md), chỉnh cho React 18:
//  - bỏ prop `ref` kiểu React 19, bỏ hệ "tempo/motion tokens" nội bộ;
//  - giảm chuyển động → hiện ngay, không chạy hiệu ứng.
// ============================================================================
import * as React from 'react';
import {
  motion,
  type HTMLMotionProps,
  type TargetAndTransition,
  type Transition,
  type Variants,
} from 'motion/react';
import {
  splitGraphemes,
  useIsInView,
  useShouldReduceMotion,
  VISUALLY_HIDDEN,
  type UseIsInViewOptions,
} from './utils';

export type SplittingTextProps = Omit<
  HTMLMotionProps<'span'>,
  'children' | 'initial' | 'animate' | 'transition'
> & {
  text: string;
  type?: 'chars' | 'words';
  initial?: TargetAndTransition;
  animate?: TargetAndTransition;
  transition?: Transition;
  /** Khoảng trễ giữa hai mảnh (giây). */
  stagger?: number;
  /** Trễ trước khi bắt đầu (ms). */
  delay?: number;
  disableAnimation?: boolean;
} & UseIsInViewOptions;

const DEFAULT_INITIAL: TargetAndTransition = { x: 150, opacity: 0 };
const DEFAULT_ANIMATE: TargetAndTransition = { x: 0, opacity: 1 };
const DEFAULT_TRANSITION: Transition = { duration: 0.7, ease: 'easeOut' };
const DEFAULT_STAGGER = { chars: 0.05, words: 0.2 } as const;
const PIECE_STYLE: React.CSSProperties = { display: 'inline-block' };

export const SplittingText: React.FC<SplittingTextProps> = ({
  text,
  type = 'chars',
  initial = DEFAULT_INITIAL,
  animate = DEFAULT_ANIMATE,
  transition = DEFAULT_TRANSITION,
  stagger,
  delay = 0,
  inView = false,
  inViewMargin = '0px',
  inViewOnce = true,
  disableAnimation = false,
  ...props
}) => {
  const { ref, isInView } = useIsInView<HTMLSpanElement>({ inView, inViewOnce, inViewMargin });
  const reduce = useShouldReduceMotion();
  const still = disableAnimation || reduce;
  const step = stagger ?? DEFAULT_STAGGER[type];
  const baseDelay = delay / 1000 + (transition.delay ?? 0);

  const itemVariants: Variants = {
    hidden: still ? animate : initial,
    visible: (i: number) => ({
      ...animate,
      transition: still ? { duration: 0 } : { ...transition, delay: baseDelay + i * step },
    }),
  };

  const piece = (content: React.ReactNode, i: number, style = PIECE_STYLE) => (
    <motion.span key={i} custom={i} variants={itemVariants} style={style}>
      {content}
    </motion.span>
  );

  let visual: React.ReactNode;
  if (type === 'words') {
    const tokens = text.match(/\S+\s*/g) ?? [];
    visual = tokens.map((token, i) => (
      <React.Fragment key={`word-${i}`}>
        {piece(token.trim(), i)}
        {/\s$/.test(token) ? ' ' : null}
      </React.Fragment>
    ));
  } else {
    let charIndex = 0;
    visual = text.split(/(\s+)/).map((token, wi) => {
      if (!token) return null;
      if (/^\s+$/.test(token)) return <span key={`space-${wi}`}>{token}</span>;
      return (
        <span key={`word-${wi}`} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
          {splitGraphemes(token).map((char) =>
            piece(char, charIndex++, { ...PIECE_STYLE, whiteSpace: 'pre' }),
          )}
        </span>
      );
    });
  }

  return (
    <motion.span
      ref={ref}
      data-slot="splitting-text"
      initial="hidden"
      animate={isInView || still ? 'visible' : 'hidden'}
      {...props}
    >
      <span aria-hidden="true">{visual}</span>
      <span style={VISUALLY_HIDDEN}>{text}</span>
    </motion.span>
  );
};
