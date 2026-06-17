import {
  DIMENSIONS,
  type Dimension,
  type DimensionScores,
  type RouteOption,
  type ScoredRoute,
  type TimeContext,
  type TransportMode,
  type WeatherContext,
} from '../types.js';

export function buildTimeContext(at: Date = new Date()): TimeContext {
  const hour = at.getHours();
  const dayOfWeek = at.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isRushHour = !isWeekend && ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19));
  const isNight = hour >= 21 || hour < 6;
  return {
    at: at.toISOString(),
    hour,
    dayOfWeek,
    isWeekend,
    isRushHour,
    isNight,
  };
}

export const DEFAULT_WEIGHTS: Record<Dimension, number> = Object.fromEntries(
  DIMENSIONS.map((d) => [d, 1]),
) as Record<Dimension, number>;

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

const ACTIVE_MODES = new Set<TransportMode>(['walking', 'cycling', 'shared_bike', 'shared_scooter']);

const CROWD_BASE: Record<TransportMode, number> = {
  walking: 1,
  cycling: 1,
  shared_bike: 0.85,
  shared_scooter: 0.85,
  ev: 0.8,
  car: 0.8,
  carpool: 0.7,
  flight: 0.6,
  transit: 0.55,
};

const CROWD_RUSH_PENALTY: Record<TransportMode, number> = {
  walking: 0.05,
  cycling: 0.05,
  shared_bike: 0.15,
  shared_scooter: 0.15,
  ev: 0.1,
  car: 0.1,
  carpool: 0.1,
  flight: 0.1,
  transit: 0.3,
};

function scoreCrowdedness(option: RouteOption, time: TimeContext): number {
  const base = CROWD_BASE[option.mode];
  if (time.isRushHour) return clamp01(base - CROWD_RUSH_PENALTY[option.mode]);
  const offPeak = time.isNight || time.isWeekend;
  if (offPeak && (option.mode === 'transit' || option.mode === 'flight')) {
    return clamp01(base + 0.1);
  }
  return base;
}

function scoreWeather(option: RouteOption, weather: WeatherContext | null): number {
  if (!weather) return 0.7;
  const exposed = ACTIVE_MODES.has(option.mode);
  if (!exposed) return 0.95;

  let score = 1;
  if (weather.precipitationMm > 0.1) score -= Math.min(0.6, weather.precipitationMm * 0.15);
  if (weather.temperatureC < 5 || weather.temperatureC > 30) score -= 0.2;
  if (weather.temperatureC < -5 || weather.temperatureC > 35) score -= 0.2;
  if (weather.windKmh > 30) score -= 0.15;
  if (weather.weatherCode >= 95) score -= 0.3;
  return clamp01(score);
}

function scoreAccessibility(option: RouteOption, wheelchair: boolean): number {
  if (option.accessible === true) return 1;
  if (option.accessible === false) return 0.2;
  if (wheelchair) {
    switch (option.mode) {
      case 'car':
      case 'ev':
      case 'carpool':
        return 0.9;
      case 'flight':
        return 0.6;
      case 'transit':
        return 0.55;
      case 'walking':
        return 0.3;
      case 'cycling':
      case 'shared_bike':
      case 'shared_scooter':
        return 0;
    }
  }
  switch (option.mode) {
    case 'transit':
      return 0.7;
    case 'car':
    case 'ev':
    case 'carpool':
      return 0.9;
    case 'flight':
      return 0.75;
    case 'walking':
      return 0.6;
    case 'cycling':
    case 'shared_bike':
    case 'shared_scooter':
      return 0.4;
  }
}

function scoreSafety(
  option: RouteOption,
  weather: WeatherContext | null,
  time: TimeContext,
): number {
  let base: number;
  switch (option.mode) {
    case 'flight':
      base = 0.95;
      break;
    case 'car':
    case 'ev':
      base = 0.85;
      break;
    case 'carpool':
    case 'transit':
      base = 0.8;
      break;
    case 'walking':
      base = 0.75;
      break;
    case 'cycling':
    case 'shared_bike':
      base = 0.6;
      break;
    case 'shared_scooter':
      base = 0.5;
      break;
  }
  if (weather && ACTIVE_MODES.has(option.mode)) {
    if (weather.precipitationMm > 0.5) base -= 0.1;
    if (weather.weatherCode >= 95) base -= 0.2;
  }
  if (time.isNight) {
    if (ACTIVE_MODES.has(option.mode)) base -= 0.15;
    if (option.mode === 'transit' && (option.transfers ?? 0) >= 2) base -= 0.1;
    if (option.mode === 'walking') base -= 0.05;
  }
  return clamp01(base);
}

function scoreReliability(option: RouteOption): number {
  if (option.mode === 'transit') {
    const transfers = option.transfers ?? 0;
    return clamp01(0.9 - transfers * 0.15);
  }
  let base: number;
  switch (option.mode) {
    case 'walking':
    case 'cycling':
      base = 0.95;
      break;
    case 'shared_bike':
    case 'shared_scooter':
      base = 0.7;
      break;
    case 'car':
    case 'ev':
      base = 0.75;
      break;
    case 'flight':
      base = 0.6;
      break;
    case 'carpool':
      base = 0.65;
      break;
  }
  if (ACTIVE_MODES.has(option.mode) && option.durationMin > 60) {
    base -= Math.min(0.6, ((option.durationMin - 60) / 60) * 0.1);
  }
  return clamp01(base);
}

