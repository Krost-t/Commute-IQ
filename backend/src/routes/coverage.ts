import { Router, type Request, type Response } from 'express';
import { GBFS_CATALOG } from '../providers/gbfsCatalog.js';
import { VBB_BBOX } from '../providers/vbb.js';
import { bboxToBounds, type BBox } from '../utils/geo.js';

const TRANSITOUS_BBOX: BBox = {
  minLat: 35,
  maxLat: 72,
  minLon: -12,
  maxLon: 35,
};

export const coverageRouter = Router();

export type CoverageResponse = {
  sharedBike: Array<{
    id: string;
    name: string;
    country: string;
    lat: number;
    lon: number;
    radiusKm: number;
    provider: string;
  }>;
  transit: Array<{
    id: string;
    name: string;
    type: 'regional' | 'continental';
    bbox?: [[number, number], [number, number]];
  }>;
};

coverageRouter.get('/coverage', (_req: Request, res: Response<CoverageResponse>) => {
  const sharedBike = GBFS_CATALOG.map((s) => ({
    id: s.id,
    name: s.name,
    country: s.country,
    lat: s.center.lat,
    lon: s.center.lon,
    radiusKm: s.serviceAreaKm,
    provider: s.providerLabel,
  }));

  const transit: CoverageResponse['transit'] = [
    {
      id: 'vbb',
      name: 'VBB (Berlin / Brandenburg)',
      type: 'regional',
      bbox: bboxToBounds(VBB_BBOX),
    },
    {
      id: 'transitous',
      name: 'Transitous (Europe)',
      type: 'continental',
      bbox: bboxToBounds(TRANSITOUS_BBOX),
    },
  ];

  return res.json({ sharedBike, transit });
});
