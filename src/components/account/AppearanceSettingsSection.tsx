// ============================================================================
// account/AppearanceSettingsSection.tsx — Tab Cài đặt "Giao diện" (mọi tài khoản, Q6=B):
//  a) Chế độ màu (Tối; Sáng "Sắp có" — CH1)
//  b) Độ rõ nền 15–80% (mặc định 45%, áp chung ảnh tháng & linh vật — CH3)
//  c) Hạt màu nhấn: Tự động + 4 swatch của tháng đang xem, kèm chỉ báo WCAG AA
//  d) Thư viện 36 ô ảnh: nạp nhanh thư mục gói, đổi lẻ / bỏ tuỳ biến từng ô
//  e) Khôi phục mặc định (xác nhận 2 bước nội tuyến)
// Không tự tính màu: mọi công thức nằm trong src/core/theme; IO qua src/data/theme.
// ============================================================================
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderOpen,
  ImageUp,
  Lock,
  Moon,
  Palette as PaletteIcon,
  RotateCcw,
  Sun,
  Undo2,
  Wand2,
} from 'lucide-react';
import { isTauriRuntime } from '../../core/shared/runtime';
import {
  ALL_SLOT_IDS,
  BRANCH_SLUGS,
  BG_OPACITY_MAX,
  BG_OPACITY_MIN,
  auditContrast,
  buildThemeTokens,
  defaultAssetUrl,
  matchSlotFromFileName,
  removeCustomPaletteCacheForSlot,
  rgbToHex,
  slotDisplayLabel,
  type AccentChoice,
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
import ChartBackdropPicker from '../theme/ChartBackdropPicker';

export interface AppearanceSettingsSectionProps {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: { ok: boolean; text: string } | null) => void;
}

type SlotGroup = 'months' | 'male' | 'female';

const GROUP_TABS: { id: SlotGroup; label: string }[] = [
  { id: 'months', label: '12 Tháng' },
  { id: 'male', label: 'Linh vật Nam' },
  { id: 'female', label: 'Linh vật Nữ' },
];

/** Danh sách ô theo nhóm, giữ thứ tự Tháng 1→12 và Tý→Hợi. */
const SLOTS_BY_GROUP: Record<SlotGroup, ThemeSlotId[]> = {
  months: ALL_SLOT_IDS.filter((s) => s.startsWith('month-')),
  male: BRANCH_SLUGS.map((slug) => `mascot-${slug}-male` as ThemeSlotId),
  female: BRANCH_SLUGS.map((slug) => `mascot-${slug}-female` as ThemeSlotId),
};

const ACCENT_SWATCH_INDEXES = [0, 1, 2, 3] as const;

interface MatchedFile {
  file: PickedExternalFile;
  slot: ThemeSlotId;
  variant: ThemeAssetVariant;
}

interface PendingImport {
  matched: MatchedFile[];
  skipped: { file: PickedExternalFile; reason: string }[];
}

const sameAccent = (a: AccentChoice, b: AccentChoice) =>
  a.kind === b.kind && (a.kind === 'auto' || (b.kind === 'swatch' && a.index === b.index));

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const sectionBox = 'p-4 rounded-xl bg-obsidian-card border border-slate-800 space-y-3';
const sectionTitle = 'text-xs font-bold uppercase tracking-wider text-accent-fg';
const sectionHint = 'text-[11px] text-slate-400 mt-0.5 leading-relaxed';

