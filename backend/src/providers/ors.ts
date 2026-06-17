import axios from 'axios';
import { config } from '../config.js';
import type { Coords, ProviderResult, RouteOption, TransportMode } from '../types.js';
import { describeAxiosError, reasonFromStatus } from '../utils/axiosError.js';
import { haversineKm } from '../utils/geo.js';

type OrsProfile = 'foot-walking' | 'cycling-regular' | 'driving-car';

const MAX_PROFILE_DISTANCE_KM: Record<OrsProfile, number> = {
  'foot-walking': 30,
  'cycling-regular': 100,
  'driving-car': 6000,
};

type OrsGeoJsonResponse = {
  features?: Array<{
    geometry?: {
      coordinates?: Array<[number, number]>;
    };
    properties?: {
      summary?: {
        distance?: number;
        duration?: number;
      };
    };
  }>;
};

const PROFILES: Array<{ profile: OrsProfile; mode: TransportMode }> = [
  { profile: 'foot-walking', mode: 'walking' },
  { profile: 'cycling-regular', mode: 'cycling' },
  { profile: 'driving-car', mode: 'car' },
];

async function fetchOneProfile(
  profile: OrsProfile,
  mode: TransportMode,
  from: Coords,
  to: Coords,
): Promise<{ route: RouteOption | null; error?: { status?: number; message: string } }> {
  const url = `${config.openRouteService.baseUrl}/v2/directions/${profile}/geojson`;
  try {
    const { data } = await axios.post<OrsGeoJsonResponse>(
      url,
      {
        coordinates: [
          [from.lon, from.lat],
          [to.lon, to.lat],
        ],
      },
      {
        headers: {
          Authorization: config.openRouteService.apiKey,
          'Content-Type': 'application/json',
        },
        timeout: 8000,
      },
    );

    const feature = data.features?.[0];
    const summary = feature?.properties?.summary;
    const coords = feature?.geometry?.coordinates;
    if (!summary || typeof summary.distance !== 'number' || typeof summary.duration !== 'number') {
      return { route: null };
    }

    const geometry: Coords[] | undefined = coords?.length
      ? coords.map(([lon, lat]) => ({ lat, lon }))
      : undefined;

    return {
      route: {
        mode,
        durationMin: Math.round(summary.duration / 60),
        distanceKm: Math.round((summary.distance / 1000) * 10) / 10,
        provider: 'ors',
        geometry,
      },
    };
  } catch (err) {
    const { status, message } = describeAxiosError(err);
    console.warn(`[ors:${profile}] fetch failed: ${message}`);
    return { route: null, error: { status, message } };
  }
}

export async function fetchOrsRoutes(from: Coords, to: Coords): Promise<ProviderResult> {
  if (!config.openRouteService.apiKey) {
    return {
      status: {
        provider: 'ors',
        ok: false,
        reason: 'missing_key',
        message: 'ORS_API_KEY not set',
      },
      routes: [],
    };
  }

  const crowKm = haversineKm(from, to);
  const eligible = PROFILES.filter(({ profile }) => crowKm <= MAX_PROFILE_DISTANCE_KM[profile]);

  const results = await Promise.all(
    eligible.map(({ profile, mode }) => fetchOneProfile(profile, mode, from, to)),
  );

  const routes = results
    .map((r) => r.route)
    .filter((r): r is RouteOption => r !== null);
  const failures = results.map((r) => r.error).filter((e): e is NonNullable<typeof e> => !!e);

  if (routes.length === 0 && failures.length > 0) {
    const first = failures[0]!;
    const reason = reasonFromStatus(first.status, { 401: 'missing_key', 403: 'missing_key' });
    return {
      status: { provider: 'ors', ok: false, reason, message: first.message },
      routes: [],
    };
  }

  return { status: { provider: 'ors', ok: true }, routes };
}
