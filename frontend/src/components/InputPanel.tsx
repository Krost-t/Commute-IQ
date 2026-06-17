import { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  ArrowUpDown,
  CornerDownLeft,
  Loader2,
  LocateFixed,
  MapPin,
  MousePointerClick,
  Search,
  X,
} from 'lucide-react';
import { geocode, reverseGeocode, type GeocodedPlace } from '../api';
import type { AccessibilityMode, Coords } from '../types';

type Mode = 'map' | 'address';

type Props = {
  origin: Coords | null;
  destination: Coords | null;
  originLabel: string | null;
  destinationLabel: string | null;
  onSetOrigin: (coords: Coords, label: string | null) => void;
  onSetDestination: (coords: Coords, label: string | null) => void;
  onSwap: () => void;
  onClear: () => void;
  accessibilityMode: AccessibilityMode;
  onAccessibilityChange: (m: AccessibilityMode) => void;
};

export function InputPanel({
  origin,
  destination,
  originLabel,
  destinationLabel,
  onSetOrigin,
  onSetDestination,
  onSwap,
  onClear,
  accessibilityMode,
  onAccessibilityChange,
}: Props) {
  const [mode, setMode] = useState<Mode>('map');
  const canSwap = !!origin && !!destination;

  return (
    <div className="relative border-b border-line">
      <div className="flex items-center justify-between px-5 pt-5">
        <h2 className="eyebrow">Trip</h2>
        <div className="flex items-center gap-3">
          {canSwap && (
            <button
              type="button"
              onClick={onSwap}
              title="Swap origin and destination"
              className="flex items-center gap-1 text-2xs uppercase tracking-widest text-ink-muted transition-colors hover:text-accent"
            >
              <ArrowUpDown size={11} strokeWidth={2} /> Swap
            </button>
          )}
          {(origin || destination) && (
            <button
              type="button"
              onClick={onClear}
              className="flex items-center gap-1 text-2xs uppercase tracking-widest text-ink-muted transition-colors hover:text-danger"
            >
              <X size={11} strokeWidth={2} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 border-y border-line bg-paper-deep/40">
        <ModeButton active={mode === 'map'} onClick={() => setMode('map')} icon={<MousePointerClick size={12} strokeWidth={1.75} />}>
          Pick on map
        </ModeButton>
        <ModeButton active={mode === 'address'} onClick={() => setMode('address')} icon={<Search size={12} strokeWidth={1.75} />}>
          Address
        </ModeButton>
      </div>

      <div className="px-5 py-4">
        {mode === 'map' ? (
          <MapModeView origin={origin} destination={destination} originLabel={originLabel} destinationLabel={destinationLabel} />
        ) : (
          <AddressModeView
            origin={origin}
            destination={destination}
            originLabel={originLabel}
            destinationLabel={destinationLabel}
            onSetOrigin={onSetOrigin}
            onSetDestination={onSetDestination}
          />
        )}

        <AccessibilityToggle value={accessibilityMode} onChange={onAccessibilityChange} />
      </div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex items-center justify-center gap-1.5 px-3 py-3 text-2xs uppercase tracking-widest transition-colors ${
        active
          ? 'bg-paper-elevated text-ink'
          : 'text-ink-muted hover:bg-paper-raised/40 hover:text-ink-soft'
      }`}
    >
      {icon}
      <span>{children}</span>
      {active && (
        <span className="absolute inset-x-3 bottom-0 h-[2px] bg-accent" aria-hidden />
      )}
    </button>
  );
}

function MapModeView({
  origin,
  destination,
  originLabel,
  destinationLabel,
}: {
  origin: Coords | null;
  destination: Coords | null;
  originLabel: string | null;
  destinationLabel: string | null;
}) {
  return (
    <div className="relative">
      <PointRow
        marker="A"
        kind="origin"
        coords={origin}
        label={originLabel}
        placeholder="Click the map to place A"
      />

      {/* Dotted connector */}
      <div className="ml-3 my-1 flex items-center" aria-hidden>
        <div className="h-4 border-l border-dotted border-line-strong" />
      </div>

      <PointRow
        marker="B"
        kind="destination"
        coords={destination}
        label={destinationLabel}
        placeholder="Click again to place B"
      />
    </div>
  );
}

function PointRow({
  marker,
  kind,
  coords,
  label,
  placeholder,
}: {
  marker: 'A' | 'B';
  kind: 'origin' | 'destination';
  coords: Coords | null;
  label: string | null;
  placeholder: string;
}) {
  return (
    <div className="flex items-center gap-3 border border-line bg-paper-raised/60 px-3 py-2.5 transition-colors hover:border-line-strong">
      <MarkerBadge marker={marker} kind={kind} />
      <div className="min-w-0 flex-1">
        {coords ? (
          <>
            <p className="truncate text-xs text-ink">{label ?? `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`}</p>
            {label && (
              <p className="num font-mono text-2xs text-ink-muted">
                {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
              </p>
            )}
          </>
        ) : (
          <p className="text-2xs uppercase tracking-widest text-ink-muted">{placeholder}</p>
        )}
      </div>
    </div>
  );
}

function MarkerBadge({
  marker,
  kind,
}: {
  marker: 'A' | 'B';
  kind: 'origin' | 'destination';
}) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center font-mono text-2xs font-semibold rounded-full ${
        kind === 'origin'
          ? 'bg-ink text-paper border border-ink-soft'
          : 'bg-accent text-paper border border-accent-light'
      }`}
    >
      {marker}
    </span>
  );
}

function AddressModeView({
  origin,
  destination,
  originLabel,
  destinationLabel,
  onSetOrigin,
  onSetDestination,
}: {
  origin: Coords | null;
  destination: Coords | null;
  originLabel: string | null;
  destinationLabel: string | null;
  onSetOrigin: (coords: Coords, label: string | null) => void;
  onSetDestination: (coords: Coords, label: string | null) => void;
}) {
  return (
    <div>
      <AddressInput
        marker="A"
        kind="origin"
        coords={origin}
        label={originLabel}
        placeholder="From — type an address"
        onSelect={onSetOrigin}
        allowGeolocation
      />
      <div className="ml-3 my-1 flex items-center" aria-hidden>
        <div className="h-4 border-l border-dotted border-line-strong" />
      </div>
      <AddressInput
        marker="B"
        kind="destination"
        coords={destination}
        label={destinationLabel}
        placeholder="To — type an address"
        onSelect={onSetDestination}
      />
    </div>
  );
}

function AddressInput({
  marker,
  kind,
  coords,
  label,
  placeholder,
  onSelect,
  allowGeolocation = false,
}: {
  marker: 'A' | 'B';
  kind: 'origin' | 'destination';
  coords: Coords | null;
  label: string | null;
  placeholder: string;
  onSelect: (coords: Coords, label: string | null) => void;
  allowGeolocation?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    const t = setTimeout(() => {
      geocode(query, ctrl.signal)
        .then((items) => {
          if (!ctrl.signal.aborted) setResults(items);
        })
        .catch((e) => {
          if (e.name !== 'AbortError') setError(String(e.message ?? e));
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 350);

    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function handleGeolocate() {
    if (!navigator.geolocation) {
      setError('Geolocation not available in this browser');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const c = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        let label: string | null = null;
        try {
          label = await reverseGeocode(c);
        } catch {
          label = null;
        }
        onSelect(c, label ?? 'My location');
        setQuery('');
        setOpen(false);
        setLocating(false);
      },
      (err) => {
        setError(err.message || 'Geolocation failed');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`flex items-center gap-3 border bg-paper-raised/60 px-3 py-2.5 transition-colors ${
          open ? 'border-accent/60' : 'border-line hover:border-line-strong'
        }`}
      >
        <MarkerBadge marker={marker} kind={kind} />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setError(null);
          }}
          onFocus={() => setOpen(true)}
          placeholder={coords && !query ? (label ?? `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`) : placeholder}
          className="num min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
        />
        {loading && <Loader2 size={12} strokeWidth={2} className="animate-spin text-ink-muted" />}
        {allowGeolocation && (
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={locating}
            title="Use my location"
            className="flex h-7 w-7 items-center justify-center border border-line bg-paper-deep/40 text-ink-soft transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-50"
          >
            {locating ? (
              <Loader2 size={11} strokeWidth={2} className="animate-spin" />
            ) : (
              <LocateFixed size={11} strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>

      {open && (results.length > 0 || error) && (
        <div className="absolute left-0 right-0 top-full z-[600] mt-1 max-h-72 overflow-y-auto border border-line bg-paper-elevated shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)]">
          {error && (
            <p className="px-3 py-2 text-2xs uppercase tracking-widest text-danger">{error}</p>
          )}
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onSelect(r.coords, r.label);
                setQuery('');
                setOpen(false);
              }}
              className="group flex w-full items-start gap-3 border-b border-line px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-paper-raised/60"
            >
              <MapPin size={12} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-muted group-hover:text-accent" />
              <span className="text-xs leading-snug text-ink">{r.label}</span>
              <CornerDownLeft
                size={10}
                strokeWidth={2}
                className="ml-auto mt-0.5 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AccessibilityToggle({
  value,
  onChange,
}: {
  value: AccessibilityMode;
  onChange: (m: AccessibilityMode) => void;
}) {
  const active = value === 'wheelchair';
  return (
    <button
      type="button"
      onClick={() => onChange(active ? 'standard' : 'wheelchair')}
      className={`mt-4 flex w-full items-center justify-between border px-3 py-2.5 transition-colors ${
        active
          ? 'border-accent bg-accent/[0.07] text-ink shadow-brass-glow'
          : 'border-line bg-paper-raised/40 text-ink-soft hover:border-accent/40 hover:text-ink'
      }`}
    >
      <span className="flex items-center gap-2.5">
        <Accessibility
          size={14}
          strokeWidth={1.75}
          className={active ? 'text-accent' : 'text-ink-soft'}
        />
        <span className="text-2xs uppercase tracking-widest">
          Wheelchair / reduced mobility
        </span>
      </span>
      <span
        className={`text-2xs uppercase tracking-widest ${
          active ? 'text-accent' : 'text-ink-muted'
        }`}
      >
        {active ? 'On' : 'Off'}
      </span>
    </button>
  );
}