const AppearanceSettingsSection: React.FC<AppearanceSettingsSectionProps> = ({
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const {
    config,
    setConfig,
    resetAllCustomThemes,
    viewMonth,
    palette,
    customSlots,
    hasCustomSlot,
    refreshCustomSlots,
  } = useTheme();
  const desktop = isTauriRuntime();

  const [group, setGroup] = useState<SlotGroup>('months');
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const opacityPct = Math.round(config.bgOpacity * 100);

  // Chỉ báo AA cho từng lựa chọn accent: dựng token thử với cùng palette & độ rõ nền hiện tại
  const accentChecks = useMemo(() => {
    const check = (accent: AccentChoice) => {
      const tokens = buildThemeTokens(palette, { mode: 'dark', accent, bgOpacity: config.bgOpacity });
      const report = auditContrast(tokens, palette);
      return {
        passesAA: report.passesAA,
        // Tỉ lệ thấp nhất giữa chữ nhấn trên bề mặt và chữ trên nút nhấn
        ratio: Math.min(report.accentOnCardContrast, report.onAccentContrast),
        accentHex: rgbToHex(tokens.accentRgb),
      };
    };
    return {
      auto: check({ kind: 'auto' }),
      swatches: ACCENT_SWATCH_INDEXES.map((index) => check({ kind: 'swatch', index })),
    };
  }, [palette, config.bgOpacity]);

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
          text: `Không có ảnh nào khớp tên ô (đã quét ${files.length} tệp). Đặt tên theo mẫu m01…m12, ty-nam, mao-nu…`,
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
      removeCustomPaletteCacheForSlot(slot);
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
      onFeedback({ ok: true, text: 'Đã khôi phục giao diện mặc định (ảnh, độ rõ nền 45%, màu nhấn tự động).' });
    } catch (err) {
      onFeedback({ ok: false, text: `Khôi phục thất bại: ${errText(err)}` });
    } finally {
      onBusyChange(false);
    }
  };

  const accentButtonClass = (active: boolean) =>
    `min-w-0 min-h-[44px] md:min-h-0 px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors focus-ring ${
      active
        ? 'bg-accent/15 border-accent text-accent-fg'
        : 'bg-obsidian-rail border-slate-700/70 text-slate-300 hover:text-white hover:border-slate-500'
    }`;

  const aaBadge = (pass: boolean, ratio: number) => (
    <span
      className={`ml-auto shrink-0 px-1.5 py-0.5 rounded text-[11px] md:text-[10px] font-bold leading-none tabular-nums ${
        pass ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
      }`}
      title={`Tương phản thấp nhất ${ratio.toFixed(2)}:1 (chuẩn WCAG AA ≥ 4.5:1)`}
    >
      {pass ? 'AA' : 'Thấp'} {ratio.toFixed(1)}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* a) Chế độ màu */}
      <section className={sectionBox}>
        <div>
          <h3 className={sectionTitle}>Chế độ màu</h3>
          <p className={sectionHint}>Màu bề mặt tự rút từ ảnh phong cảnh của tháng đang xem.</p>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Chế độ màu">
          <button
            type="button"
            role="radio"
            aria-checked={config.mode === 'dark'}
            onClick={() => setConfig((prev) => ({ ...prev, mode: 'dark' }))}
            className={accentButtonClass(true)}
          >
            <Moon className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate py-[0.08em]">Tối</span>
            <Check className="w-4 h-4 ml-auto shrink-0" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={false}
            disabled
            title="Chế độ Sáng sắp có"
            className="min-w-0 min-h-[44px] md:min-h-0 px-2.5 py-2 rounded-lg border border-slate-800 bg-obsidian-rail text-slate-500 text-xs font-semibold flex items-center gap-2 cursor-not-allowed"
          >
            <Sun className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate py-[0.08em]">Sáng</span>
            <span className="ml-auto shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-[11px] md:text-[10px] text-slate-400 leading-none">
              <Lock className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              Sắp có
            </span>
          </button>
        </div>
      </section>

      {/* a2) Nền động cho Lịch tháng & Tinh Bàn (thay nút ✦ trước đây) */}
      <section className={sectionBox}>
        <div>
          <h3 className={sectionTitle}>Nền Lịch &amp; Tinh Bàn</h3>
          <p className={sectionHint}>Áp cho Lịch tháng và Tinh Bàn 12 Cung; đổi là thấy ngay.</p>
        </div>
        <ChartBackdropPicker />
      </section>

      {/* b) Độ rõ nền */}
      <section className={sectionBox}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className={sectionTitle}>Độ rõ nền</h3>
            <p className={sectionHint}>Áp chung cho ảnh phong cảnh tháng và linh vật ngày.</p>
          </div>
          <span className="text-lg font-bold text-white tabular-nums leading-none shrink-0">{opacityPct}%</span>
        </div>
        <input
          type="range"
          min={Math.round(BG_OPACITY_MIN * 100)}
          max={Math.round(BG_OPACITY_MAX * 100)}
          step={1}
          value={opacityPct}
          onChange={(e) => {
            const v = Number(e.target.value) / 100;
            setConfig((prev) => ({ ...prev, bgOpacity: v }));
          }}
          aria-label="Độ rõ ảnh nền"
          aria-valuetext={`${opacityPct}%`}
          className="w-full accent-accent cursor-pointer"
        />
        <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
          <span>{Math.round(BG_OPACITY_MIN * 100)}%</span>
          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, bgOpacity: 0.45 }))}
            className="min-h-[44px] md:min-h-0 inline-flex items-center text-slate-400 hover:text-accent-fg transition-colors focus-ring rounded px-2"
          >
            Mặc định 45%
          </button>
          <span>{Math.round(BG_OPACITY_MAX * 100)}%</span>
        </div>
      </section>

      {/* c) Hạt màu nhấn */}
      <section className={sectionBox}>
        <div>
          <h3 className={sectionTitle}>Màu nhấn</h3>
          <p className={sectionHint}>
            4 hạt màu trích từ ảnh Tháng {viewMonth.month0 + 1}/{viewMonth.year}. Màu nhấn được chỉnh độ sáng để chữ đạt chuẩn tương phản.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, accent: { kind: 'auto' } }))}
            aria-pressed={config.accent.kind === 'auto'}
            className={`col-span-2 sm:col-span-1 ${accentButtonClass(config.accent.kind === 'auto')}`}
          >
            <Wand2 className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate py-[0.08em]">Tự động</span>
            {aaBadge(accentChecks.auto.passesAA, accentChecks.auto.ratio)}
          </button>
          {ACCENT_SWATCH_INDEXES.map((index) => {
            const choice: AccentChoice = { kind: 'swatch', index };
            const active = sameAccent(config.accent, choice);
            const check = accentChecks.swatches[index];
            const hex = rgbToHex(palette.swatches[index]);
            return (
              <button
                key={index}
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, accent: choice }))}
                aria-pressed={active}
                aria-label={`Hạt màu ${index + 1} (${hex})`}
                title={`Gốc ${hex} → nhấn ${check.accentHex}`}
                className={accentButtonClass(active)}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: hex }}
                  aria-hidden="true"
                />
                <span className="truncate py-[0.08em] tabular-nums">{index + 1}</span>
                {aaBadge(check.passesAA, check.ratio)}
              </button>
            );
          })}
        </div>
      </section>

      {/* d) Thư viện ảnh */}
      <section className={sectionBox}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h3 className={sectionTitle}>Thư viện ảnh</h3>
            <p className={sectionHint}>
              12 phong cảnh tháng và 24 linh vật Nam/Nữ. Ảnh tuỳ biến lưu trên máy này (thư mục custom-themes).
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
          <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            Nạp và đổi ảnh chỉ dùng được trong ứng dụng desktop.
          </p>
        )}

        {/* Hộp xác nhận nạp thư mục */}
        {pending && (
          <div className="p-3 rounded-lg bg-obsidian-elevated border border-accent/40 space-y-2.5">
            <p className="text-xs text-slate-200">
              Khớp <strong className="text-accent-fg tabular-nums">{pending.matched.length}</strong> ảnh
              {pending.skipped.length > 0 && (
                <>
                  {' '}• bỏ qua <strong className="text-slate-300 tabular-nums">{pending.skipped.length}</strong> tệp
                </>
              )}
            </p>
            <ul className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {pending.matched.map(({ file, slot, variant }) => (
                <li key={`${slot}:${variant}`} className="flex items-center gap-1.5 min-w-0 text-slate-300">
                  <Check className="w-3 h-3 text-emerald-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="truncate py-[0.08em]">
                    {slotDisplayLabel(slot)}
                    {variant === 'mobile' ? ' (Mobile)' : ''} ← {file.name}
                  </span>
                </li>
              ))}
              {pending.skipped.map(({ file, reason }) => (
                <li key={`skip:${file.path}`} className="flex items-center gap-1.5 min-w-0 text-slate-500">
                  <span className="w-3 shrink-0 text-center" aria-hidden="true">–</span>
                  <span className="truncate py-[0.08em]" title={reason}>
                    {file.name} ({reason})
                  </span>
                </li>
              ))}
            </ul>
            {progress ? (
              <div className="space-y-1">
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-[width] duration-200"
                    style={{ width: `${(progress.done / progress.total) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  Đang nạp {progress.done} / {progress.total}…
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={busy}
                  className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 transition-colors focus-ring disabled:opacity-50"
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
        <div className="flex overflow-x-auto no-scrollbar sm:inline-flex items-center gap-1 p-1 rounded-lg bg-obsidian-rail border border-slate-800" role="tablist" aria-label="Nhóm ảnh">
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
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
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
                className={`rounded-lg border overflow-hidden bg-obsidian-rail flex flex-col min-w-0 ${
                  custom || customMobile ? 'border-accent/50' : 'border-slate-800'
                }`}
              >
                <div
                  className={`relative w-full bg-obsidian-canvas ${group === 'months' ? 'aspect-[3/2]' : 'aspect-square'}`}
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
                    <div className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-500">
                      Đang tải…
                    </div>
                  )}
                  {(custom || customMobile) && (
                    <div className="absolute top-1 left-1 flex flex-wrap gap-1">
                      {custom && (
                        <span className="px-1.5 py-0.5 rounded bg-accent text-accent-on text-[11px] md:text-[10px] font-bold leading-none">
                          Tuỳ biến
                        </span>
                      )}
                      {customMobile && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/90 text-slate-950 text-[11px] md:text-[10px] font-bold leading-none">
                          Mobile
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="p-1.5 space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-200 truncate py-[0.08em]">{slotDisplayLabel(slot)}</p>
                  <div className="flex flex-col sm:flex-row gap-1">
                    <button
                      type="button"
                      onClick={() => void handleReplaceSlot(slot)}
                      disabled={!desktop || busy}
                      className="flex-1 min-w-0 min-h-[44px] md:min-h-0 px-1.5 py-1 rounded bg-obsidian-elevated hover:bg-accent/15 border border-slate-700/70 hover:border-accent/50 text-[11px] font-semibold text-slate-200 hover:text-accent-fg flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-ring"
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
                        className="flex-1 min-w-0 min-h-[44px] md:min-h-0 px-1.5 py-1 rounded bg-obsidian-elevated hover:bg-red-500/15 border border-slate-700/70 hover:border-red-500/40 text-[11px] font-semibold text-slate-300 hover:text-red-300 flex items-center justify-center gap-1 transition-colors disabled:opacity-40 focus-ring"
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

      {/* e) Khôi phục mặc định */}
      <section className={`${sectionBox} ${confirmReset ? 'border-red-500/40' : ''}`}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <PaletteIcon className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              Khôi phục mặc định
            </h3>
            <p className={sectionHint}>
              Xoá toàn bộ ảnh tuỳ biến ({customSlots.length} tệp), đưa độ rõ nền về 45% và màu nhấn về Tự động.
            </p>
          </div>
          {!confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={busy}
              className="min-h-[44px] md:min-h-0 w-full sm:w-auto justify-center px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-xs font-semibold flex items-center gap-1.5 transition-colors focus-ring disabled:opacity-50 shrink-0"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Khôi phục mặc định</span>
            </button>
          )}
        </div>
        {confirmReset && (
          <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-lg bg-red-500/10 border border-red-500/30">
            <p className="text-xs text-red-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              Thao tác này không hoàn tác được. Tiếp tục?
            </p>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                disabled={busy}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 transition-colors focus-ring disabled:opacity-50"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={busy}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-red-500 hover:bg-red-400 text-slate-950 text-xs font-bold transition-colors focus-ring disabled:opacity-50"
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
