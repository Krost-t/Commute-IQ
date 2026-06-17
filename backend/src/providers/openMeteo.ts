import axios from 'axios';
import { config } from '../config.js';
import type { Coords, WeatherContext } from '../types.js';
import { TtlCache, geoCacheKey } from '../utils/cache.js';

const WEATHER_TTL_MS = 10 * 60 * 1000;
const weatherCache = new TtlCache<WeatherContext>(WEATHER_TTL_MS);

export function getWeatherCacheStats() {
  return weatherCache.stats();
}

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
};

const WMO_SUMMARY: Record<number, string> = {
  0: 'clear sky',
  1: 'mainly clear',
  2: 'partly cloudy',
  3: 'overcast',
  45: 'fog',
  48: 'depositing rime fog',
  51: 'light drizzle',
  53: 'moderate drizzle',
  55: 'dense drizzle',
  61: 'light rain',
  63: 'moderate rain',
  65: 'heavy rain',
  71: 'light snow',
  73: 'moderate snow',
  75: 'heavy snow',
  80: 'light rain showers',
  81: 'moderate rain showers',
  82: 'violent rain showers',
  95: 'thunderstorm',
  96: 'thunderstorm with light hail',
  99: 'thunderstorm with heavy hail',
};

function describeWeatherCode(code: number): string {
  return WMO_SUMMARY[code] ?? `unknown (code ${code})`;
}

export async function fetchWeather(at: Coords): Promise<WeatherContext | null> {
  const cacheKey = geoCacheKey(at.lat, at.lon, 2);
  const cached = weatherCache.get(cacheKey);
  if (cached) return cached;

  try {
    const { data } = await axios.get<OpenMeteoResponse>(`${config.openMeteo.baseUrl}/forecast`, {
      params: {
        latitude: at.lat,
        longitude: at.lon,
        current: 'temperature_2m,precipitation,weather_code,wind_speed_10m',
        wind_speed_unit: 'kmh',
      },
      timeout: 5000,
    });
    const current = data.current;
    if (!current) return null;

    const weatherCode = current.weather_code ?? 0;
    const ctx: WeatherContext = {
      temperatureC: current.temperature_2m ?? 0,
      precipitationMm: current.precipitation ?? 0,
      windKmh: current.wind_speed_10m ?? 0,
      weatherCode,
      summary: describeWeatherCode(weatherCode),
    };
    weatherCache.set(cacheKey, ctx);
    return ctx;
  } catch (err) {
    const message = axios.isAxiosError(err)
      ? `${err.response?.status ?? 'network'} ${err.message}`
      : String(err);
    console.warn(`[openMeteo] fetch failed: ${message}`);
    return null;
  }
}
