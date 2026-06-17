import type { Coords, ProviderResult, RouteOption } from '../types.js';
import { haversineKm } from '../utils/geo.js';

const MIN_DISTANCE_KM = 20;
const DRIVING_DETOUR_FACTOR = 1.25;
const AVERAGE_CAR_SPEED_KMH = 80;
const PICKUP_OVERHEAD_MIN = 15;
const COST_PER_KM_EUR = 0.05;

export function fetchBlaBlaCarRoutes(from: Coords, to: Coords): ProviderResult {
  const directKm = haversineKm(from, to);
  if (directKm < MIN_DISTANCE_KM) {
    return {
      status: {
        provider: 'blablacar-mock',
        ok: true,
        reason: 'no_coverage',
        message: 'Trips under 20 km are not relevant for carpool',
      },
      routes: [],
    };
  }

  const distanceKm = directKm * DRIVING_DETOUR_FACTOR;
  const durationMin = Math.round((distanceKm / AVERAGE_CAR_SPEED_KMH) * 60 + PICKUP_OVERHEAD_MIN);
  const costEur = Math.round(distanceKm * COST_PER_KM_EUR * 10) / 10;

  const route: RouteOption = {
    mode: 'carpool',
    durationMin,
    distanceKm: Math.round(distanceKm * 10) / 10,
    costEur,
    provider: 'blablacar-mock',
    geometry: [from, to],
  };

  return {
    status: { provider: 'blablacar-mock', ok: true },
    routes: [route],
  };
}
