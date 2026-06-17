import { describe, expect, it } from 'vitest';
import { fetchBlaBlaCarRoutes } from './blablacar.js';

describe('fetchBlaBlaCarRoutes', () => {
  it('returns no_coverage for trips under 20 km', () => {
    const result = fetchBlaBlaCarRoutes(
      { lat: 52.5219, lon: 13.4132 },
      { lat: 52.5163, lon: 13.3777 },
    );
    expect(result.routes).toHaveLength(0);
    expect(result.status.ok).toBe(true);
    expect(result.status.reason).toBe('no_coverage');
  });

  it('generates a carpool option for Berlin → Hamburg (~290 km)', () => {
    const result = fetchBlaBlaCarRoutes(
      { lat: 52.52, lon: 13.405 },
      { lat: 53.5511, lon: 9.9937 },
    );
    expect(result.routes).toHaveLength(1);
    const r = result.routes[0]!;
    expect(r.mode).toBe('carpool');
    expect(r.provider).toBe('blablacar-mock');
    expect(r.distanceKm).toBeGreaterThan(280);
    expect(r.distanceKm).toBeLessThan(400);
    expect(r.durationMin).toBeGreaterThan(180);
    expect(r.costEur).toBeGreaterThan(10);
    expect(r.geometry).toEqual([
      { lat: 52.52, lon: 13.405 },
      { lat: 53.5511, lon: 9.9937 },
    ]);
  });

  it('cost scales with distance', () => {
    const short = fetchBlaBlaCarRoutes(
      { lat: 52.52, lon: 13.405 },
      { lat: 52.7, lon: 13.7 },
    );
    const long = fetchBlaBlaCarRoutes(
      { lat: 52.52, lon: 13.405 },
      { lat: 53.5511, lon: 9.9937 },
    );
    expect(short.routes[0]!.costEur).toBeLessThan(long.routes[0]!.costEur!);
  });
});
