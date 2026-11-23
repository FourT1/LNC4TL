import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Calendar } from 'lucide-react';
import type { PersonId, JournalEntry, CalendarEvent } from '../core/types';
import { formatDMY, getLunarDateInfo } from '../core/calendar_engine';

interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'journal' | 'event';
  date: string;
  /** Tiêu đề gợi ý khi mở form tạo mới (dùng cho luồng Trạch Nhật) */
  initialTitle?: string;
  /** Người mặc định khi mở form tạo mới (theo bộ lọc T/L ở Sidebar) */
  defaultPersonId?: PersonId | 'both';
  /** Tài khoản cá nhân: ẩn bộ chọn T/L/Cả hai và lưu mặc định về bản thân */
  isSoloAccount?: boolean;
  existingEntry?: JournalEntry | CalendarEvent;
  onSave: (data: any) => Promise<void>;
}

const moods = ['😊', '😐', '😢', '😤', '🥰', '😴', '🤔', '😎'];

const eventTypes: { value: CalendarEvent['type']; label: string }[] = [
  { value: 'anniversary', label: 'Kỷ niệm' },
  { value: 'birthday', label: 'Sinh nhật' },
  { value: 'event', label: 'Sự kiện' },
  { value: 'note', label: 'Ghi chú' },
];

const personOptions: { value: PersonId | 'both'; label: string }[] = [
  { value: 'T', label: 'T' },
  { value: 'L', label: 'L' },
  { value: 'both', label: 'Cả hai' },
];

