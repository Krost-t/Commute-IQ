export type Coords = {
  lat: number;
  lon: number;
};

export type TransportMode =
  | 'transit'
  | 'car'
  | 'ev'
  | 'walking'
  | 'cycling'
  | 'shared_bike'
  | 'shared_scooter'
  | 'carpool'
  | 'flight';

export const DIMENSIONS = [
  'crowdedness',
  'weather',
  'accessibility',
  'safety',
  'reliability',
  'cost',
  'eco',
  'comfort',
] as const;

export type Dimension = (typeof DIMENSIONS)[number];

export type DimensionScores = Record<Dimension, number>;

export type RouteOption = {
  mode: TransportMode;
  durationMin: number;
  distanceKm: number;
  costEur?: number;
  transfers?: number;
  co2Grams?: number;
  accessible?: boolean;
  provider: string;
  geometry?: Coords[];
  raw?: unknown;
};

export type ProviderStatus = {
  provider: string;
  ok: boolean;
  reason?: 'no_coverage' | 'unavailable' | 'rate_limited' | 'missing_key' | 'network' | 'unknown';
  message?: string;
};

export type ProviderResult = {
  status: ProviderStatus;
  routes: RouteOption[];
};

export type ScoredRoute = RouteOption & {
  scores: DimensionScores;
  finalScore: number;
};

export type WeatherContext = {
  temperatureC: number;
  precipitationMm: number;
  windKmh: number;
  weatherCode: number;
  summary: string;
};

export type TimeContext = {
  at: string;
  hour: number;
  dayOfWeek: number;
  isWeekend: boolean;
  isRushHour: boolean;
  isNight: boolean;
};

export type PlanResponse = {
  options: ScoredRoute[];
  meta: {
    requestedAt: string;
    weather?: WeatherContext;
    time?: TimeContext;
    providers: ProviderStatus[];
  };
};
