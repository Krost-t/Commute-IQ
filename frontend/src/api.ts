import type { AccessibilityMode, Coords, Dimension, PlanResponse } from './types';

export async function fetchPlan(
  from: Coords,
  to: Coords,
  weights: Partial<Record<Dimension, number>>,
  accessibilityMode: AccessibilityMode,
  signal?: AbortSignal,
): Promise<PlanResponse> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, weights, accessibilityMode }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Plan request failed (${res.status}): ${text}`);
  }
  return (await res.json()) as PlanResponse;
}

type NominatimResult = {
  lat: string;
  lon: string;
  display_name: string;
  place_id: number;
};

export type GeocodedPlace = {
  id: number;
  label: string;
  coords: Coords;
};

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

function nominatimUrl(path: 'search' | 'reverse', params: Record<string, string>): string {
  const url = new URL(`${NOMINATIM_BASE}/${path}`);
  url.searchParams.set('format', 'jsonv2');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

export async function geocode(query: string, signal?: AbortSignal): Promise<GeocodedPlace[]> {
  if (query.trim().length < 3) return [];
  const url = nominatimUrl('search', { q: query, limit: '6', addressdetails: '0' });
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  if (!res.ok) throw new Error(`Geocoding failed: ${res.status}`);
  const data = (await res.json()) as NominatimResult[];
  return data.map((r) => ({
    id: r.place_id,
    label: r.display_name,
    coords: { lat: Number(r.lat), lon: Number(r.lon) },
  }));
}

export async function reverseGeocode(coords: Coords, signal?: AbortSignal): Promise<string | null> {
  const url = nominatimUrl('reverse', {
    lat: String(coords.lat),
    lon: String(coords.lon),
    zoom: '16',
  });
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { display_name?: string };
  return data.display_name ?? null;
}

export type CoverageSharedBike = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  radiusKm: number;
  provider: string;
};

export type CoverageTransit = {
  id: string;
  name: string;
  type: 'regional' | 'continental';
  bbox?: [[number, number], [number, number]];
};

export type CoverageResponse = {
  sharedBike: CoverageSharedBike[];
  transit: CoverageTransit[];
};

export async function fetchCoverage(signal?: AbortSignal): Promise<CoverageResponse> {
  const res = await fetch('/api/coverage', { signal });
  if (!res.ok) throw new Error(`Coverage request failed (${res.status})`);
  return (await res.json()) as CoverageResponse;
}
