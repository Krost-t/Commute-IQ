import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Rectangle,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { CoverageResponse } from '../api';
import type { Coords, ScoredRoute } from '../types';

type Props = {
  origin: Coords | null;
  destination: Coords | null;
  onPick: (coords: Coords) => void;
  routes: ScoredRoute[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  enableClickPicking: boolean;
  coverage?: CoverageResponse | 'loading' | null;
};

const EUROPE_CENTER: [number, number] = [48.8566, 6.0];

function makeIcon(label: 'A' | 'B', kind: 'origin' | 'destination') {
  return L.divIcon({
    className: 'trace-marker',
    html: `<div class="trace-marker__inner trace-marker__inner--${kind}">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function ClickHandler({ enabled, onPick }: { enabled: boolean; onPick: (c: Coords) => void }) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      onPick({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

function FitBounds({
  origin,
  destination,
  selectedGeometry,
}: {
  origin: Coords | null;
  destination: Coords | null;
  selectedGeometry: Coords[] | undefined;
}) {
  const map = useMap();
  useEffect(() => {
    if (selectedGeometry && selectedGeometry.length >= 2) {
      const bounds = L.latLngBounds(selectedGeometry.map((c) => [c.lat, c.lon] as [number, number]));
      map.fitBounds(bounds.pad(0.25), { animate: true, duration: 0.6 });
      return;
    }
    if (origin && destination) {
      const bounds = L.latLngBounds(
        [origin.lat, origin.lon],
        [destination.lat, destination.lon],
      );
      map.fitBounds(bounds.pad(0.35), { animate: true, duration: 0.6 });
    } else if (origin) {
      map.flyTo([origin.lat, origin.lon], Math.max(map.getZoom(), 14), { duration: 0.5 });
    }
  }, [map, origin, destination, selectedGeometry]);
  return null;
}

export function MapPanel({
  origin,
  destination,
  onPick,
  routes,
  selectedIndex,
  onSelect,
  enableClickPicking,
  coverage = null,
}: Props) {
  const originIcon = useMemo(() => makeIcon('A', 'origin'), []);
  const destinationIcon = useMemo(() => makeIcon('B', 'destination'), []);

  const selected = routes[selectedIndex];
  const selectedPath =
    selected?.geometry && selected.geometry.length >= 2 ? selected.geometry : undefined;

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={EUROPE_CENTER}
        zoom={5}
        scrollWheelZoom
        zoomControl
        className="h-full w-full"
      >
        {/* Stadia Alidade Smooth Dark — dark theme + place names in local language
            (Paris in FR, München in DE, Roma in IT, Athína in GR, …).
            Free without API key on localhost; production deploy needs a key. */}
        <TileLayer
          attribution='&copy; <a href="https://stadiamaps.com/" target="_blank" rel="noreferrer">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
          url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png"
          maxZoom={20}
        />
        <ClickHandler enabled={enableClickPicking} onPick={onPick} />
        <FitBounds origin={origin} destination={destination} selectedGeometry={selectedPath} />

        {coverage && coverage !== 'loading' && <CoverageLayer coverage={coverage} />}

        {routes.map((r, i) => {
          if (i === selectedIndex || !r.geometry || r.geometry.length < 2) return null;
          return (
            <Polyline
              key={`bg-${i}`}
              positions={r.geometry.map((c) => [c.lat, c.lon])}
              pathOptions={{
                color: '#EDE2C9',
                weight: 2,
                opacity: 0.18,
                lineCap: 'round',
                lineJoin: 'round',
              }}
              eventHandlers={{ click: () => onSelect(i) }}
            />
          );
        })}

        {selectedPath && (
          <>
            <Polyline
              positions={selectedPath.map((c) => [c.lat, c.lon])}
              pathOptions={{
                color: '#C9924A',
                weight: 10,
                opacity: 0.18,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            <Polyline
              positions={selectedPath.map((c) => [c.lat, c.lon])}
              pathOptions={{
                color: '#E0AE6E',
                weight: 3.5,
                opacity: 0.95,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </>
        )}

        {!selectedPath && origin && destination && (
          <Polyline
            positions={[
              [origin.lat, origin.lon],
              [destination.lat, destination.lon],
            ]}
            pathOptions={{
              color: '#C9924A',
              weight: 1.5,
              opacity: 0.55,
              dashArray: '2 6',
              lineCap: 'round',
            }}
          />
        )}

        {origin && <Marker position={[origin.lat, origin.lon]} icon={originIcon} />}
        {destination && <Marker position={[destination.lat, destination.lon]} icon={destinationIcon} />}
      </MapContainer>

      {coverage === 'loading' && <CoverageLoadingHint />}

      {enableClickPicking && (!origin || !destination) && (
        <MapHint origin={origin} destination={destination} />
      )}
    </div>
  );
}

function CoverageLayer({ coverage }: { coverage: CoverageResponse }) {
  return (
    <>
      {coverage.transit.map((t) => {
        if (!t.bbox) return null;
        const isContinental = t.type === 'continental';
        return (
          <Rectangle
            key={t.id}
            bounds={t.bbox}
            pathOptions={{
              color: '#C9924A',
              weight: isContinental ? 1 : 1.5,
              opacity: isContinental ? 0.35 : 0.6,
              fillColor: '#C9924A',
              fillOpacity: isContinental ? 0.04 : 0.08,
              dashArray: isContinental ? '4 6' : undefined,
            }}
          >
            <Tooltip sticky direction="top" opacity={1} className="!bg-paper-elevated !text-ink">
              <span className="text-2xs uppercase tracking-widest">{t.name}</span>
            </Tooltip>
          </Rectangle>
        );
      })}

      {coverage.sharedBike.map((s) => (
        <Circle
          key={s.id}
          center={[s.lat, s.lon]}
          radius={s.radiusKm * 1000}
          pathOptions={{
            color: '#E0AE6E',
            weight: 2,
            opacity: 0.85,
            fillColor: '#C9924A',
            fillOpacity: 0.18,
          }}
        >
          <Tooltip direction="top" opacity={1} className="!bg-paper-elevated !text-ink">
            <div className="px-1 py-0.5">
              <p className="font-display text-sm text-ink">{s.name}</p>
              <p className="text-2xs uppercase tracking-widest text-accent">
                {s.provider} — shared bike
              </p>
            </div>
          </Tooltip>
        </Circle>
      ))}
    </>
  );
}

function CoverageLoadingHint() {
  return (
    <div className="pointer-events-none absolute bottom-6 right-4 z-[400]">
      <div className="border border-line bg-paper-elevated/95 px-3 py-2 backdrop-blur">
        <span className="text-2xs uppercase tracking-widest text-ink-soft">
          Loading data zones…
        </span>
      </div>
    </div>
  );
}

function MapHint({
  origin,
  destination,
}: {
  origin: Coords | null;
  destination: Coords | null;
}) {
  if (origin && destination) return null;
  const message = !origin
    ? 'Click the map to place A — origin'
    : 'Click again to place B — destination';
  return (
    <div className="pointer-events-none absolute left-1/2 top-6 z-[400] -translate-x-1/2">
      <div className="border border-line bg-paper-elevated/95 px-4 py-2 backdrop-blur-md shadow-[0_8px_24px_-12px_rgba(0,0,0,0.55)]">
        <span className="text-2xs uppercase tracking-widest text-ink-soft">{message}</span>
      </div>
    </div>
  );
}
