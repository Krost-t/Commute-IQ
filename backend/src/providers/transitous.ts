import axios from 'axios';
import type { Coords, ProviderResult, RouteOption } from '../types.js';
import { describeAxiosError, reasonFromStatus } from '../utils/axiosError.js';
import { haversineKm } from '../utils/geo.js';
import { decodePolyline } from '../utils/polyline.js';

const BASE_URL = 'https://api.transitous.org/api/v1/plan';
const NUM_ITINERARIES = 3;

type TransitousLeg = {
  mode?: string;
  duration?: number;
  from?: { lat?: number; lon?: number };
  to?: { lat?: number; lon?: number };
  legGeometry?: { points?: string; precision?: number };
};

type TransitousItinerary = {
  duration?: number;
  transfers?: number;
  legs?: TransitousLeg[];
};

type TransitousResponse = {
  itineraries?: TransitousItinerary[];
  error?: string;
};

function decodeLegGeometry(leg: TransitousLeg): Coords[] {
  const points = leg.legGeometry?.points;
  if (!points) {
    const from = leg.from?.lat !== undefined && leg.from.lon !== undefined ? { lat: leg.from.lat, lon: leg.from.lon } : null;
    const to = leg.to?.lat !== undefined && leg.to.lon !== undefined ? { lat: leg.to.lat, lon: leg.to.lon } : null;
    return [from, to].filter((c): c is Coords => c !== null);
  }
  const precision = leg.legGeometry?.precision ?? 5;
  return decodePolyline(points, precision);
}

function buildItineraryGeometry(legs: TransitousLeg[]): Coords[] {
  const path: Coords[] = [];
  for (const leg of legs) {
    const points = decodeLegGeometry(leg);
    for (const c of points) {
      const last = path[path.length - 1];
      if (!last || Math.abs(last.lat - c.lat) > 1e-7 || Math.abs(last.lon - c.lon) > 1e-7) {
        path.push(c);
      }
    }
  }
  return path;
}

function totalDistanceKm(geometry: Coords[]): number {
  let total = 0;
  for (let i = 1; i < geometry.length; i++) {
    total += haversineKm(geometry[i - 1]!, geometry[i]!);
  }
  return total;
}

function normalizeItinerary(itin: TransitousItinerary): RouteOption | null {
  const legs = itin.legs ?? [];
  if (legs.length === 0 || typeof itin.duration !== 'number') return null;

  const geometry = buildItineraryGeometry(legs);
  if (geometry.length < 2) return null;

  const allWalking = legs.every((l) => l.mode === 'WALK');
  const distanceKm = totalDistanceKm(geometry);

  return {
    mode: allWalking ? 'walking' : 'transit',
    durationMin: Math.max(0, Math.round(itin.duration / 60)),
    distanceKm: Math.round(distanceKm * 10) / 10,
    transfers: itin.transfers ?? 0,
    provider: 'transitous',
    geometry,
  };
}

export async function fetchTransitousRoutes(from: Coords, to: Coords): Promise<ProviderResult> {
  const time = new Date().toISOString().split('.')[0] + 'Z';
  const url = `${BASE_URL}?fromPlace=${from.lat},${from.lon}&toPlace=${to.lat},${to.lon}&time=${time}&numItineraries=${NUM_ITINERARIES}`;

  try {
    const { data } = await axios.get<TransitousResponse>(url, { timeout: 12000 });
    if (data.error) {
      return {
        status: {
          provider: 'transitous',
          ok: false,
          reason: 'unavailable',
          message: data.error,
        },
        routes: [],
      };
    }
    const itineraries = data.itineraries ?? [];
    const routes = itineraries
      .filter((it) => (it.legs ?? []).some((l) => l.mode && l.mode !== 'WALK'))
      .map(normalizeItinerary)
      .filter((r): r is RouteOption => r !== null)
      .slice(0, NUM_ITINERARIES);

    return {
      status: { provider: 'transitous', ok: true },
      routes,
    };
  } catch (err) {
    const { status, message } = describeAxiosError(err);
    console.warn(`[transitous] fetch failed: ${message}`);
    return {
      status: {
        provider: 'transitous',
        ok: false,
        reason: reasonFromStatus(status),
        message,
      },
      routes: [],
    };
  }
}
