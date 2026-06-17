import type { Coords } from '../types.js';
import { haversineKm } from '../utils/geo.js';

export type GbfsSystem = {
  id: string;
  name: string;
  country: string;
  center: Coords;
  serviceAreaKm: number;
  gbfsUrl: string;
  providerLabel: string;
};

export const GBFS_CATALOG: GbfsSystem[] = [
  {
    id: 'nextbike-berlin',
    name: 'Nextbike Berlin',
    country: 'DE',
    center: { lat: 52.5219, lon: 13.4132 },
    serviceAreaKm: 35,
    gbfsUrl: 'https://api.nextbike.net/maps/gbfs/v2/nextbike_bn/gbfs.json',
    providerLabel: 'nextbike',
  },
  {
    id: 'velib-paris',
    name: "Vélib' Métropole",
    country: 'FR',
    center: { lat: 48.8566, lon: 2.3522 },
    serviceAreaKm: 25,
    gbfsUrl:
      'https://velib-metropole-opendata.smovengo.cloud/opendata/Velib_Metropole/gbfs.json',
    providerLabel: 'velib',
  },
];

export function pickGbfsSystem(point: Coords): GbfsSystem | null {
  let best: { system: GbfsSystem; distanceKm: number } | null = null;
  for (const system of GBFS_CATALOG) {
    const d = haversineKm(point, system.center);
    if (d > system.serviceAreaKm) continue;
    if (!best || d < best.distanceKm) best = { system, distanceKm: d };
  }
  return best?.system ?? null;
}
