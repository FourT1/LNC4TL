// ============================================================================
// theme/ThemeProvider.tsx — Context ảnh LINH VẬT: danh sách ô tuỳ biến và nguồn ảnh
// (data URI tuỳ biến có LRU hoặc URL mặc định /themes/mascots/...).
// Từ 0.3.0 app dùng một bảng màu Sáng cố định (tailwind.config.js) nên Provider này
// không còn tính màu, không còn ảnh tháng; nó cũng chạy bước dọn dữ liệu cũ một lần.
// ============================================================================
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  defaultAssetUrl,
  mascotSlot,
  type BranchSlug,
  type MascotAspectRatio,
  type MascotGender,
  type ThemeAssetVariant,
  type ThemeSlotId,
} from '../../core/theme';
import {
  themeListSlots,
  themeReadSlotDataUrl,
  themeResetAll,
  type CustomSlotMeta,
} from '../../data/theme/custom_theme_fs';
import { runLegacyThemeCleanup } from '../../data/theme/legacy_cleanup';

export interface ThemeContextValue {
  resetAllCustomThemes: () => Promise<void>;
  customSlots: CustomSlotMeta[];
  hasCustomSlot: (slot: ThemeSlotId, variant?: ThemeAssetVariant) => boolean;
  /** URL ảnh linh vật; `null` khi ô tuỳ biến đang nạp. Ô tuỳ biến chỉ có 1 ảnh nên dùng chung cho cả 2 tỷ lệ. */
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

/** Bộ đệm LRU data URI: giữ tối đa 3 ảnh linh vật tuỳ biến (ảnh ~200–800 KB base64). */
const LRU_LIMIT = 3;

const slotKey = (slot: ThemeSlotId, variant: ThemeAssetVariant) => `${slot}:${variant}`;

interface CachedDataUrl {
  url: string;
  mtimeMs: number;
}

export interface ThemeProviderProps {
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [customSlots, setCustomSlots] = useState<CustomSlotMeta[]>([]);
  const [dataUrls, setDataUrls] = useState<Record<string, CachedDataUrl>>({});
  const lruOrder = useRef<string[]>([]);
  const inflight = useRef<Set<string>>(new Set());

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
      // Chỉ quan tâm ô linh vật; ảnh tháng cũ (nếu còn sót) bị bỏ qua
      const list = (await themeListSlots()).filter((m) => m.slot.startsWith('mascot-'));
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
    } catch (err) {
      console.error('[Theme] Không đọc được danh sách ảnh tuỳ biến:', err);
    }
  }, []);

  // Dọn dữ liệu giao diện cũ (một lần khi lên 0.3.0) rồi mới đọc danh sách ô
  useEffect(() => {
    void runLegacyThemeCleanup().finally(() => void refreshCustomSlots());
  }, [refreshCustomSlots]);

  /** Nạp data URI của ô tuỳ biến vào LRU. */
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
            // Loại ảnh cũ nhất khi vượt hạn mức
            while (order.length > LRU_LIMIT) {
              const evict = order.shift()!;
              delete next[evict];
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

  const getMascotImageSrc = useCallback<ThemeContextValue['getMascotImageSrc']>(
    (slug, gender, ratio = '1x1', variant = 'main') => {
      const slot = mascotSlot(slug, gender);
      const meta = metaFor(slot, variant);
      if (!meta) return defaultAssetUrl(slot, ratio);
      const cached = dataUrls[slotKey(slot, variant)];
      return cached && cached.mtimeMs === meta.mtimeMs ? cached.url : null;
    },
    [dataUrls, metaFor]
  );

  const resetAllCustomThemes = useCallback(async () => {
    await themeResetAll();
    setCustomSlots([]);
    setDataUrls({});
    lruOrder.current = [];
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      resetAllCustomThemes,
      customSlots,
      hasCustomSlot,
      getMascotImageSrc,
      ensureSlotImage,
      refreshCustomSlots,
    }),
    [resetAllCustomThemes, customSlots, hasCustomSlot, getMascotImageSrc, ensureSlotImage, refreshCustomSlots]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

/** Truy cập Context giao diện; ném lỗi nếu dùng ngoài `<ThemeProvider>`. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme() phải dùng bên trong <ThemeProvider>.');
  return ctx;
}

/** Bản không ném lỗi — cho component có thể render ngoài Provider. */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}

export default ThemeProvider;
