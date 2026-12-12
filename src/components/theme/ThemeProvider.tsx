// ============================================================================
// theme/ThemeProvider.tsx — Context giao diện động: cấu hình (localStorage), palette
// tháng đang xem, token CSS gắn lên <html>, danh sách ô ảnh tuỳ biến và nguồn ảnh
// (data URI tuỳ biến có LRU hoặc URL mặc định /themes/...).
// Mọi phép tính màu nằm trong src/core/theme (thuần TS); tệp này chỉ điều phối.
// ============================================================================
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import defaultPalettesJson from '../../data/theme/default_palettes.json';
import {
  DEFAULT_THEME_CONFIG,
  buildThemeTokens,
  clearCustomPaletteCache,
  defaultAssetUrl,
  loadCustomPaletteCache,
  loadThemeConfig,
  mascotSlot,
  monthSlot,
  normalizeDefaultPalettes,
  paletteCacheKey,
  pickMonthPalette,
  saveThemeConfig,
  type BranchSlug,
  type ContrastReport,
  type CustomPaletteCache,
  type MascotAspectRatio,
  type MascotGender,
  type Palette,
  type ThemeAssetVariant,
  type ThemeConfigV1,
  type ThemeMode,
  type ThemeSlotId,
  type ThemeTokens,
} from '../../core/theme';
import {
  themeListSlots,
  themeReadSlotDataUrl,
  themeResetAll,
  type CustomSlotMeta,
} from '../../data/theme/custom_theme_fs';
import { recomputePaletteFromDataUrl } from '../../data/theme/image_import';

export interface ViewMonth {
  year: number;
  /** Tháng Dương lịch 0..11 */
  month0: number;
}

