import { DIMENSIONS, type ScoredRoute } from '../types';
import { DIMENSION_LABEL, MODE_ICON, MODE_LABEL } from '../lib/modes';

type Props = {
  route: ScoredRoute;
  rank: number;
  isBest: boolean;
  isSelected: boolean;
  onSelect: () => void;
};

export function RouteCard({ route, rank, isBest, isSelected, onSelect }: Props) {
  const Icon = MODE_ICON[route.mode];
  const pct = Math.round(route.finalScore * 100);

  return (
    <article
      onClick={onSelect}
      className={`animate-fade-up group relative cursor-pointer border-b border-line px-5 py-5 transition-colors ${
        isSelected ? 'bg-paper-raised/70' : 'hover:bg-paper-raised/40'
      }`}
      style={{ animationDelay: `${rank * 60}ms` }}
    >
      {(isBest || isSelected) && (
        <span
          className={`absolute left-0 top-0 h-full w-[3px] ${
            isSelected ? 'bg-accent shadow-brass-glow' : 'bg-ink/40'
          }`}
          aria-hidden
        />
      )}

      <header className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center border border-line bg-paper-deep/60">
            <Icon size={18} strokeWidth={1.5} className={isSelected ? 'text-accent' : 'text-ink'} />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h3 className="font-display text-[18px] font-medium leading-tight text-ink">
                {MODE_LABEL[route.mode]}
              </h3>
              {isBest && (
                <span className="text-2xs uppercase tracking-widest text-accent">
                  Best match
                </span>
              )}
            </div>
            <p className="mt-0.5 text-2xs uppercase tracking-widest text-ink-muted">
              via {route.provider}
            </p>
          </div>
        </div>

        <ScoreDial pct={pct} isSelected={isSelected} />
      </header>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
        <Meta label="Duration" value={formatDuration(route.durationMin)} />
        <Meta label="Distance" value={`${route.distanceKm.toFixed(1)} km`} />
        <Meta {...thirdMetaCell(route)} />
      </dl>

      <ul className="mt-4 space-y-1.5">
        {DIMENSIONS.map((dim) => {
          const value = route.scores[dim];
          return (
            <li key={dim} className="flex items-center gap-3">
              <span className="w-[88px] shrink-0 text-2xs uppercase tracking-widest text-ink-muted">
                {DIMENSION_LABEL[dim]}
              </span>
              <span className="relative h-[3px] flex-1 bg-line-soft">
                <span
                  className={`bar-fill absolute inset-y-0 left-0 ${
                    isSelected ? 'bg-accent' : 'bg-ink-soft'
                  }`}
                  style={
                    {
                      width: '100%',
                      ['--scale' as string]: String(value),
                    } as React.CSSProperties
                  }
                />
              </span>
              <span className="num w-9 text-right font-mono text-2xs text-ink-soft">
                {value.toFixed(2)}
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function ScoreDial({ pct, isSelected }: { pct: number; isSelected: boolean }) {
  const radius = 22;
  const stroke = 2.5;
  const size = (radius + stroke) * 2;
  const circumference = 2 * Math.PI * radius;
  const dialEnd = circumference - (pct / 100) * circumference;

  return (
    <div className="relative flex flex-col items-end">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={stroke}
            fill="none"
            className="text-line-strong"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={dialEnd}
            strokeLinecap="round"
            className={`dial-sweep ${isSelected ? 'text-accent' : 'text-ink-soft'}`}
            style={
              {
                ['--circumference' as string]: String(circumference),
                ['--dial-end' as string]: String(dialEnd),
              } as React.CSSProperties
            }
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`num font-mono text-[15px] font-semibold leading-none ${
              isSelected ? 'text-accent' : 'text-ink'
            }`}
          >
            {pct}
          </span>
          <span className="mt-0.5 font-mono text-[8px] uppercase tracking-widest text-ink-muted">
            %
          </span>
        </div>
      </div>
      <div className="mt-1.5 text-2xs uppercase tracking-widest text-ink-muted">
        {isSelected ? 'Selected' : 'Score'}
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-2xs uppercase tracking-widest text-ink-muted">{label}</span>
      <span className="num mt-0.5 font-mono text-sm text-ink">{value}</span>
    </div>
  );
}

function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m.toString().padStart(2, '0')}`;
}

function thirdMetaCell(route: ScoredRoute): { label: string; value: string } {
  if (route.transfers !== undefined) {
    return { label: 'Transfers', value: String(route.transfers) };
  }
  if (route.costEur !== undefined) {
    return { label: 'Cost', value: `${route.costEur.toFixed(2)} €` };
  }
  return { label: 'Mode', value: route.mode };
}
