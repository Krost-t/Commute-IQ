import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPlan, geocode, reverseGeocode } from './api';

describe('fetchPlan', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POSTs JSON body to /api/plan with weights + accessibilityMode', async () => {
    const planResponse = { options: [], meta: { requestedAt: 'now', providers: [] } };
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => planResponse,
    } as Response);

    const result = await fetchPlan(
      { lat: 52.5, lon: 13.4 },
      { lat: 52.51, lon: 13.41 },
      { cost: 5 },
      'wheelchair',
    );

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(url).toBe('/api/plan');
    expect(init?.method).toBe('POST');
    const body = JSON.parse(init?.body as string);
    expect(body.weights).toEqual({ cost: 5 });
    expect(body.accessibilityMode).toBe('wheelchair');
    expect(result).toEqual(planResponse);
  });

  it('throws on non-2xx', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'boom',
    } as Response);

    await expect(
      fetchPlan({ lat: 0, lon: 0 }, { lat: 1, lon: 1 }, {}, 'standard'),
    ).rejects.toThrow(/500.*boom/);
  });
});

describe('geocode', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns empty array for short queries without calling fetch', async () => {
    const result = await geocode('ab');
    expect(result).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('parses Nominatim results into GeocodedPlace shape', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => [
        { place_id: 1, lat: '52.5219', lon: '13.4132', display_name: 'Berlin' },
        { place_id: 2, lat: '48.8566', lon: '2.3522', display_name: 'Paris' },
      ],
    } as Response);

    const places = await geocode('berlin');
    expect(places).toHaveLength(2);
    expect(places[0]).toEqual({
      id: 1,
      label: 'Berlin',
      coords: { lat: 52.5219, lon: 13.4132 },
    });
  });

  it('throws on Nominatim non-2xx', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 503 } as Response);
    await expect(geocode('berlin')).rejects.toThrow(/503/);
  });
});

describe('reverseGeocode', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the display_name from Nominatim', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ display_name: 'Alexanderplatz, Berlin' }),
    } as Response);
    const label = await reverseGeocode({ lat: 52.52, lon: 13.41 });
    expect(label).toBe('Alexanderplatz, Berlin');
  });

  it('returns null on non-2xx', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 500 } as Response);
    const label = await reverseGeocode({ lat: 0, lon: 0 });
    expect(label).toBeNull();
  });
});