const JournalModal: React.FC<JournalModalProps> = ({
  isOpen,
  onClose,
  mode,
  date,
  initialTitle,
  defaultPersonId = 'both',
  isSoloAccount = false,
  existingEntry,
  onSave,
}) => {
  // Journal state
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [tags, setTags] = useState('');

  // Event state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<CalendarEvent['type']>('event');
  const [isRecurring, setIsRecurring] = useState(false);

  // Common
  const [solarDate, setSolarDate] = useState(date);
  const [dmyInput, setDmyInput] = useState(() => formatDMY(date));
  const [personId, setPersonId] = useState<PersonId | 'both'>('both');
  const [error, setError] = useState('');
  const hiddenPickerRef = useRef<HTMLInputElement>(null);

  // Pre-fill form if editing
  useEffect(() => {
    const activeDate = existingEntry?.solarDate || date;
    setSolarDate(activeDate);
    setDmyInput(formatDMY(activeDate));

    if (!existingEntry) {
      // Reset form
      setContent('');
      setMood('');
      setTags('');
      setTitle(mode === 'event' ? initialTitle ?? '' : '');
      setDescription('');
      setEventType('event');
      setIsRecurring(false);
      setPersonId(isSoloAccount ? 'T' : defaultPersonId);
      setError('');
      return;
    }

    if (mode === 'journal') {
      const entry = existingEntry as JournalEntry;
      setContent(entry.content || '');
      setMood(entry.mood || '');
      setTags(entry.tags || '');
      setPersonId(entry.personId || 'both');
    } else {
      const entry = existingEntry as CalendarEvent;
      setTitle(entry.title || '');
      setDescription(entry.description || '');
      setEventType(entry.type || 'event');
      setIsRecurring(entry.isRecurring || false);
      setPersonId(entry.personId || 'both');
    }
    setError('');
  }, [existingEntry, mode, isOpen, initialTitle, defaultPersonId, date]);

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
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim());
    if (m) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      const y = Number(m[3]);
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 1900 && y <= 2100) {
        const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        setSolarDate(iso);
        setError('');
      }
    }
  };

  const handleDmyBlur = () => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dmyInput.trim());
    if (m) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      const y = Number(m[3]);
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 1900 && y <= 2100) {
        const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        setSolarDate(iso);
        setDmyInput(formatDMY(iso));
        return;
      }
    }
    // Nếu chưa hoàn chỉnh hoặc sai định dạng thì format lại theo solarDate đang lưu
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
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleSave = async () => {
    let finalSolarDate = solarDate;
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dmyInput.trim());
    if (m) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      const y = Number(m[3]);
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 1900 && y <= 2100) {
        finalSolarDate = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      } else {
        setError('Ngày không hợp lệ (vui lòng nhập dạng dd/mm/yyyy)');
        return;
      }
    } else if (!finalSolarDate) {
      setError('Vui lòng nhập ngày theo định dạng dd/mm/yyyy');
      return;
    }

    let payload: Partial<JournalEntry> | Partial<CalendarEvent>;
    if (mode === 'journal') {
      if (!content.trim()) {
        setError('Vui lòng nhập nội dung nhật ký');
        return;
      }
      payload = ({
        solarDate: finalSolarDate,
        content: content.trim(),
        mood,
        tags,
        personId,
      } as Partial<JournalEntry>);
    } else {
      if (!title.trim()) {
        setError('Vui lòng nhập tiêu đề sự kiện');
        return;
      }
      payload = ({
        solarDate: finalSolarDate,
        title: title.trim(),
        description: description.trim(),
        type: eventType,
        isRecurring,
        personId,
      } as Partial<CalendarEvent>);
    }
    try {
      await onSave(payload);
      onClose();
    } catch {
      setError('Lưu thất bại, vui lòng thử lại');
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700 rounded-xl shadow-2xl leading-relaxed"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between flex-shrink-0 px-6 py-4 border-b border-slate-700/50">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white">{headerTitle}</h2>
            <p className="text-sm text-slate-400 mt-0.5">📅 {formatDMY(solarDate || date)}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="p-1 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5 overflow-y-auto min-h-0 flex-1">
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
                className="input-field pr-10 font-medium tracking-wide"
                placeholder="dd/mm/yyyy"
                value={dmyInput}
                onChange={handleDmyChange}
                onBlur={handleDmyBlur}
                required
              />
              <button
                type="button"
                onClick={() => hiddenPickerRef.current?.showPicker()}
                className="absolute right-2 p-1.5 rounded text-slate-400 hover:text-amber-400 hover:bg-slate-700/50 transition-colors"
                title="Mở lịch chọn ngày"
                tabIndex={-1}
              >
                <Calendar className="w-4 h-4" />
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
              <p className="text-xs text-amber-400/90 mt-1">
                🌙 Âm lịch: {lunarText}
              </p>
            )}
          </div>

          {mode === 'journal' ? (
            <>
              {/* Content */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Nội dung
                </label>
                <textarea
                  className="input-field"
                  rows={4}
                  placeholder="Ghi chép về ngày hôm nay..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>

              {/* Mood */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Tâm trạng
                </label>
                <div className="flex gap-2">
                  {moods.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMood(m === mood ? '' : m)}
                      aria-label={`Tâm trạng ${m}`}
                      aria-pressed={mood === m}
                      className={`text-xl p-1 rounded-lg transition-all duration-150 ${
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

              {/* Tags */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Thẻ (phân cách bằng dấu phẩy)
                </label>
                <input
                  className="input-field"
                  type="text"
                  placeholder="sức khỏe, công việc, tình cảm..."
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              {/* Title */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Tiêu đề
                </label>
                <input
                  className="input-field"
                  type="text"
                  placeholder="Tên sự kiện..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Mô tả
                </label>
                <textarea
                  className="input-field"
                  rows={3}
                  placeholder="Chi tiết về sự kiện..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">
                  Loại sự kiện
                </label>
                <div className="flex gap-2 flex-wrap">
                  {eventTypes.map(({ value, label }) => (
                    <button
                      key={value}
                      onClick={() => setEventType(value)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 ${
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

              {/* Recurring */}
              <label className="flex items-center gap-2 cursor-pointer">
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

          {/* Person Selector (ẩn với tài khoản cá nhân chưa có gia đình) */}
          {!isSoloAccount && (
            <div>
              <label className="block text-sm text-slate-400 mb-1.5">
                Người liên quan
              </label>
              <div className="flex flex-wrap gap-2">
                {personOptions.map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => setPersonId(value)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 ${
                      personId === value
                        ? value === 'T'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : value === 'L'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                        : 'bg-slate-800 text-slate-400 border border-slate-700/50 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 flex-shrink-0 px-6 py-4 border-t border-slate-700/50">
          <button onClick={onClose} className="btn-secondary">
            Hủy
          </button>
          <button onClick={handleSave} className="btn-primary">
            {isEditing ? 'Cập nhật' : 'Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default JournalModal;