export interface ThemeContextValue {
  config: ThemeConfigV1;
  setConfig: (next: ThemeConfigV1 | ((prev: ThemeConfigV1) => ThemeConfigV1)) => void;
  resetAllCustomThemes: () => Promise<void>;
  viewMonth: ViewMonth;
  palette: Palette;
  tokens: ThemeTokens;
  contrastReport: ContrastReport;
  customSlots: CustomSlotMeta[];
  hasCustomSlot: (slot: ThemeSlotId, variant?: ThemeAssetVariant) => boolean;
  /** URL ảnh tháng; `null` khi ô tuỳ biến đang nạp data URI (chưa sẵn sàng). */
  getMonthImageSrc: (month0: number, variant?: ThemeAssetVariant) => string | null;
  /** URL ảnh linh vật; ô tuỳ biến chỉ có 1 ảnh nên dùng chung cho cả 2 tỷ lệ. */
  getMascotImageSrc: (
    slug: BranchSlug,
    gender: MascotGender,
    ratio?: MascotAspectRatio,
    variant?: ThemeAssetVariant
  ) => string | null;
  /** Yêu cầu nạp data URI của ô tuỳ biến vào bộ đệm (gọi trong effect, không gọi khi render). */
  ensureSlotImage: (slot: ThemeSlotId, variant?: ThemeAssetVariant) => void;
  refreshCustomSlots: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Palette mặc định 12 tháng tính sẵn lúc build (scripts/build-theme-assets.ts). */
const DEFAULT_PALETTES = normalizeDefaultPalettes(defaultPalettesJson);

/** Bộ đệm LRU data URI: tối đa 3 ảnh tháng + 3 ảnh linh vật (ảnh ~200–800 KB base64). */
const LRU_LIMIT_PER_KIND = 3;

/** CH1: chế độ Sáng "Sắp có" → luôn áp chế độ Tối cho tới khi phủ token toàn app. */
const EFFECTIVE_MODE: ThemeMode = 'dark';

const slotKey = (slot: ThemeSlotId, variant: ThemeAssetVariant) => `${slot}:${variant}`;

interface CachedDataUrl {
  url: string;
  mtimeMs: number;
}

type IdleHandle = number;
const requestIdle = (cb: () => void): IdleHandle => {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  return w.requestIdleCallback ? w.requestIdleCallback(cb, { timeout: 1500 }) : window.setTimeout(cb, 400);
};
const cancelIdle = (h: IdleHandle) => {
  const w = window as Window & { cancelIdleCallback?: (h: number) => void };
  if (w.cancelIdleCallback) w.cancelIdleCallback(h);
  else window.clearTimeout(h);
};

export interface ThemeProviderProps {
  viewMonth: ViewMonth;
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ viewMonth, children }) => {
  const [config, setConfigState] = useState<ThemeConfigV1>(() => loadThemeConfig());
  const [customSlots, setCustomSlots] = useState<CustomSlotMeta[]>([]);
  const [paletteCache, setPaletteCache] = useState<CustomPaletteCache>(() => loadCustomPaletteCache());
  const [dataUrls, setDataUrls] = useState<Record<string, CachedDataUrl>>({});
  const lruOrder = useRef<string[]>([]);
  const inflight = useRef<Set<string>>(new Set());
  const recomputing = useRef<Set<string>>(new Set());

  const setConfig = useCallback<ThemeContextValue['setConfig']>((next) => {
    setConfigState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      saveThemeConfig(value);
      return value;
    });
  }, []);

  const metaFor = useCallback(
    (slot: ThemeSlotId, variant: ThemeAssetVariant = 'main') =>
      customSlots.find((m) => m.slot === slot && m.variant === variant),
    [customSlots]
  );

  const hasCustomSlot = useCallback<ThemeContextValue['hasCustomSlot']>(
    (slot, variant = 'main') => Boolean(metaFor(slot, variant)),
    [metaFor]
  );

  const refreshCustomSlots = useCallback(async () => {
    try {
      const list = await themeListSlots();
      setCustomSlots(list);
      // Bỏ data URI đã lệch mtime (tệp bị thay/xoá) khỏi bộ đệm
      setDataUrls((prev) => {
        const next: Record<string, CachedDataUrl> = {};
        for (const [k, v] of Object.entries(prev)) {
          const [slot, variant] = k.split(':') as [ThemeSlotId, ThemeAssetVariant];
          const m = list.find((x) => x.slot === slot && x.variant === variant);
          if (m && m.mtimeMs === v.mtimeMs) next[k] = v;
        }
        lruOrder.current = lruOrder.current.filter((k) => k in next);
        return next;
      });
      setPaletteCache(loadCustomPaletteCache());
    } catch (err) {
      console.error('[Theme] Không đọc được danh sách ảnh tuỳ biến:', err);
    }
  }, []);

  useEffect(() => {
    void refreshCustomSlots();
  }, [refreshCustomSlots]);

  /** Nạp data URI của ô tuỳ biến vào LRU (mỗi loại tháng/linh vật giữ tối đa 3 ảnh). */
  const ensureSlotImage = useCallback<ThemeContextValue['ensureSlotImage']>(
    (slot, variant = 'main') => {
      const meta = metaFor(slot, variant);
      if (!meta) return;
      const key = slotKey(slot, variant);
      const cached = dataUrls[key];
      if (cached && cached.mtimeMs === meta.mtimeMs) {
        lruOrder.current = [...lruOrder.current.filter((k) => k !== key), key];
        return;
      }
      const flightKey = `${key}@${meta.mtimeMs}`;
      if (inflight.current.has(flightKey)) return;
      inflight.current.add(flightKey);
      void themeReadSlotDataUrl(slot, variant)
        .then((url) => {
          if (!url) return;
          setDataUrls((prev) => {
            const next = { ...prev, [key]: { url, mtimeMs: meta.mtimeMs } };
            const order = [...lruOrder.current.filter((k) => k !== key), key];
            // Loại ảnh cũ nhất cùng loại khi vượt hạn mức
            const kind = slot.startsWith('month-') ? 'month-' : 'mascot-';
            const sameKind = order.filter((k) => k.startsWith(kind));
            while (sameKind.length > LRU_LIMIT_PER_KIND) {
              const evict = sameKind.shift()!;
              delete next[evict];
              order.splice(order.indexOf(evict), 1);
            }
            lruOrder.current = order;
            return next;
          });
        })
        .catch((err) => console.error('[Theme] Không đọc được ảnh tuỳ biến', slot, err))
        .finally(() => inflight.current.delete(flightKey));
    },
    [dataUrls, metaFor]
  );

  const srcForSlot = useCallback(
    (slot: ThemeSlotId, variant: ThemeAssetVariant, ratio?: MascotAspectRatio): string | null => {
      const meta = metaFor(slot, variant);
      if (!meta) return defaultAssetUrl(slot, ratio);
      const cached = dataUrls[slotKey(slot, variant)];
      return cached && cached.mtimeMs === meta.mtimeMs ? cached.url : null;
    },
    [dataUrls, metaFor]
  );

  const getMonthImageSrc = useCallback<ThemeContextValue['getMonthImageSrc']>(
    (month0, variant = 'main') => srcForSlot(monthSlot(month0), variant),
    [srcForSlot]
  );

  const getMascotImageSrc = useCallback<ThemeContextValue['getMascotImageSrc']>(
    (slug, gender, ratio = '1x1', variant = 'main') => srcForSlot(mascotSlot(slug, gender), variant, ratio),
    [srcForSlot]
  );

  // Palette tháng đang xem: ô tuỳ biến (cache slot@mtime) → mặc định → FALLBACK
  const viewMonthSlot = monthSlot(viewMonth.month0);
  const viewMonthMeta = metaFor(viewMonthSlot, 'main');
  const palette = useMemo(
    () => pickMonthPalette(viewMonth.month0, DEFAULT_PALETTES, paletteCache, viewMonthMeta?.mtimeMs),
    [viewMonth.month0, paletteCache, viewMonthMeta?.mtimeMs]
  );

  // Ô tháng tuỳ biến thiếu/lệch cache palette → trích lại ở nền (trong lúc chờ dùng palette mặc định)
  useEffect(() => {
    if (!viewMonthMeta) return;
    const cacheKey = paletteCacheKey(viewMonthSlot, viewMonthMeta.mtimeMs);
    if (paletteCache[cacheKey] || recomputing.current.has(cacheKey)) return;
    recomputing.current.add(cacheKey);
    void themeReadSlotDataUrl(viewMonthSlot, 'main')
      .then((url) => (url ? recomputePaletteFromDataUrl(viewMonthSlot, url, viewMonthMeta.mtimeMs) : null))
      .then((p) => {
        if (p) setPaletteCache(loadCustomPaletteCache());
      })
      .catch((err) => console.error('[Theme] Trích lại palette thất bại:', err))
      .finally(() => recomputing.current.delete(cacheKey));
  }, [viewMonthMeta, viewMonthSlot, paletteCache]);

  const tokens = useMemo(
    () =>
      buildThemeTokens(palette, {
        mode: EFFECTIVE_MODE,
        accent: config.accent,
        bgOpacity: config.bgOpacity,
      }),
    [palette, config.accent, config.bgOpacity]
  );

  // Gắn token lên <html> trước khi trình duyệt vẽ (không nháy màu); gỡ khi unmount (đăng xuất)
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(tokens.cssVars)) {
      root.style.setProperty(name, value);
    }
    root.dataset.theme = EFFECTIVE_MODE;
  }, [tokens]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    return () => {
      for (const name of Object.keys(tokens.cssVars)) root.style.removeProperty(name);
      delete root.dataset.theme;
    };
    // Chỉ chạy khi unmount: danh sách tên biến cố định
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preload ảnh tháng liền kề (±1) khi người dùng vừa chuyển tháng, lúc trình duyệt rảnh
  const firstMonthRef = useRef(true);
  useEffect(() => {
    if (firstMonthRef.current) {
      firstMonthRef.current = false;
      return;
    }
    const handle = requestIdle(() => {
      for (const delta of [-1, 1]) {
        const m0 = (viewMonth.month0 + delta + 12) % 12;
        const slot = monthSlot(m0);
        if (metaFor(slot, 'main')) continue; // ô tuỳ biến: không preload để giữ LRU gọn
        const img = new Image();
        img.decoding = 'async';
        img.src = defaultAssetUrl(slot);
        void img.decode().catch(() => undefined);
      }
    });
    return () => cancelIdle(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMonth.year, viewMonth.month0]);

  const resetAllCustomThemes = useCallback(async () => {
    await themeResetAll();
    clearCustomPaletteCache();
    setConfig({ ...DEFAULT_THEME_CONFIG });
    setCustomSlots([]);
    setDataUrls({});
    lruOrder.current = [];
    setPaletteCache({});
  }, [setConfig]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      config,
      setConfig,
      resetAllCustomThemes,
      viewMonth,
      palette,
      tokens,
      contrastReport: tokens.contrast,
      customSlots,
      hasCustomSlot,
      getMonthImageSrc,
      getMascotImageSrc,
      ensureSlotImage,
      refreshCustomSlots,
    }),
    [
      config,
      setConfig,
      resetAllCustomThemes,
      viewMonth,
      palette,
      tokens,
      customSlots,
      hasCustomSlot,
      getMonthImageSrc,
      getMascotImageSrc,
      ensureSlotImage,
      refreshCustomSlots,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

/** Truy cập Context giao diện; ném lỗi nếu dùng ngoài `<ThemeProvider>`. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme() phải dùng bên trong <ThemeProvider>.');
  return ctx;
}

/** Bản không ném lỗi — cho component có thể render ngoài Provider (vd. màn đăng nhập). */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}

export default ThemeProvider;
