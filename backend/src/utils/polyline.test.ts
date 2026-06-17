import { describe, expect, it } from 'vitest';
import { decodePolyline } from './polyline.js';

describe('decodePolyline', () => {
  it('decodes the canonical Google example (precision 5)', () => {
    const points = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5);
    expect(points).toHaveLength(3);
    expect(points[0]!.lat).toBeCloseTo(38.5, 1);
    expect(points[0]!.lon).toBeCloseTo(-120.2, 1);
    expect(points[1]!.lat).toBeCloseTo(40.7, 1);
    expect(points[2]!.lat).toBeCloseTo(43.252, 2);
  });

  it('returns empty array for empty input', () => {
    expect(decodePolyline('', 5)).toEqual([]);
  });

  it('honours custom precision', () => {
    const p5 = decodePolyline('_p~iF~ps|U', 5)[0]!;
    const p7 = decodePolyline('_p~iF~ps|U', 7)[0]!;
    expect(p5.lat).toBeCloseTo(p7.lat * 100, 5);
  });
});
