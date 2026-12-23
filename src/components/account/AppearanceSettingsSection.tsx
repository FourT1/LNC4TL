// ============================================================================
// account/AppearanceSettingsSection.tsx — Tab Cài đặt "Giao diện" (mọi tài khoản, Q6=B):
//  Từ 0.3.0 app chỉ còn giao diện Sáng + nền Trống đồng nên mục này chỉ quản lý ảnh LINH VẬT:
//  a) Thư viện 24 ô linh vật Nam / Nữ: nạp nhanh thư mục gói, đổi lẻ / bỏ tuỳ biến từng ô
//  b) Khôi phục mặc định (xác nhận 2 bước nội tuyến)
// IO qua src/data/theme.
// ============================================================================
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderOpen,
  ImageUp,
  Palette as PaletteIcon,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { isTauriRuntime } from '../../core/shared/runtime';
import {
  ALL_SLOT_IDS,
  BRANCH_SLUGS,
  defaultAssetUrl,
  matchSlotFromFileName,
  slotDisplayLabel,
  type ThemeAssetVariant,
  type ThemeSlotId,
} from '../../core/theme';
import {
  themePickFolder,
  themePickImage,
  themeReadSlotDataUrl,
  themeRemoveSlot,
  type PickedExternalFile,
} from '../../data/theme/custom_theme_fs';
import { importImageToSlot } from '../../data/theme/image_import';
import { useTheme } from '../theme/ThemeProvider';

