import React, { useEffect } from 'react';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  panelClassName?: string;
  backdropClassName?: string;
  closeOnBackdropClick?: boolean;
  closeOnEsc?: boolean;
  busy?: boolean;
}

/**
 * Khung lớp phủ Modal dùng chung: nền tối mờ, chặn click xuyên panel và đóng bằng phím Esc.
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
}) => {
  useEffect(() => {
    if (!isOpen || !closeOnEsc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeOnEsc, busy, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={backdropClassName}
      onClick={() => {
        if (closeOnBackdropClick && !busy) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClass} ${panelClassName}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

export default ModalShell;
