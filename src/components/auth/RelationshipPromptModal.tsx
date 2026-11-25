import React from 'react';
import { Heart, User, Users, X } from 'lucide-react';
import ModalShell from '../shared/ModalShell';

interface RelationshipPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSolo: () => void;
  onSelectFamily: () => void;
}

/**
 * Popup hỏi phân luồng đăng ký tài khoản ("Bạn đã có vợ/người yêu chưa?").
 */
const RelationshipPromptModal: React.FC<RelationshipPromptModalProps> = ({
  isOpen,
  onClose,
  onSelectSolo,
  onSelectFamily,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-md"
      panelClassName="rounded-2xl bg-slate-900 border border-amber-500/40 shadow-2xl overflow-hidden animate-palette-in"
    >
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-r from-rose-950/40 via-slate-900 to-amber-950/35">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-400" />
          <h3 className="text-sm font-bold text-white">Đăng Ký Tài Khoản</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4 text-center">
        <p className="text-base font-bold text-amber-200">Bạn đã có vợ/người yêu chưa?</p>
        <p className="text-xs text-slate-400 leading-relaxed">
          Chọn đúng tình trạng để Lưu Nhật Các mở không gian cá nhân hoặc không gian gia đình phù hợp cho bạn.
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onSelectSolo}
            className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 font-bold text-xs flex flex-col items-center gap-1 transition-all"
          >
            <User className="w-4 h-4 text-rose-400" />
            <span>Chưa có</span>
            <span className="text-[10px] font-normal text-slate-400">Vào Đăng ký mình ên</span>
          </button>

          <button
            type="button"
            onClick={onSelectFamily}
            className="py-2.5 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-bold text-xs flex flex-col items-center gap-1 transition-all"
          >
            <Users className="w-4 h-4 text-sky-400" />
            <span>Đã có rồi</span>
            <span className="text-[10px] font-normal text-slate-400">Vào Đăng Ký Gia Đình</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default RelationshipPromptModal;
