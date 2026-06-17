import type { Coords, ProviderResult, RouteOption } from '../types.js';
import { haversineKm } from '../utils/geo.js';
import { estimateCo2Grams, estimateCostEur } from '../scoring/index.js';

const MIN_FLIGHT_DISTANCE_KM = 400;
const FIXED_OVERHEAD_MIN = 210;
const CRUISE_KMH = 800;
const TRACK_FACTOR = 1.15;

export function fetchFlightRoutes(from: Coords, to: Coords): ProviderResult {
  const crowKm = haversineKm(from, to);

  if (crowKm < MIN_FLIGHT_DISTANCE_KM) {
    return {
      status: {
        provider: 'flight',
        ok: true,
        reason: 'no_coverage',
        message: `Too short for flight (< ${MIN_FLIGHT_DISTANCE_KM} km)`,
      },
      routes: [],
    };
  }

  const flightKm = Math.round(crowKm * TRACK_FACTOR);
  const cruiseMin = Math.round((flightKm / CRUISE_KMH) * 60);

  const base: RouteOption = {
    mode: 'flight',
    durationMin: FIXED_OVERHEAD_MIN + cruiseMin,
    distanceKm: Math.round(flightKm * 10) / 10,
    provider: 'flight',
    geometry: [from, to],
  };

  const route: RouteOption = {
    ...base,
    costEur: Math.round(estimateCostEur(base) * 100) / 100,
    co2Grams: Math.round(estimateCo2Grams(base)),
  };

  return {
    status: { provider: 'flight', ok: true },
    routes: [route],
  };
}
