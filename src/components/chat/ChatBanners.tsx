import React from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { formatSessionTime, type ModalGatewayError } from './chat_utils';

/** Banner báo phiên trò chuyện đang bị tạm khoá do kiểm duyệt. */
export const ChatLockBanner: React.FC<{ lockedUntil: number }> = ({ lockedUntil }) => (
  <div className="mx-6 mt-3 px-4 py-3 rounded-xl bg-red-100/55 border border-red-600/45 flex items-start gap-2.5 text-xs text-red-700 shrink-0">
    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
    <div className="leading-relaxed">
      <p className="font-bold text-accent-fg">Phiên trò chuyện đang tạm dừng</p>
      <p className="text-red-700 mt-0.5">
        Để giữ không gian trao đổi lịch sự và tôn trọng, phiên trò chuyện và tính năng
        tạo phiên mới tạm khóa đến{' '}
        <strong className="text-accent-fg">
          {formatSessionTime(new Date(lockedUntil).toISOString())}
        </strong>
        . Bạn vui lòng quay lại sau thời gian trên.
      </p>
    </div>
  </div>
);

interface ChatGatewayErrorBannerProps {
  error: ModalGatewayError;
  isAdmin: boolean;
  thinking: boolean;
  onRetry: () => void;
}

/** Banner lỗi AI Gateway: người dùng thường chỉ thấy thông báo chung, Admin thấy chi tiết. */
export const ChatGatewayErrorBanner: React.FC<ChatGatewayErrorBannerProps> = ({
  error,
  isAdmin,
  thinking,
  onRetry,
}) => (
  <div className="mx-6 mt-3 px-4 py-3 rounded-xl bg-red-100/50 border border-red-600/45 flex items-center justify-between gap-3 text-xs text-red-700 shrink-0">
    <div className="flex items-start gap-2.5 min-w-0">
      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" strokeWidth={1.5} />
      <div className="min-w-0 space-y-1 leading-relaxed break-words">
        {!isAdmin ? (
          <p className="font-semibold text-accent-fg">
            Tính năng Đại Sư Tử Vi AI tạm thời gián đoạn. Vui lòng liên hệ Admin để khắc phục.
          </p>
        ) : error.category === 'api_or_model' ? (
          <>
            <p className="font-bold text-accent-fg">
              Lỗi API Key trên Supabase Vault hoặc cấu hình Model AI
            </p>
            <p className="whitespace-pre-wrap text-red-700">{error.message}</p>
            <p className="text-ink-soft">
              Vui lòng kiểm tra lại API Key hoặc cấu hình Model tại{' '}
              <strong className="text-accent-fg">
                Cài Đặt Tài Khoản → AI Gateway
              </strong>
              .
            </p>
          </>
        ) : (
          <>
            <p className="font-bold text-red-700">
              Lỗi kết nối hệ thống / phản hồi từ Edge Function AI
            </p>
            <p className="text-ink-soft">
              Vui lòng kiểm tra trạng thái Edge Function hoặc cấu hình nguồn AI đám mây tại{' '}
              <strong className="text-accent-fg">
                Cài Đặt Tài Khoản → AI Gateway
              </strong>
              .
            </p>
            <p className="whitespace-pre-wrap text-[11px] max-md:text-[12px] text-ink-soft font-mono">
              Chi tiết kỹ thuật: {error.message}
            </p>
          </>
        )}
      </div>
    </div>
    <button
      type="button"
      disabled={thinking}
      onClick={onRetry}
      className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-on font-bold text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-50"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${thinking ? 'animate-spin' : ''}`} />
      <span>Thử lại</span>
    </button>
  </div>
);
