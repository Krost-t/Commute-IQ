import { weatherIcon } from '../lib/weather';
import type { WeatherContext } from '../types';

type Props = {
  weather: WeatherContext | undefined;
};

export function WeatherBadge({ weather }: Props) {
  if (!weather) {
    return (
      <div className="flex items-center gap-2 border border-line bg-paper-raised/40 px-3 py-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" />
        <span className="text-2xs uppercase tracking-widest text-ink-muted">No weather</span>
      </div>
    );
  }

  const Icon = weatherIcon(weather.weatherCode);
  return (
    <div className="flex items-center gap-2.5 border border-line bg-paper-raised/60 px-3 py-1.5 backdrop-blur-sm">
      <Icon size={14} className="text-accent" strokeWidth={1.75} />
      <span className="text-xs text-ink-soft">{weather.summary}</span>
      <span className="text-xs text-ink-muted">·</span>
      <span className="num text-xs font-medium text-ink">
        {weather.temperatureC.toFixed(1)}°C
      </span>
      {weather.precipitationMm > 0 && (
        <>
          <span className="text-xs text-ink-muted">·</span>
          <span className="num text-xs text-accent">
            {weather.precipitationMm.toFixed(1)} mm
          </span>
        </>
      )}
    </div>
  );
}
