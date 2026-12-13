import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar } from 'lucide-react';
import type { JournalEntry, CalendarEvent } from '../core/types';
import { formatDMY, getLunarDateInfo } from '../core/calendar_engine';
import { addEvent, updateEvent, saveJournal } from '../data/db';
import { isValidYmd, parseDmy, toIsoDate, type YmdParts } from '../core/shared/date_format';
import { useEscapeKey } from './shared/useKeyboardShortcut';

export interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'journal' | 'event';
  date: string;
  /** Tiêu đề gợi ý khi mở form tạo mới (dùng cho luồng Trạch Nhật) */
  initialTitle?: string;
  /** Bản ghi hiện có khi mở chế độ chỉnh sửa */
  existingEntry?: JournalEntry | CalendarEvent;
  /** Gọi lại sau khi đã lưu thành công vào SQLite cho tài khoản hiện tại */
  onSaved?: (savedSolarDate: string) => Promise<void> | void;
}

const moods = ['😊', '😐', '😢', '😤', '🥰', '😴', '🤔', '😎'];

const eventTypes: { value: CalendarEvent['type']; label: string }[] = [
  { value: 'anniversary', label: 'Kỷ niệm' },
  { value: 'birthday', label: 'Sinh nhật' },
  { value: 'event', label: 'Sự kiện' },
  { value: 'note', label: 'Ghi chú' },
];

/** Ngày có thật và năm trong khoảng 1900–2100 → chuỗi ISO 'yyyy-mm-dd'; ngược lại null. */
const toIsoIfValid = ({ year, month, day }: YmdParts): string | null =>
  isValidYmd(year, month, day) && year >= 1900 && year <= 2100
    ? toIsoDate(year, month, day)
    : null;

/**
 * Hộp thoại thêm / sửa Sự kiện & Nhật ký nghiệm lý cho tài khoản cá nhân hiện tại.
 */
