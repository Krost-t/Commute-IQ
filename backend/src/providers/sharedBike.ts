import axios from 'axios';
import type { Coords, ProviderResult, RouteOption } from '../types.js';
import { haversineKm } from '../utils/geo.js';
import { describeAxiosError, reasonFromStatus } from '../utils/axiosError.js';
import { TtlCache } from '../utils/cache.js';
import { pickGbfsSystem, type GbfsSystem } from './gbfsCatalog.js';

const DISCOVERY_TTL_MS = 60 * 60 * 1000;
const discoveryCache = new TtlCache<{ info?: string; status?: string }>(DISCOVERY_TTL_MS);

const STATIONS_TTL_MS = 60 * 1000;
const stationsCache = new TtlCache<EnrichedStation[]>(STATIONS_TTL_MS);

const MAX_WALK_KM = 0.5;
const WALK_SPEED_KMH = 4.5;
const BIKE_SPEED_KMH = 14;

type GbfsDiscoveryResponse = {
  data?: Record<string, { feeds?: Array<{ name?: string; url?: string }> }>;
};

type StationInfo = {
  station_id?: string;
  lat?: number;
  lon?: number;
};

type StationInfoResponse = {
  data?: { stations?: StationInfo[] };
};

type StationStatus = {
  station_id?: string;
  num_bikes_available?: number;
  num_docks_available?: number;
  is_renting?: boolean;
  is_returning?: boolean;
};

type StationStatusResponse = {
  data?: { stations?: StationStatus[] };
};

type EnrichedStation = {
  id: string;
  coords: Coords;
  bikes: number;
  docks: number;
  renting: boolean;
  returning: boolean;
};

async function resolveFeedUrls(gbfsUrl: string): Promise<{ info?: string; status?: string }> {
  return discoveryCache.wrap(gbfsUrl, async () => {
    const { data } = await axios.get<GbfsDiscoveryResponse>(gbfsUrl, { timeout: 6000 });
    const feeds = Object.values(data.data ?? {})[0]?.feeds ?? [];
    const map = new Map<string, string>();
    for (const f of feeds) {
      if (f.name && f.url) map.set(f.name, f.url);
    }
    return { info: map.get('station_information'), status: map.get('station_status') };
  });
}

async function loadStations(
  systemId: string,
  infoUrl: string,
  statusUrl: string,
): Promise<EnrichedStation[]> {
  return stationsCache.wrap(systemId, async () => {
    const [infoRes, statusRes] = await Promise.all([
      axios.get<StationInfoResponse>(infoUrl, { timeout: 6000 }),
      axios.get<StationStatusResponse>(statusUrl, { timeout: 6000 }),
    ]);
    return mergeStations(
      infoRes.data.data?.stations ?? [],
      statusRes.data.data?.stations ?? [],
    );
  });
}

export function getSharedBikeCacheStats() {
  return { discovery: discoveryCache.stats(), stations: stationsCache.stats() };
}

function mergeStations(info: StationInfo[], status: StationStatus[]): EnrichedStation[] {
  const statusById = new Map<string, StationStatus>();
  for (const s of status) {
    if (s.station_id) statusById.set(s.station_id, s);
  }
  const enriched: EnrichedStation[] = [];
  for (const i of info) {
    if (!i.station_id || typeof i.lat !== 'number' || typeof i.lon !== 'number') continue;
    const s = statusById.get(i.station_id);
    if (!s) continue;
    enriched.push({
      id: i.station_id,
      coords: { lat: i.lat, lon: i.lon },
      bikes: s.num_bikes_available ?? 0,
      docks: s.num_docks_available ?? 0,
      renting: s.is_renting !== false,
      returning: s.is_returning !== false,
    });
  }
  return enriched;
}

function unavailable(system: GbfsSystem, message: string): ProviderResult {
  return {
    status: { provider: system.providerLabel, ok: false, reason: 'unavailable', message },
    routes: [],
  };
}

function noCoverage(system: GbfsSystem, message: string): ProviderResult {
  return {
    status: { provider: system.providerLabel, ok: true, reason: 'no_coverage', message },
    routes: [],
  };
}

function nearestStation(
  point: Coords,
  stations: EnrichedStation[],
  predicate: (s: EnrichedStation) => boolean,
): { station: EnrichedStation; distanceKm: number } | null {
  let best: { station: EnrichedStation; distanceKm: number } | null = null;
  for (const s of stations) {
    if (!predicate(s)) continue;
    const d = haversineKm(point, s.coords);
    if (d > MAX_WALK_KM) continue;
    if (!best || d < best.distanceKm) best = { station: s, distanceKm: d };
  }
  return best;
}

async function fetchOneSystem(
  system: GbfsSystem,
  from: Coords,
  to: Coords,
): Promise<ProviderResult> {
  try {
    const { info, status: statusUrl } = await resolveFeedUrls(system.gbfsUrl);
    if (!info || !statusUrl) {
      return unavailable(system, `${system.name} GBFS feeds missing`);
    }

    const stations = await loadStations(system.id, info, statusUrl);
    if (stations.length === 0) {
      return { status: { provider: system.providerLabel, ok: true }, routes: [] };
    }

    const pickup = nearestStation(from, stations, (s) => s.renting && s.bikes > 0);
    const dropoff = nearestStation(to, stations, (s) => s.returning && s.docks > 0);
    if (!pickup || !dropoff || pickup.station.id === dropoff.station.id) {
      return noCoverage(system, `No ${system.name} station within 500 m of both endpoints`);
    }

    const rideKm = haversineKm(pickup.station.coords, dropoff.station.coords);
    const totalKm = pickup.distanceKm + rideKm + dropoff.distanceKm;
    const durationMin = Math.round(
      ((pickup.distanceKm + dropoff.distanceKm) / WALK_SPEED_KMH + rideKm / BIKE_SPEED_KMH) * 60,
    );

    const geometry: Coords[] = [from, pickup.station.coords, dropoff.station.coords, to];

    return {
      status: { provider: system.providerLabel, ok: true },
      routes: [
        {
          mode: 'shared_bike',
          durationMin,
          distanceKm: Math.round(totalKm * 10) / 10,
          provider: system.providerLabel,
          geometry,
        },
      ],
    };
  } catch (err) {
    const { status, message } = describeAxiosError(err);
    console.warn(`[${system.providerLabel}] fetch failed: ${message}`);
    return {
      status: {
        provider: system.providerLabel,
        ok: false,
        reason: reasonFromStatus(status),
        message,
      },
      routes: [],
    };
  }
}

export async function fetchSharedBikeRoutes(
  from: Coords,
  to: Coords,
): Promise<ProviderResult> {
  const fromSystem = pickGbfsSystem(from);
  const toSystem = pickGbfsSystem(to);

  if (!fromSystem || !toSystem) {
    return {
      status: {
        provider: 'shared-bike',
        ok: true,
        reason: 'no_coverage',
        message: 'No shared-bike system in this region (catalog: Berlin, Paris)',
      },
      routes: [],
    };
  }

  if (fromSystem.id !== toSystem.id) {
    return {
      status: {
        provider: 'shared-bike',
        ok: true,
        reason: 'no_coverage',
        message: `Origin and destination span different systems (${fromSystem.name} / ${toSystem.name})`,
      },
      routes: [],
    };
  }

  return fetchOneSystem(fromSystem, from, to);
}
