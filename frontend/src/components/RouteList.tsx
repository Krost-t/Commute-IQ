import { Loader2, MousePointerClick, RouteOff } from 'lucide-react';
import type { ProviderStatus, ScoredRoute } from '../types';
import { RouteCard } from './RouteCard';
import { ProviderBanner } from './ProviderBanner';

type Props = {
  routes: ScoredRoute[];
  providerStatuses: ProviderStatus[];
  loading: boolean;
  error: string | null;
  hasOrigin: boolean;
  hasDestination: boolean;
  selectedIndex: number;
  onSelect: (i: number) => void;
};

export function RouteList({
  routes,
  providerStatuses,
  loading,
  error,
  hasOrigin,
  hasDestination,
  selectedIndex,
  onSelect,
}: Props) {
  if (!hasOrigin || !hasDestination) {
    return (
      <Hint icon={<MousePointerClick size={18} strokeWidth={1.5} />}>
        <p className="font-display text-base italic text-ink">
          Set <strong className="not-italic font-medium text-ink">A</strong> and{' '}
          <strong className="not-italic font-medium text-accent">B</strong> to score routes.
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
          Click the map or switch to <em className="not-italic text-ink">Address</em> above. Each option is graded across 8 contextual dimensions — speed isn't everything.
        </p>
      </Hint>
    );
  }

  if (loading && routes.length === 0) {
    return (
      <Hint icon={<Loader2 size={18} strokeWidth={1.5} className="animate-spin text-accent" />}>
        <p className="text-2xs uppercase tracking-widest text-ink-muted">Scoring options…</p>
      </Hint>
    );
  }

  if (error) {
    return (
      <Hint icon={<RouteOff size={18} strokeWidth={1.5} className="text-danger" />}>
        <p className="font-display text-base italic text-ink">Something went wrong</p>
        <p className="mt-1 break-words text-xs text-ink-soft">{error}</p>
      </Hint>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <ProviderBanner statuses={providerStatuses} />

      {routes.length === 0 ? (
        <Hint icon={<RouteOff size={18} strokeWidth={1.5} className="text-ink-muted" />}>
          <p className="font-display text-base italic text-ink">No routes found here.</p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            Try two points within the same European city for transit and shared bikes — walking, cycling and car routing work anywhere on the continent.
          </p>
        </Hint>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
            <span className="eyebrow">
              {routes.length} option{routes.length > 1 ? 's' : ''} — ranked
            </span>
            {loading && (
              <Loader2 size={12} strokeWidth={2} className="animate-spin text-accent" />
            )}
          </div>
          {routes.map((route, i) => (
            <RouteCard
              key={`${route.provider}-${route.mode}-${i}`}
              route={route}
              rank={i}
              isBest={i === 0}
              isSelected={i === selectedIndex}
              onSelect={() => onSelect(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Hint({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-start gap-3 px-6 py-10">
      <div className="mt-0.5 text-ink-soft">{icon}</div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