export interface AppearanceSettingsSectionProps {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

type SlotGroup = 'male' | 'female';

const GROUP_TABS: { id: SlotGroup; label: string }[] = [
  { id: 'male', label: 'Linh vật Nam' },
  { id: 'female', label: 'Linh vật Nữ' },
];

/** Danh sách ô theo nhóm, giữ thứ tự Tý→Hợi. */
const SLOTS_BY_GROUP: Record<SlotGroup, ThemeSlotId[]> = {
  male: BRANCH_SLUGS.map((slug) => `mascot-${slug}-male` as ThemeSlotId),
  female: BRANCH_SLUGS.map((slug) => `mascot-${slug}-female` as ThemeSlotId),
};

interface MatchedFile {
  file: PickedExternalFile;
  slot: ThemeSlotId;
  variant: ThemeAssetVariant;
}

interface PendingImport {
  matched: MatchedFile[];
  skipped: { file: PickedExternalFile; reason: string }[];
}

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const sectionBox = 'p-4 rounded-xl bg-paper-card border border-line space-y-3';
const sectionTitle = 'text-xs font-bold uppercase tracking-wider text-accent-fg';
const sectionHint = 'text-[11px] max-md:text-[12px] text-ink-soft mt-0.5 leading-relaxed';

const AppearanceSettingsSection: React.FC<AppearanceSettingsSectionProps> = ({
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const {
    resetAllCustomThemes,
    customSlots,
    hasCustomSlot,
    refreshCustomSlots,
  } = useTheme();
  const desktop = isTauriRuntime();

  const [group, setGroup] = useState<SlotGroup>('male');
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  // Thumbnail ô tuỳ biến của nhóm đang xem: đọc thẳng data URI (không đi qua LRU nền
  // của ThemeProvider để khỏi đẩy ảnh nền đang hiển thị ra khỏi bộ đệm).
  const visibleSlots = SLOTS_BY_GROUP[group];
  const customKey = customSlots
    .filter((m) => m.variant === 'main' && visibleSlots.includes(m.slot))
    .map((m) => `${m.slot}@${m.mtimeMs}`)
    .join('|');

  useEffect(() => {
    if (!desktop || !customKey) {
      setThumbs({});
      return;
    }
    let cancelled = false;
    const entries = customKey.split('|').map((k) => k.split('@') as [ThemeSlotId, string]);
    void Promise.all(
      entries.map(async ([slot, mtime]) => {
        try {
          const url = await themeReadSlotDataUrl(slot, 'main');
          return url ? ([`${slot}@${mtime}`, url] as const) : null;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const r of results) if (r) next[r[0]] = r[1];
      setThumbs(next);
    });
    return () => {
      cancelled = true;
    };
  }, [customKey, desktop]);

  const thumbSrc = (slot: ThemeSlotId): string | null => {
    const meta = customSlots.find((m) => m.slot === slot && m.variant === 'main');
    if (!meta) return defaultAssetUrl(slot, '1x1');
    return thumbs[`${slot}@${meta.mtimeMs}`] ?? null;
  };

  // ---------------------------------------------------------------- Nạp thư mục
  const handlePickFolder = async () => {
    onFeedback(null);
    setPending(null);
    try {
      const files = await themePickFolder();
      if (!files) return; // người dùng huỷ
      const matched: MatchedFile[] = [];
      const skipped: PendingImport['skipped'] = [];
      const seen = new Set<string>();
      for (const file of files) {
        const slot = matchSlotFromFileName(file.name);
        if (!slot) {
          skipped.push({ file, reason: 'Tên tệp không khớp ô nào' });
          continue;
        }
        if (slot.startsWith('month-')) {
          skipped.push({ file, reason: 'Ảnh tháng không còn dùng từ bản 0.3.0' });
          continue;
        }
        const variant: ThemeAssetVariant = file.inMobileDir ? 'mobile' : 'main';
        const key = `${slot}:${variant}`;
        if (seen.has(key)) {
          skipped.push({ file, reason: `Trùng ô ${slotDisplayLabel(slot)}` });
          continue;
        }
        seen.add(key);
        matched.push({ file, slot, variant });
      }
      matched.sort((a, b) => ALL_SLOT_IDS.indexOf(a.slot) - ALL_SLOT_IDS.indexOf(b.slot));
      if (matched.length === 0) {
        onFeedback({
          ok: false,
          text: `Không có ảnh nào khớp tên ô (đã quét ${files.length} tệp). Đặt tên theo mẫu ty-nam, mao-nu…`,
        });
        return;
      }
      setPending({ matched, skipped });
    } catch (err) {
      onFeedback({ ok: false, text: `Không mở được thư mục: ${errText(err)}` });
    }
  };

  const handleConfirmImport = async () => {
    if (!pending) return;
    const { matched } = pending;
    onBusyChange(true);
    onFeedback(null);
    setProgress({ done: 0, total: matched.length });
    const failures: string[] = [];
    for (let i = 0; i < matched.length; i++) {
      const { file, slot, variant } = matched[i];
      try {
        await importImageToSlot(file.path, slot, variant);
      } catch (err) {
        failures.push(`${file.name}: ${errText(err)}`);
      }
      setProgress({ done: i + 1, total: matched.length });
    }
    await refreshCustomSlots();
    setProgress(null);
    setPending(null);
    onBusyChange(false);
    const okCount = matched.length - failures.length;
    onFeedback(
      failures.length === 0
        ? { ok: true, text: `Đã nạp ${okCount} ảnh vào thư viện giao diện.` }
        : {
            ok: okCount > 0,
            text: `Đã nạp ${okCount}/${matched.length} ảnh. Lỗi: ${failures.slice(0, 3).join('; ')}${
              failures.length > 3 ? '…' : ''
            }`,
          }
    );
  };

  // ---------------------------------------------------------------- Từng ô
  const handleReplaceSlot = async (slot: ThemeSlotId) => {
    onFeedback(null);
    try {
      const picked = await themePickImage();
      if (!picked) return;
      onBusyChange(true);
      await importImageToSlot(picked.path, slot, 'main');
      await refreshCustomSlots();
      onFeedback({ ok: true, text: `Đã đổi ảnh ô ${slotDisplayLabel(slot)}.` });
    } catch (err) {
      onFeedback({ ok: false, text: `Không đổi được ảnh ${slotDisplayLabel(slot)}: ${errText(err)}` });
    } finally {
      onBusyChange(false);
    }
  };

  const handleRemoveSlot = async (slot: ThemeSlotId) => {
    onFeedback(null);
    onBusyChange(true);
    try {
      await themeRemoveSlot(slot);
      await refreshCustomSlots();
      onFeedback({ ok: true, text: `Ô ${slotDisplayLabel(slot)} đã về ảnh mặc định.` });
    } catch (err) {
      onFeedback({ ok: false, text: `Không bỏ được tuỳ biến: ${errText(err)}` });
    } finally {
      onBusyChange(false);
    }
  };

  // ---------------------------------------------------------------- Khôi phục
  const handleReset = async () => {
    onFeedback(null);
    onBusyChange(true);
    try {
      await resetAllCustomThemes();
      setConfirmReset(false);
      setPending(null);
      onFeedback({ ok: true, text: 'Đã khôi phục ảnh linh vật mặc định.' });
    } catch (err) {
      onFeedback({ ok: false, text: `Khôi phục thất bại: ${errText(err)}` });
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* a) Thư viện ảnh linh vật */}
      <section className={sectionBox}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h3 className={sectionTitle}>Ảnh linh vật</h3>
            <p className={sectionHint}>
              24 linh vật Nam / Nữ theo Địa Chi của ngày. Ảnh tuỳ biến lưu trên máy này (thư mục custom-themes).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handlePickFolder()}
            disabled={!desktop || busy}
            title={desktop ? 'Chọn thư mục gói ảnh (thư mục con mobile/ cho ảnh dọc)' : 'Chỉ dùng được trong ứng dụng desktop'}
            className="min-h-[44px] md:min-h-0 w-full sm:w-auto justify-center px-3 py-2 rounded-lg bg-accent text-accent-on hover:opacity-90 text-xs font-bold flex items-center gap-1.5 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed focus-ring shrink-0"
          >
            <FolderOpen className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Nạp nhanh thư mục…</span>
          </button>
        </div>

        {!desktop && (
          <p className="text-[11px] max-md:text-[12px] text-accent-fg/90 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            Nạp và đổi ảnh chỉ dùng được trong ứng dụng desktop.
          </p>
        )}

        {/* Hộp xác nhận nạp thư mục */}
        {pending && (
          <div className="p-3 rounded-lg bg-paper-raised border border-accent/40 space-y-2.5">
            <p className="text-xs text-ink">
              Khớp <strong className="text-accent-fg tabular-nums">{pending.matched.length}</strong> ảnh
              {pending.skipped.length > 0 && (
                <>
                  {' '}• bỏ qua <strong className="text-ink-soft tabular-nums">{pending.skipped.length}</strong> tệp
                </>
              )}
            </p>
            <ul className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[11px] max-md:text-[12px]">
              {pending.matched.map(({ file, slot, variant }) => (
                <li key={`${slot}:${variant}`} className="flex items-center gap-1.5 min-w-0 text-ink-soft">
                  <Check className="w-3 h-3 text-emerald-700 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="truncate py-[0.08em]">
                    {slotDisplayLabel(slot)}
                    {variant === 'mobile' ? ' (Mobile)' : ''} ← {file.name}
                  </span>
                </li>
              ))}
              {pending.skipped.map(({ file, reason }) => (
                <li key={`skip:${file.path}`} className="flex items-center gap-1.5 min-w-0 text-ink-mute">
                  <span className="w-3 shrink-0 text-center" aria-hidden="true">–</span>
                  <span className="truncate py-[0.08em]" title={reason}>
                    {file.name} ({reason})
                  </span>
                </li>
              ))}
            </ul>
            {progress ? (
              <div className="space-y-1">
                <div className="w-full h-1.5 bg-paper-sunk rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-[width] duration-200"
                    style={{ width: `${(progress.done / progress.total) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] max-md:text-[12px] text-ink-soft tabular-nums">
                  Đang nạp {progress.done} / {progress.total}…
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={busy}
                  className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-xs text-ink-soft hover:text-ink border border-line hover:border-line-strong transition-colors focus-ring disabled:opacity-50"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmImport()}
                  disabled={busy}
                  className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-accent text-accent-on text-xs font-bold hover:opacity-90 transition-opacity focus-ring disabled:opacity-50"
                >
                  Nạp {pending.matched.length} ảnh
                </button>
              </div>
            )}
          </div>
        )}

        {/* Nhóm ô */}
        <div className="flex overflow-x-auto no-scrollbar sm:inline-flex items-center gap-1 p-1 rounded-lg bg-paper-rail border border-line" role="tablist" aria-label="Nhóm ảnh">
          {GROUP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={group === t.id}
              onClick={() => setGroup(t.id)}
              className={`min-h-[44px] md:min-h-0 flex-1 sm:flex-initial shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md text-xs font-semibold transition-colors focus-ring ${
                group === t.id
                  ? 'bg-accent/15 text-accent-fg border border-accent/50'
                  : 'text-ink-soft hover:text-ink border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-2.5">
          {visibleSlots.map((slot) => {
            const custom = hasCustomSlot(slot, 'main');
            const customMobile = hasCustomSlot(slot, 'mobile');
            const src = thumbSrc(slot);
            return (
              <div
                key={slot}
                className={`rounded-lg border overflow-hidden bg-paper-rail flex flex-col min-w-0 ${
                  custom || customMobile ? 'border-accent/50' : 'border-line'
                }`}
              >
                <div
                  className={`relative w-full bg-paper aspect-square`}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={slotDisplayLabel(slot)}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-[11px] max-md:text-[12px] text-ink-mute">
                      Đang tải…
                    </div>
                  )}
                  {(custom || customMobile) && (
                    <div className="absolute top-1 left-1 flex flex-wrap gap-1">
                      {custom && (
                        <span className="px-1.5 py-0.5 rounded bg-accent text-accent-on text-[10px] max-md:text-[12px] font-bold leading-none">
                          Tuỳ biến
                        </span>
                      )}
                      {customMobile && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-600/90 text-accent-on text-[10px] max-md:text-[12px] font-bold leading-none">
                          Mobile
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="p-1.5 space-y-1.5">
                  <p className="text-[11px] max-md:text-[12px] font-medium text-ink truncate py-[0.08em]">{slotDisplayLabel(slot)}</p>
                  <div className="flex flex-col sm:flex-row gap-1">
                    <button
                      type="button"
                      onClick={() => void handleReplaceSlot(slot)}
                      disabled={!desktop || busy}
                      className="flex-1 min-w-0 min-h-[44px] md:min-h-0 px-1.5 py-1 rounded bg-paper-raised hover:bg-accent/15 border border-line/70 hover:border-accent/50 text-[11px] max-md:text-[12px] font-semibold text-ink hover:text-accent-fg flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-ring"
                      title={`Đổi ảnh ${slotDisplayLabel(slot)}`}
                    >
                      <ImageUp className="w-3 h-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span className="truncate py-[0.08em]">Đổi</span>
                    </button>
                    {(custom || customMobile) && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveSlot(slot)}
                        disabled={busy}
                        className="flex-1 min-w-0 min-h-[44px] md:min-h-0 px-1.5 py-1 rounded bg-paper-raised hover:bg-red-600/15 border border-line/70 hover:border-red-600/40 text-[11px] max-md:text-[12px] font-semibold text-ink-soft hover:text-red-700 flex items-center justify-center gap-1 transition-colors disabled:opacity-40 focus-ring"
                        title={`Bỏ tuỳ biến ${slotDisplayLabel(slot)}`}
                      >
                        <Undo2 className="w-3 h-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="truncate py-[0.08em]">Bỏ tuỳ biến</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* b) Khôi phục mặc định */}
      <section className={`${sectionBox} ${confirmReset ? 'border-red-600/40' : ''}`}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
              <PaletteIcon className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              Khôi phục mặc định
            </h3>
            <p className={sectionHint}>
              Xoá toàn bộ ảnh linh vật tuỳ biến ({customSlots.length} tệp) và dùng lại ảnh mặc định.
            </p>
          </div>
          {!confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={busy}
              className="min-h-[44px] md:min-h-0 w-full sm:w-auto justify-center px-3 py-2 rounded-lg bg-red-600/15 hover:bg-red-600/25 border border-red-600/40 text-red-700 text-xs font-semibold flex items-center gap-1.5 transition-colors focus-ring disabled:opacity-50 shrink-0"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Khôi phục mặc định</span>
            </button>
          )}
        </div>
        {confirmReset && (
          <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-lg bg-red-600/10 border border-red-600/30">
            <p className="text-xs text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              Thao tác này không hoàn tác được. Tiếp tục?
            </p>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                disabled={busy}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-xs text-ink-soft hover:text-ink border border-line hover:border-line-strong transition-colors focus-ring disabled:opacity-50"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={busy}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-accent-on text-xs font-bold transition-colors focus-ring disabled:opacity-50"
              >
                Xác nhận khôi phục
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default AppearanceSettingsSection;