const JournalModal: React.FC<JournalModalProps> = ({
  isOpen,
  onClose,
  mode,
  date,
  initialTitle,
  existingEntry,
  onSaved,
}) => {
  // Trạng thái Nhật ký
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [tags, setTags] = useState('');

  // Trạng thái Sự kiện
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<CalendarEvent['type']>('event');
  const [isRecurring, setIsRecurring] = useState(false);

  // Trường dùng chung
  const [solarDate, setSolarDate] = useState(date);
  const [dmyInput, setDmyInput] = useState(() => formatDMY(date));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const hiddenPickerRef = useRef<HTMLInputElement>(null);

  // Điền sẵn dữ liệu khi chỉnh sửa hoặc đặt lại form khi thêm mới
  useEffect(() => {
    const activeDate = existingEntry?.solarDate || date;
    setSolarDate(activeDate);
    setDmyInput(formatDMY(activeDate));
    setSaving(false);

    if (!existingEntry) {
      setContent('');
      setMood('');
      setTags('');
      setTitle(mode === 'event' ? initialTitle ?? '' : '');
      setDescription('');
      setEventType('event');
      setIsRecurring(false);
      setError('');
      return;
    }

    if (mode === 'journal') {
      const entry = existingEntry as JournalEntry;
      setContent(entry.content || '');
      setMood(entry.mood || '');
      setTags(entry.tags || '');
    } else {
      const entry = existingEntry as CalendarEvent;
      setTitle(entry.title || '');
      setDescription(entry.description || '');
      setEventType(entry.type || 'event');
      setIsRecurring(entry.isRecurring || false);
    }
    setError('');
  }, [existingEntry, mode, isOpen, initialTitle, date]);

  // Xử lý khi người dùng chọn ngày từ lịch native
  const handleNativePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value; // YYYY-MM-DD
    if (val) {
      setSolarDate(val);
      setDmyInput(formatDMY(val));
      setError('');
    }
  };

  // Xử lý khi người dùng gõ trực tiếp dd/mm/yyyy
  const handleDmyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDmyInput(raw);
    const parts = parseDmy(raw);
    const iso = parts && toIsoIfValid(parts);
    if (iso) {
      setSolarDate(iso);
      setError('');
    }
  };

  const handleDmyBlur = () => {
    const parts = parseDmy(dmyInput);
    const iso = parts && toIsoIfValid(parts);
    if (iso) {
      setSolarDate(iso);
      setDmyInput(formatDMY(iso));
      return;
    }
    if (solarDate) {
      setDmyInput(formatDMY(solarDate));
    }
  };

  // Âm lịch tương ứng với ngày đang chọn
  const lunarText = useMemo(() => {
    if (!solarDate) return '';
    const [y, m, d] = solarDate.split('-').map(Number);
    if (!y || !m || !d) return '';
    try {
      const info = getLunarDateInfo(y, m, d);
      return `${info.lunarDayName} ${info.lunarMonthName} (Năm ${info.yearCanChi}) • Ngày ${info.dayCanChi}`;
    } catch {
      return '';
    }
  }, [solarDate]);

  // Esc để đóng modal
  useEscapeKey(onClose, isOpen);

  const handleSave = async () => {
    if (saving) return;
    let finalSolarDate = solarDate;
    const parts = parseDmy(dmyInput);
    if (parts) {
      const iso = toIsoIfValid(parts);
      if (iso) {
        finalSolarDate = iso;
      } else {
        setError('Ngày không hợp lệ (vui lòng nhập dạng dd/mm/yyyy)');
        return;
      }
    } else if (!finalSolarDate) {
      setError('Vui lòng nhập ngày theo định dạng dd/mm/yyyy');
      return;
    }

    if (mode === 'journal' && !content.trim()) {
      setError('Vui lòng nhập nội dung nhật ký');
      return;
    }
    if (mode === 'event' && !title.trim()) {
      setError('Vui lòng nhập tiêu đề sự kiện');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (mode === 'journal') {
        await saveJournal({
          id: existingEntry?.id,
          solarDate: finalSolarDate,
          content: content.trim(),
          mood,
          tags: tags.trim(),
        });
      } else if (typeof existingEntry?.id === 'number' && existingEntry.id > 0) {
        await updateEvent({
          id: existingEntry.id,
          solarDate: finalSolarDate,
          title: title.trim(),
          description: description.trim(),
          type: eventType,
          isRecurring,
        });
      } else {
        await addEvent({
          solarDate: finalSolarDate,
          title: title.trim(),
          description: description.trim(),
          type: eventType,
          isRecurring,
        });
      }

      await onSaved?.(finalSolarDate);
      onClose();
    } catch (err) {
      console.error('[JournalModal] Save error:', err);
      setError('Lưu thất bại, vui lòng thử lại');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const isEditing = !!existingEntry;
  const headerTitle =
    mode === 'journal'
      ? isEditing
        ? 'Sửa Nhật Ký'
        : 'Thêm Nhật Ký'
      : isEditing
      ? 'Sửa Sự Kiện'
      : 'Thêm Sự Kiện';

  // Render vào document.body để lớp phủ nằm trên thanh trên / thanh 4 tab Mobile
  // (<main> có z-10 tạo stacking context riêng).
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 max-md:items-end max-md:p-0 bg-black/60 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] max-md:max-w-none max-md:max-h-[92dvh] max-md:rounded-t-[24px] max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)] flex flex-col bg-slate-900 border border-slate-700 rounded-xl shadow-2xl leading-relaxed overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Thanh nắm kéo gợi ý Bottom Sheet trên Mobile */}
        <div className="md:hidden w-10 h-1 rounded-full bg-slate-700 mx-auto mt-2.5 shrink-0" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between flex-shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-700/50">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white">{headerTitle}</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 num-tabular">
              📅 {formatDMY(solarDate || date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1 rounded-lg text-slate-400 hover:text-slate-200 transition-colors focus-ring inline-flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5 overflow-y-auto min-h-0 flex-1">
          {error && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-1.5">
              {error}
            </p>
          )}

          {/* Ô nhập / chọn ngày định dạng dd/mm/yyyy */}
          <div>
            <label className="block text-sm text-slate-400 mb-1.5">
              Ngày diễn ra (dd/mm/yyyy)
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                className="input-field min-h-[44px] pr-11 text-base md:text-sm font-medium tracking-wide num-tabular"
                placeholder="dd/mm/yyyy"
                value={dmyInput}
                onChange={handleDmyChange}
                onBlur={handleDmyBlur}
                required
              />
              <button
                type="button"
                onClick={() => hiddenPickerRef.current?.showPicker()}
                className="absolute right-1 md:right-2 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded text-slate-400 hover:text-amber-400 hover:bg-slate-700/50 transition-colors inline-flex items-center justify-center"
                title="Mở lịch chọn ngày"
                tabIndex={-1}
              >
                <Calendar className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <input
                ref={hiddenPickerRef}
                type="date"
                tabIndex={-1}
                value={solarDate}
                onChange={handleNativePickerChange}
                className="absolute opacity-0 pointer-events-none w-0 h-0"
              />
            </div>
            {lunarText && (
              <p className="text-xs text-amber-400/90 mt-1">🌙 Âm lịch: {lunarText}</p>
            )}
          </div>

          {mode === 'journal' ? (
            <>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Nội dung</label>
                <textarea
                  className="input-field text-base md:text-sm"
                  rows={4}
                  placeholder="Ghi chép về ngày hôm nay..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Tâm trạng</label>
                <div className="flex gap-2 flex-wrap">
                  {moods.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m === mood ? '' : m)}
                      aria-label={`Tâm trạng ${m}`}
                      aria-pressed={mood === m}
                      className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center text-xl p-1.5 md:p-1 rounded-lg transition-all duration-150 ${
                        mood === m
                          ? 'bg-amber-500/20 ring-1 ring-amber-500/40 scale-110'
                          : 'hover:bg-slate-800 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Thẻ (phân cách bằng dấu phẩy)
                </label>
                <input
                  className="input-field min-h-[44px] text-base md:text-sm"
                  type="text"
                  placeholder="sức khỏe, công việc, nghiệm lý..."
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Tiêu đề</label>
                <input
                  className="input-field min-h-[44px] text-base md:text-sm"
                  type="text"
                  placeholder="Tên sự kiện..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Mô tả</label>
                <textarea
                  className="input-field text-base md:text-sm"
                  rows={3}
                  placeholder="Chi tiết về sự kiện..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Loại sự kiện</label>
                <div className="flex gap-2 flex-wrap">
                  {eventTypes.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setEventType(value)}
                      className={`min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 inline-flex items-center justify-center ${
                        eventType === value
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-slate-800 text-slate-400 border border-slate-700/50 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="min-h-[44px] md:min-h-0 flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/30"
                />
                <span className="text-sm text-slate-300">Lặp hằng năm</span>
              </label>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 flex-shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-700/50">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-secondary min-h-[44px] max-md:flex-1 inline-flex items-center justify-center"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="btn-primary min-h-[44px] max-md:flex-1 inline-flex items-center justify-center disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : isEditing ? 'Cập nhật' : 'Lưu'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default JournalModal;
