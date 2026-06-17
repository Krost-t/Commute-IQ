import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { fetchVbbRoutes } from '../providers/vbb.js';
import { fetchWeather } from '../providers/openMeteo.js';
import { fetchOrsRoutes } from '../providers/ors.js';
import { fetchSharedBikeRoutes } from '../providers/sharedBike.js';
import { fetchTransitousRoutes } from '../providers/transitous.js';
import { fetchBlaBlaCarRoutes } from '../providers/blablacar.js';
import { fetchFlightRoutes } from '../providers/flight.js';
import { buildTimeContext, resolveWeights, scoreRoutes } from '../scoring/index.js';
import { haversineKm } from '../utils/geo.js';
import {
  DIMENSIONS,
  type Dimension,
  type PlanResponse,
  type ProviderResult,
  type ProviderStatus,
  type RouteOption,
  type TransportMode,
} from '../types.js';

async function settleProvider(
  name: string,
  promise: Promise<ProviderResult> | ProviderResult,
): Promise<ProviderResult> {
  try {
    return await Promise.resolve(promise);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[${name}] unexpected error: ${message}`);
    const status: ProviderStatus = {
      provider: name,
      ok: false,
      reason: 'unknown',
      message,
    };
    return { status, routes: [] };
  }
}

const MAX_REASONABLE_DISTANCE_KM: Partial<Record<TransportMode, number>> = {
  walking: 8,
  cycling: 30,
  shared_bike: 12,
  shared_scooter: 10,
};

function filterReasonableModes(routes: RouteOption[], crowKm: number): RouteOption[] {
  return routes.filter((r) => {
    const cap = MAX_REASONABLE_DISTANCE_KM[r.mode];
    return cap === undefined || crowKm <= cap;
  });
}

const coordsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

const weightsSchema = z
  .record(z.enum(DIMENSIONS), z.number().min(0))
  .optional();

const planRequestSchema = z.object({
  from: coordsSchema,
  to: coordsSchema,
  weights: weightsSchema,
  accessibilityMode: z.enum(['standard', 'wheelchair']).optional(),
});

const WHEELCHAIR_BLOCKED: Set<TransportMode> = new Set([
  'cycling',
  'shared_bike',
  'shared_scooter',
]);

export const planRouter = Router();

planRouter.post('/plan', async (req: Request, res: Response) => {
  const parsed = planRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid request body',
      details: parsed.error.flatten(),
    });
  }

  const { from, to, weights: userWeights, accessibilityMode = 'standard' } = parsed.data;
  const isWheelchair = accessibilityMode === 'wheelchair';

  const [vbb, transitous, ors, sharedBike, carpool, flight, weather] = await Promise.all([
    settleProvider('vbb', fetchVbbRoutes(from, to)),
    settleProvider('transitous', fetchTransitousRoutes(from, to)),
    settleProvider('ors', fetchOrsRoutes(from, to)),
    settleProvider('shared-bike', fetchSharedBikeRoutes(from, to)),
    settleProvider('blablacar-mock', fetchBlaBlaCarRoutes(from, to)),
    settleProvider('flight', fetchFlightRoutes(from, to)),
    fetchWeather(from).catch(() => null),
  ]);

  const transitRoutes = vbb.routes.length > 0 ? vbb.routes : transitous.routes;

  const allRoutes: RouteOption[] = [
    ...transitRoutes,
    ...ors.routes,
    ...sharedBike.routes,
    ...carpool.routes,
    ...flight.routes,
  ];
  const providers = [
    vbb.status,
    transitous.status,
    ors.status,
    sharedBike.status,
    carpool.status,
    flight.status,
  ];

  const crowKm = haversineKm(from, to);
  const distanceFiltered = filterReasonableModes(allRoutes, crowKm);
  const filteredRoutes = isWheelchair
    ? distanceFiltered.filter((r) => !WHEELCHAIR_BLOCKED.has(r.mode))
    : distanceFiltered;

  const baseWeights = resolveWeights(userWeights);
  const weights: Record<Dimension, number> = isWheelchair
    ? { ...baseWeights, accessibility: Math.max(baseWeights.accessibility, 8) }
    : baseWeights;

  const time = buildTimeContext();
  const scored = scoreRoutes(filteredRoutes, weather, weights, {
    accessibilityMode,
    time,
  });

  const response: PlanResponse = {
    options: scored,
    meta: {
      requestedAt: time.at,
      ...(weather ? { weather } : {}),
      time,
      providers,
    },
  };

  return res.json(response);
});
