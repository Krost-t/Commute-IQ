import axios from 'axios';
import { config } from '../config.js';
import type { Coords, ProviderResult, RouteOption } from '../types.js';
import { describeAxiosError, reasonFromStatus } from '../utils/axiosError.js';
import { haversineKm, pointInBbox, type BBox } from '../utils/geo.js';

type VbbPoint = {
  latitude?: number;
  longitude?: number;
  location?: { latitude?: number; longitude?: number };
};

type VbbLeg = {
  mode?: string;
  walking?: boolean;
  departure?: string;
  arrival?: string;
  distance?: number;
  line?: { name?: string };
  origin?: VbbPoint;
  destination?: VbbPoint;
};

type VbbJourney = {
  legs: VbbLeg[];
};

type VbbJourneysResponse = {
  journeys?: VbbJourney[];
};

function extractCoords(point: VbbPoint | undefined): Coords | null {
  if (!point) return null;
  const lat = point.latitude ?? point.location?.latitude;
  const lon = point.longitude ?? point.location?.longitude;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  return { lat, lon };
}

function legDistanceKm(leg: VbbLeg): number {
  if (typeof leg.distance === 'number' && leg.distance > 0) {
    return leg.distance / 1000;
  }
  const from = extractCoords(leg.origin);
  const to = extractCoords(leg.destination);
  if (!from || !to) return 0;
  return haversineKm(from, to);
}

function legsToGeometry(legs: VbbLeg[]): Coords[] {
  const path: Coords[] = [];
  for (const leg of legs) {
    const from = extractCoords(leg.origin);
    const to = extractCoords(leg.destination);
    if (from && (path.length === 0 || !sameCoord(path[path.length - 1]!, from))) {
      path.push(from);
    }
    if (to) path.push(to);
  }
  return path;
}

function sameCoord(a: Coords, b: Coords): boolean {
  return Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6;
}

function buildEndpointParams(from: Coords, to: Coords): Record<string, string | number> {
  return {
    'from.latitude': from.lat,
    'from.longitude': from.lon,
    'from.address': 'origin',
    'to.latitude': to.lat,
    'to.longitude': to.lon,
    'to.address': 'destination',
    results: 4,
    stopovers: 'false',
    remarks: 'false',
  };
}

function normalizeJourney(journey: VbbJourney): RouteOption | null {
  const legs = journey.legs ?? [];
  if (legs.length === 0) return null;

  const first = legs[0];
  const last = legs[legs.length - 1];
  if (!first?.departure || !last?.arrival) return null;

  const departureMs = Date.parse(first.departure);
  const arrivalMs = Date.parse(last.arrival);
  if (Number.isNaN(departureMs) || Number.isNaN(arrivalMs)) return null;

  const durationMin = Math.max(0, Math.round((arrivalMs - departureMs) / 60000));
  const distanceKm = legs.reduce((sum, leg) => sum + legDistanceKm(leg), 0);
  const transitLegs = legs.filter((leg) => !leg.walking);
  const transfers = Math.max(0, transitLegs.length - 1);
  const allWalking = legs.every((leg) => leg.walking);
  const geometry = legsToGeometry(legs);

  return {
    mode: allWalking ? 'walking' : 'transit',
    durationMin,
    distanceKm: Math.round(distanceKm * 10) / 10,
    transfers,
    provider: 'vbb',
    geometry: geometry.length >= 2 ? geometry : undefined,
  };
}

export const VBB_BBOX: BBox = {
  minLat: 51.36,
  maxLat: 53.56,
  minLon: 11.27,
  maxLon: 14.77,
};

export async function fetchVbbRoutes(from: Coords, to: Coords): Promise<ProviderResult> {
  if (!pointInBbox(from, VBB_BBOX) && !pointInBbox(to, VBB_BBOX)) {
    return {
      status: {
        provider: 'vbb',
        ok: true,
        reason: 'no_coverage',
        message: 'Outside Berlin / Brandenburg coverage',
      },
      routes: [],
    };
  }

  const url = `${config.vbb.baseUrl}/journeys`;
  const params = buildEndpointParams(from, to);

  try {
    const { data } = await axios.get<VbbJourneysResponse>(url, {
      params,
      timeout: 8000,
    });
    const journeys = data.journeys ?? [];
    const routes = journeys
      .map(normalizeJourney)
      .filter((opt): opt is RouteOption => opt !== null);
    return { status: { provider: 'vbb', ok: true }, routes };
  } catch (err) {
    const { status, message } = describeAxiosError(err);
    console.warn(`[vbb] fetch failed: ${message}`);
    return {
      status: { provider: 'vbb', ok: false, reason: reasonFromStatus(status), message },
      routes: [],
    };
  }
}