const COST_PER_KM_EUR: Record<TransportMode, number> = {
  walking: 0,
  cycling: 0,
  shared_bike: 0.15,
  shared_scooter: 0.25,
  transit: 0,
  car: 0.25,
  ev: 0.1,
  carpool: 0.08,
  flight: 0.12,
};

const COST_FLAT_EUR: Record<TransportMode, number> = {
  walking: 0,
  cycling: 0,
  shared_bike: 1,
  shared_scooter: 1,
  transit: 3.5,
  car: 0,
  ev: 0,
  carpool: 2,
  flight: 40,
};

export function estimateCostEur(option: RouteOption): number {
  if (typeof option.costEur === 'number') return option.costEur;
  return COST_FLAT_EUR[option.mode] + COST_PER_KM_EUR[option.mode] * option.distanceKm;
}

function scoreCost(option: RouteOption): number {
  const cost = estimateCostEur(option);
  if (cost <= 0) return 1;
  if (cost >= 20) return 0;
  return clamp01(1 - cost / 20);
}

const CO2_PER_KM_GRAMS: Record<TransportMode, number> = {
  walking: 0,
  cycling: 0,
  shared_bike: 5,
  shared_scooter: 30,
  transit: 40,
  ev: 60,
  carpool: 70,
  car: 170,
  flight: 250,
};

export function estimateCo2Grams(option: RouteOption): number {
  if (typeof option.co2Grams === 'number') return option.co2Grams;
  return CO2_PER_KM_GRAMS[option.mode] * option.distanceKm;
}

function scoreEco(option: RouteOption): number {
  const grams = estimateCo2Grams(option);
  if (grams <= 0) return 1;
  if (grams >= 2000) return 0;
  return clamp01(1 - grams / 2000);
}

function scoreComfort(option: RouteOption, weather: WeatherContext | null): number {
  let base: number;
  switch (option.mode) {
    case 'car':
    case 'ev':
      base = 0.9;
      break;
    case 'carpool':
      base = 0.75;
      break;
    case 'flight':
      base = 0.55;
      break;
    case 'transit':
      base = 0.7 - (option.transfers ?? 0) * 0.1;
      break;
    case 'walking':
      base = 0.6;
      break;
    case 'cycling':
    case 'shared_bike':
      base = 0.55;
      break;
    case 'shared_scooter':
      base = 0.45;
      break;
  }
  if (option.durationMin > 30) {
    base -= Math.min(0.8, ((option.durationMin - 30) / 60) * 0.2);
  }
  if (weather && ACTIVE_MODES.has(option.mode)) {
    if (weather.precipitationMm > 0.1) base -= 0.2;
    if (weather.temperatureC < 0 || weather.temperatureC > 32) base -= 0.15;
  }
  return clamp01(base);
}

function computeDimensionScores(
  option: RouteOption,
  weather: WeatherContext | null,
  time: TimeContext,
  wheelchair: boolean,
): DimensionScores {
  return {
    crowdedness: scoreCrowdedness(option, time),
    weather: scoreWeather(option, weather),
    accessibility: scoreAccessibility(option, wheelchair),
    safety: scoreSafety(option, weather, time),
    reliability: scoreReliability(option),
    cost: scoreCost(option),
    eco: scoreEco(option),
    comfort: scoreComfort(option, weather),
  };
}

function aggregate(scores: DimensionScores, weights: Record<Dimension, number>): number {
  let totalWeight = 0;
  let weightedSum = 0;
  for (const dim of DIMENSIONS) {
    const w = weights[dim] ?? 0;
    if (w <= 0) continue;
    totalWeight += w;
    weightedSum += w * scores[dim];
  }
  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 1000) / 1000;
}

export function resolveWeights(
  userWeights: Partial<Record<Dimension, number>> | undefined,
): Record<Dimension, number> {
  const resolved = { ...DEFAULT_WEIGHTS };
  if (!userWeights) return resolved;
  for (const dim of DIMENSIONS) {
    const value = userWeights[dim];
    if (typeof value === 'number' && value >= 0) resolved[dim] = value;
  }
  return resolved;
}

export type ScoringOptions = {
  accessibilityMode?: 'standard' | 'wheelchair';
  time?: TimeContext;
};

export function scoreRoutes(
  options: RouteOption[],
  weather: WeatherContext | null,
  weights: Record<Dimension, number>,
  opts: ScoringOptions = {},
): ScoredRoute[] {
  const wheelchair = opts.accessibilityMode === 'wheelchair';
  const time = opts.time ?? buildTimeContext();
  return options
    .map((option) => {
      const scores = computeDimensionScores(option, weather, time, wheelchair);
      return { ...option, scores, finalScore: aggregate(scores, weights) };
    })
    .sort((a, b) => b.finalScore - a.finalScore);
}
