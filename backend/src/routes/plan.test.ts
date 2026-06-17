import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderResult, RouteOption } from '../types.js';

vi.mock('../providers/vbb.js', () => ({
  fetchVbbRoutes: vi.fn(),
}));
vi.mock('../providers/ors.js', () => ({
  fetchOrsRoutes: vi.fn(),
}));
vi.mock('../providers/sharedBike.js', () => ({
  fetchSharedBikeRoutes: vi.fn(),
}));
vi.mock('../providers/transitous.js', () => ({
  fetchTransitousRoutes: vi.fn(),
}));
vi.mock('../providers/blablacar.js', () => ({
  fetchBlaBlaCarRoutes: vi.fn(),
}));
vi.mock('../providers/flight.js', () => ({
  fetchFlightRoutes: vi.fn(),
}));
vi.mock('../providers/openMeteo.js', () => ({
  fetchWeather: vi.fn(),
}));

const { fetchVbbRoutes } = await import('../providers/vbb.js');
const { fetchOrsRoutes } = await import('../providers/ors.js');
const { fetchSharedBikeRoutes } = await import('../providers/sharedBike.js');
const { fetchTransitousRoutes } = await import('../providers/transitous.js');
const { fetchBlaBlaCarRoutes } = await import('../providers/blablacar.js');
const { fetchFlightRoutes } = await import('../providers/flight.js');
const { fetchWeather } = await import('../providers/openMeteo.js');
const { planRouter } = await import('./plan.js');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', planRouter);
  return app;
}

const BERLIN_FROM = { lat: 52.5219, lon: 13.4132 };
const BERLIN_TO = { lat: 52.5163, lon: 13.3777 };

function emptyResult(provider: string): ProviderResult {
  return { status: { provider, ok: true }, routes: [] };
}

function transitRoute(): RouteOption {
  return {
    mode: 'transit',
    durationMin: 12,
    distanceKm: 2.6,
    transfers: 0,
    provider: 'vbb',
  };
}

function walkingRoute(): RouteOption {
  return {
    mode: 'walking',
    durationMin: 33,
    distanceKm: 2.7,
    provider: 'ors',
  };
}

function cyclingRoute(): RouteOption {
  return {
    mode: 'cycling',
    durationMin: 10,
    distanceKm: 2.8,
    provider: 'ors',
  };
}

describe('POST /api/plan', () => {
  beforeEach(() => {
    vi.mocked(fetchVbbRoutes).mockResolvedValue({
      status: { provider: 'vbb', ok: true },
      routes: [transitRoute()],
    });
    vi.mocked(fetchOrsRoutes).mockResolvedValue({
      status: { provider: 'ors', ok: true },
      routes: [walkingRoute(), cyclingRoute()],
    });
    vi.mocked(fetchSharedBikeRoutes).mockResolvedValue(emptyResult('shared-bike'));
    vi.mocked(fetchTransitousRoutes).mockResolvedValue(emptyResult('transitous'));
    vi.mocked(fetchBlaBlaCarRoutes).mockReturnValue(emptyResult('blablacar-mock'));
    vi.mocked(fetchFlightRoutes).mockReturnValue(emptyResult('flight'));
    vi.mocked(fetchWeather).mockResolvedValue({
      temperatureC: 20,
      precipitationMm: 0,
      windKmh: 5,
      weatherCode: 0,
      summary: 'clear sky',
    });
  });

  it('rejects invalid body with 400', async () => {
    const res = await request(buildApp()).post('/api/plan').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request body');
  });

  it('rejects out-of-range coords with 400', async () => {
    const res = await request(buildApp())
      .post('/api/plan')
      .send({ from: { lat: 999, lon: 0 }, to: BERLIN_TO });
    expect(res.status).toBe(400);
  });

  it('rejects unknown dimension weights with 400', async () => {
    const res = await request(buildApp())
      .post('/api/plan')
      .send({ from: BERLIN_FROM, to: BERLIN_TO, weights: { speed: 5 } });
    expect(res.status).toBe(400);
  });

  it('returns scored sorted routes with provider statuses and weather', async () => {
    const res = await request(buildApp())
      .post('/api/plan')
      .send({ from: BERLIN_FROM, to: BERLIN_TO });

    expect(res.status).toBe(200);
    expect(res.body.options).toHaveLength(3);
    expect(res.body.meta.weather.summary).toBe('clear sky');
    expect(res.body.meta.providers).toHaveLength(6);

    const scores = res.body.options.map((o: { finalScore: number }) => o.finalScore);
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i]);
    }
    expect(res.body.options[0].scores).toBeDefined();
  });

  it('filters cycling and shared_bike when accessibilityMode=wheelchair', async () => {
    const res = await request(buildApp())
      .post('/api/plan')
      .send({ from: BERLIN_FROM, to: BERLIN_TO, accessibilityMode: 'wheelchair' });

    expect(res.status).toBe(200);
    const modes = res.body.options.map((o: { mode: string }) => o.mode);
    expect(modes).not.toContain('cycling');
    expect(modes).not.toContain('shared_bike');
    expect(modes).toContain('transit');
    expect(modes).toContain('walking');
  });

  it('propagates provider failures into meta.providers', async () => {
    vi.mocked(fetchVbbRoutes).mockResolvedValue({
      status: { provider: 'vbb', ok: false, reason: 'no_coverage', message: '404' },
      routes: [],
    });

    const res = await request(buildApp())
      .post('/api/plan')
      .send({ from: BERLIN_FROM, to: BERLIN_TO });

    expect(res.status).toBe(200);
    const vbb = res.body.meta.providers.find((p: { provider: string }) => p.provider === 'vbb');
    expect(vbb.ok).toBe(false);
    expect(vbb.reason).toBe('no_coverage');
  });
});
