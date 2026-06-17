import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { MapPanel } from './components/MapPanel';
import { RouteList } from './components/RouteList';
import { WeightsPanel } from './components/WeightsPanel';
import { InputPanel } from './components/InputPanel';
import { fetchCoverage, fetchPlan, type CoverageResponse } from './api';
import {
  DIMENSIONS,
  type AccessibilityMode,
  type Coords,
  type Dimension,
  type ProviderStatus,
  type ScoredRoute,
  type WeatherContext,
} from './types';

const DEFAULT_WEIGHTS: Record<Dimension, number> = Object.fromEntries(
  DIMENSIONS.map((d) => [d, 1]),
) as Record<Dimension, number>;

export function App() {
  const [origin, setOrigin] = useState<Coords | null>(null);
  const [destination, setDestination] = useState<Coords | null>(null);
  const [originLabel, setOriginLabel] = useState<string | null>(null);
  const [destinationLabel, setDestinationLabel] = useState<string | null>(null);
  const [weights, setWeights] = useState<Record<Dimension, number>>(DEFAULT_WEIGHTS);
  const [accessibilityMode, setAccessibilityMode] = useState<AccessibilityMode>('standard');
  const [routes, setRoutes] = useState<ScoredRoute[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [weather, setWeather] = useState<WeatherContext | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [coverageVisible, setCoverageVisible] = useState(false);
  const [coverage, setCoverage] = useState<CoverageResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!coverageVisible || coverage) return;
    const ctrl = new AbortController();
    fetchCoverage(ctrl.signal)
      .then(setCoverage)
      .catch((err) => {
        if (err.name !== 'AbortError') console.warn('coverage fetch failed', err);
      });
    return () => ctrl.abort();
  }, [coverageVisible, coverage]);

  const handleSetOrigin = useCallback((coords: Coords, label: string | null) => {
    setOrigin(coords);
    setOriginLabel(label);
    setError(null);
  }, []);

  const handleSetDestination = useCallback((coords: Coords, label: string | null) => {
    setDestination(coords);
    setDestinationLabel(label);
    setError(null);
  }, []);

  const handleMapPick = useCallback(
    (coords: Coords) => {
      setError(null);
      if (!origin) {
        setOrigin(coords);
        setOriginLabel(null);
        return;
      }
      setDestination(coords);
      setDestinationLabel(null);
    },
    [origin],
  );

  const handleSwap = useCallback(() => {
    setOrigin(destination);
    setDestination(origin);
    setOriginLabel(destinationLabel);
    setDestinationLabel(originLabel);
  }, [origin, destination, originLabel, destinationLabel]);

  const handleClear = useCallback(() => {
    setOrigin(null);
    setDestination(null);
    setOriginLabel(null);
    setDestinationLabel(null);
    setRoutes([]);
    setProviders([]);
    setWeather(undefined);
    setError(null);
    setSelectedIndex(0);
  }, []);

  useEffect(() => {
    if (!origin || !destination) {
      setRoutes([]);
      setProviders([]);
      setWeather(undefined);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchPlan(origin, destination, weights, accessibilityMode, controller.signal)
      .then((res) => {
        setRoutes(res.options);
        setProviders(res.meta.providers ?? []);
        setWeather(res.meta.weather);
        setSelectedIndex(0);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message ?? 'Unknown error');
        setRoutes([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [origin, destination, weights, accessibilityMode]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-paper">
      <Header
        weather={weather}
        coverageVisible={coverageVisible}
        onToggleCoverage={() => setCoverageVisible((v) => !v)}
      />

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="relative h-[55vh] min-h-[320px] flex-1 lg:h-auto">
          <MapPanel
            origin={origin}
            destination={destination}
            onPick={handleMapPick}
            routes={routes}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
            enableClickPicking
            coverage={coverageVisible ? coverage ?? 'loading' : null}
          />
        </section>

        <aside className="relative flex min-h-0 w-full shrink-0 flex-col border-t border-line bg-paper-elevated lg:w-[460px] lg:border-l lg:border-t-0">
          {/* Faint topographic filigree as background atmosphere */}
          <div
            className="pointer-events-none absolute inset-0 topo-fade opacity-60"
            aria-hidden
          />

          <div className="relative flex min-h-0 flex-1 flex-col">
            <InputPanel
              origin={origin}
              destination={destination}
              originLabel={originLabel}
              destinationLabel={destinationLabel}
              onSetOrigin={handleSetOrigin}
              onSetDestination={handleSetDestination}
              onSwap={handleSwap}
              onClear={handleClear}
              accessibilityMode={accessibilityMode}
              onAccessibilityChange={setAccessibilityMode}
            />

            <RouteList
              routes={routes}
              providerStatuses={providers}
              loading={loading}
              error={error}
              hasOrigin={!!origin}
              hasDestination={!!destination}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
            />

            <WeightsPanel weights={weights} defaultWeights={DEFAULT_WEIGHTS} onChange={setWeights} />
          </div>
        </aside>
      </main>
    </div>
  );
}
