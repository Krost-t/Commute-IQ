import { describe, expect, it } from 'vitest';
import type { RouteOption, WeatherContext } from '../types.js';
import { DEFAULT_WEIGHTS, resolveWeights, scoreRoutes } from './index.js';

const clearWeather: WeatherContext = {
  temperatureC: 20,
  precipitationMm: 0,
  windKmh: 5,
  weatherCode: 0,
  summary: 'clear sky',
};

const rainyWeather: WeatherContext = {
  temperatureC: 8,
  precipitationMm: 4,
  windKmh: 25,
  weatherCode: 63,
  summary: 'moderate rain',
};

function transit(durationMin: number, distanceKm: number, transfers = 0): RouteOption {
  return { mode: 'transit', durationMin, distanceKm, transfers, provider: 'vbb' };
}

function walking(durationMin: number, distanceKm: number): RouteOption {
  return { mode: 'walking', durationMin, distanceKm, provider: 'ors' };
}

function cycling(durationMin: number, distanceKm: number): RouteOption {
  return { mode: 'cycling', durationMin, distanceKm, provider: 'ors' };
}

describe('resolveWeights', () => {
  it('returns defaults when no override given', () => {
    expect(resolveWeights(undefined)).toEqual(DEFAULT_WEIGHTS);
  });

  it('merges partial overrides over defaults', () => {
    const merged = resolveWeights({ cost: 5, eco: 3 });
    expect(merged.cost).toBe(5);
    expect(merged.eco).toBe(3);
    expect(merged.comfort).toBe(DEFAULT_WEIGHTS.comfort);
  });

  it('allows zero to disable a dimension', () => {
    const merged = resolveWeights({ crowdedness: 0 });
    expect(merged.crowdedness).toBe(0);
  });

  it('ignores negative weights', () => {
    const merged = resolveWeights({ cost: -1 });
    expect(merged.cost).toBe(DEFAULT_WEIGHTS.cost);
  });
});

describe('scoreRoutes — scores in valid range', () => {
  it('every dimension score is between 0 and 1', () => {
    const options = [
      transit(15, 3),
      walking(20, 1.5),
      cycling(30, 8),
    ];
    const scored = scoreRoutes(options, clearWeather, DEFAULT_WEIGHTS);
    for (const route of scored) {
      for (const value of Object.values(route.scores)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
      expect(route.finalScore).toBeGreaterThanOrEqual(0);
      expect(route.finalScore).toBeLessThanOrEqual(1);
    }
  });
});

describe('scoreRoutes — sorting', () => {
  it('sorts by finalScore descending', () => {
    const options = [transit(20, 5, 2), walking(15, 1), transit(10, 3, 0)];
    const scored = scoreRoutes(options, clearWeather, DEFAULT_WEIGHTS);
    for (let i = 1; i < scored.length; i++) {
      expect(scored[i - 1]!.finalScore).toBeGreaterThanOrEqual(scored[i]!.finalScore);
    }
  });
});

describe('scoreRoutes — dimension behaviours', () => {
  it('reliability drops with transit transfers', () => {
    const direct = scoreRoutes([transit(15, 5, 0)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const oneTransfer = scoreRoutes([transit(15, 5, 1)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const twoTransfers = scoreRoutes([transit(15, 5, 2)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    expect(direct.scores.reliability).toBeGreaterThan(oneTransfer.scores.reliability);
    expect(oneTransfer.scores.reliability).toBeGreaterThan(twoTransfers.scores.reliability);
  });

  it('weather penalises walking under rain but not transit', () => {
    const walkClear = scoreRoutes([walking(20, 1.5)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const walkRain = scoreRoutes([walking(20, 1.5)], rainyWeather, DEFAULT_WEIGHTS)[0]!;
    expect(walkClear.scores.weather).toBeGreaterThan(walkRain.scores.weather);

    const transitClear = scoreRoutes([transit(20, 5)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const transitRain = scoreRoutes([transit(20, 5)], rainyWeather, DEFAULT_WEIGHTS)[0]!;
    expect(transitClear.scores.weather).toBe(transitRain.scores.weather);
  });

  it('eco favours walking over transit over car-like distances', () => {
    const w = scoreRoutes([walking(20, 2)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const t = scoreRoutes([transit(20, 2)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    expect(w.scores.eco).toBeGreaterThan(t.scores.eco);
  });

  it('comfort tanks for very long active-mode trips', () => {
    const shortWalk = scoreRoutes([walking(20, 1.5)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const longWalk = scoreRoutes([walking(300, 25)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    expect(shortWalk.scores.comfort).toBeGreaterThan(longWalk.scores.comfort);
    expect(longWalk.scores.comfort).toBeLessThan(0.2);
  });

  it('reliability drops for active modes beyond 60 min', () => {
    const short = scoreRoutes([cycling(30, 5)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    const long = scoreRoutes([cycling(180, 50)], clearWeather, DEFAULT_WEIGHTS)[0]!;
    expect(short.scores.reliability).toBeGreaterThan(long.scores.reliability);
  });
});

describe('scoreRoutes — wheelchair mode', () => {
  it('accessibility for cycling drops to 0', () => {
    const standard = scoreRoutes([cycling(15, 4)], clearWeather, DEFAULT_WEIGHTS);
    const wheelchair = scoreRoutes([cycling(15, 4)], clearWeather, DEFAULT_WEIGHTS, {
      accessibilityMode: 'wheelchair',
    });
    expect(standard[0]!.scores.accessibility).toBeGreaterThan(0);
    expect(wheelchair[0]!.scores.accessibility).toBe(0);
  });

  it('walking accessibility is penalised but not zeroed', () => {
    const wheelchair = scoreRoutes([walking(20, 1.5)], clearWeather, DEFAULT_WEIGHTS, {
      accessibilityMode: 'wheelchair',
    });
    expect(wheelchair[0]!.scores.accessibility).toBeLessThan(0.6);
    expect(wheelchair[0]!.scores.accessibility).toBeGreaterThan(0);
  });

  it('transit gets lower accessibility than car-like modes', () => {
    const transitResult = scoreRoutes([transit(15, 3)], clearWeather, DEFAULT_WEIGHTS, {
      accessibilityMode: 'wheelchair',
    });
    expect(transitResult[0]!.scores.accessibility).toBeLessThan(0.9);
  });

  it('explicit accessible=true beats wheelchair mode penalty', () => {
    const route = { ...transit(15, 3), accessible: true };
    const wheelchair = scoreRoutes([route], clearWeather, DEFAULT_WEIGHTS, {
      accessibilityMode: 'wheelchair',
    });
    expect(wheelchair[0]!.scores.accessibility).toBe(1);
  });
});

describe('scoreRoutes — user weights shift ranking', () => {
  it('cost-only weights reorder routes by cost', () => {
    const options = [transit(15, 3), walking(40, 2.5)];
    const costOnly = resolveWeights({
      crowdedness: 0,
      weather: 0,
      accessibility: 0,
      safety: 0,
      reliability: 0,
      cost: 1,
      eco: 0,
      comfort: 0,
    });
    const scored = scoreRoutes(options, clearWeather, costOnly);
    expect(scored[0]!.mode).toBe('walking');
  });
});
