import React from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from './useKeyboardShortcut';

export type MobileModalVariant = 'center' | 'sheet' | 'fullscreen';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  panelClassName?: string;
  backdropClassName?: string;
  closeOnBackdropClick?: boolean;
  closeOnEsc?: boolean;
  busy?: boolean;
  mobileVariant?: MobileModalVariant;
}

/**
 * Khung lớp phủ Modal dùng chung: nền tối mờ, chặn click xuyên panel và đóng bằng phím Esc.
 * Hỗ trợ biến thể Mobile (< 768px): 'center' (mặc định), 'sheet' (Bottom Sheet bo 24px), 'fullscreen' (100dvh).
 */
const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
  panelClassName = 'bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden',
  backdropClassName = 'fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4',
  closeOnBackdropClick = true,
  closeOnEsc = true,
  busy = false,
  mobileVariant = 'center',
}) => {
  // Đóng bằng phím Esc (bỏ qua khi đang bận xử lý)
  useEscapeKey(() => {
    if (!busy) onClose();
  }, isOpen && closeOnEsc);

  if (!isOpen) return null;

  const mobileBackdropExtra =
    mobileVariant === 'sheet'
      ? ' max-md:items-end max-md:p-0'
      : mobileVariant === 'fullscreen'
        ? ' max-md:p-0'
        : '';

  const mobilePanelExtra =
    mobileVariant === 'sheet'
      ? ' max-md:max-w-none max-md:rounded-t-[24px] max-md:rounded-b-none max-md:max-h-[92dvh] max-md:pb-[env(safe-area-inset-bottom)]'
      : mobileVariant === 'fullscreen'
        ? ' max-md:max-w-none max-md:h-[100dvh] max-md:max-h-[100dvh] max-md:rounded-none max-md:border-0'
        : '';

  // Render thẳng vào document.body: nếu để trong <main> (relative z-10 tạo stacking context
  // riêng) thì z-50 của lớp phủ bị thanh trên và thanh 4 tab Mobile vẽ đè lên.
  return createPortal(
    <div
      className={`${backdropClassName}${mobileBackdropExtra}`}
      onClick={() => {
        if (closeOnBackdropClick && !busy) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClass} ${panelClassName}${mobilePanelExtra}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
};

export default ModalShell;
