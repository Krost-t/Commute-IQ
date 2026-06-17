import { describe, expect, it } from 'vitest';
import { haversineKm } from './geo.js';

describe('haversineKm', () => {
  it('returns 0 for identical points', () => {
    const p = { lat: 52.52, lon: 13.405 };
    expect(haversineKm(p, p)).toBe(0);
  });

  it('matches known Berlin distance Alex → Brandenburger Tor (~2.5 km)', () => {
    const alex = { lat: 52.5219, lon: 13.4132 };
    const brand = { lat: 52.5163, lon: 13.3777 };
    const d = haversineKm(alex, brand);
    expect(d).toBeGreaterThan(2.3);
    expect(d).toBeLessThan(2.7);
  });

  it('is symmetric', () => {
    const a = { lat: 52.5, lon: 13.4 };
    const b = { lat: 48.85, lon: 2.35 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 6);
  });

  it('handles antipode-scale distance Berlin → Paris (~880 km)', () => {
    const berlin = { lat: 52.52, lon: 13.405 };
    const paris = { lat: 48.8566, lon: 2.3522 };
    const d = haversineKm(berlin, paris);
    expect(d).toBeGreaterThan(870);
    expect(d).toBeLessThan(890);
  });
});
