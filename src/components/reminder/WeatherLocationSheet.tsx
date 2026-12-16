import React, { useMemo, useState } from 'react';
import { Check, LocateFixed, Search, Settings, X } from 'lucide-react';
import ModalShell from '../shared/ModalShell';
import {
  placeLabel,
  searchVietnamPlaces,
  type SavedWeatherLocation,
  type VietnamPlace,
  type WeatherRegion,
} from '../../data/weather_locations';
import { isGpsSupported, type GpsIssue } from '../../data/weather_service';

interface WeatherLocationSheetProps {
  isOpen: boolean;
  location: SavedWeatherLocation | null;
  locationIssue: GpsIssue | null;
  onClose: () => void;
  onRequestGps: () => void;
  onOpenSettings: () => void;
  onSelectPlace: (place: VietnamPlace) => void;
}

const REGIONS: WeatherRegion[] = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];

/** Câu giải thích và nhãn nút ứng với từng lỗi GPS (dùng chung cho thẻ và bảng chọn) */
export const GPS_ISSUE_TEXT: Record<GpsIssue, { message: string; action: string; opensSettings: boolean }> = {
  denied: {
    message: 'Chưa được phép dùng vị trí.',
    action: 'Bật vị trí',
    opensSettings: false,
  },
  blocked: {
    message: 'Quyền vị trí đang bị chặn cho ứng dụng này.',
    action: 'Mở cài đặt quyền',
    opensSettings: true,
  },
  'services-off': {
    message: 'Vị trí của máy đang tắt.',
    action: 'Bật Vị trí của máy',
    opensSettings: true,
  },
  unavailable: {
    message: 'Chưa đọc được GPS.',
    action: 'Thử lại',
    opensSettings: false,
  },
};

/** Bảng chọn vị trí dự báo: GPS của máy hoặc 34 tỉnh/thành (tìm được cả tên cũ). */
const WeatherLocationSheet: React.FC<WeatherLocationSheetProps> = ({
  isOpen,
  location,
  locationIssue,
  onClose,
  onRequestGps,
  onOpenSettings,
  onSelectPlace,
}) => {
  const [query, setQuery] = useState('');
  const places = useMemo(() => searchVietnamPlaces(query), [query]);
  const searching = query.trim() !== '';

  const close = () => {
    setQuery('');
    onClose();
  };

  const issueText = locationIssue ? GPS_ISSUE_TEXT[locationIssue] : null;
  const usingGps = location?.mode === 'auto';

  const renderPlace = (place: VietnamPlace) => {
    const selected = location?.mode === 'manual' && location.provinceId === place.id;
    return (
      <li key={place.id}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => {
            onSelectPlace(place);
            close();
          }}
          className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-sm focus-ring ${
            selected ? 'bg-accent/15 text-accent-fg font-semibold' : 'text-ink active:bg-paper-sunk'
          }`}
        >
          <span className="min-w-0 break-words">{placeLabel(place)}</span>
          {selected ? (
            <Check className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          ) : place.city ? (
            <span className="shrink-0 text-xs text-ink-mute">{place.city}</span>
          ) : null}
        </button>
      </li>
    );
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={close}
      mobileVariant="sheet"
      panelClassName="sheet-slide-up bg-paper-rail border border-line/80 rounded-2xl shadow-2xl overflow-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chọn vị trí dự báo thời tiết"
        className="weather-sheet flex flex-col"
      >
        <div className="shrink-0 px-4 pt-3 pb-3 space-y-2.5 border-b border-line">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">Vị trí dự báo</h3>
            <button
              type="button"
              onClick={close}
              aria-label="Đóng"
              className="-mr-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-ink-soft focus-ring"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>

          {isGpsSupported() && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (issueText?.opensSettings) onOpenSettings();
                  else onRequestGps();
                  close();
                }}
                className={`w-full min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border text-sm font-semibold focus-ring ${
                  usingGps
                    ? 'bg-accent/15 border-accent/45 text-accent-fg'
                    : 'bg-paper-card border-line text-ink active:bg-paper-sunk'
                }`}
              >
                {issueText?.opensSettings ? (
                  <Settings className="w-4 h-4 shrink-0 text-accent-fg" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <LocateFixed className="w-4 h-4 shrink-0 text-accent-fg" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span className="flex-1 text-left">
                  {issueText?.opensSettings ? issueText.action : 'Dùng vị trí máy'}
                </span>
                {usingGps && <Check className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />}
              </button>
              {issueText && <p className="text-xs text-ink-soft">{issueText.message}</p>}
            </>
          )}

          <label className="relative block">
            <span className="sr-only">Tìm tỉnh hoặc thành phố</span>
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-mute pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tỉnh/thành, gõ được cả tên cũ"
              autoComplete="off"
              enterKeyHint="search"
              className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-paper-card border border-line text-base text-ink placeholder-ink-mute focus:outline-none focus:border-accent"
            />
          </label>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 py-2">
          {places.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-ink-soft">
              Không có tỉnh/thành nào khớp “{query.trim()}”.
            </p>
          ) : searching ? (
            <ul>{places.map(renderPlace)}</ul>
          ) : (
            REGIONS.map((region) => (
              <section key={region} className="mb-2">
                <h4 className="px-3 pt-2 pb-1 text-xs font-semibold text-ink-mute">{region}</h4>
                <ul>{places.filter((p) => p.region === region).map(renderPlace)}</ul>
              </section>
            ))
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export default WeatherLocationSheet;
