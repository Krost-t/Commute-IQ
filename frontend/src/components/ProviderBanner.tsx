import { AlertCircle } from 'lucide-react';
import type { ProviderStatus } from '../types';

type Props = {
  statuses: ProviderStatus[];
};

const PROVIDER_NICE_NAME: Record<string, string> = {
  vbb: 'Public transit (VBB)',
  transitous: 'Public transit (Transitous)',
  ors: 'Walking, cycling & driving (OpenRouteService)',
  nextbike: 'Shared bikes (Nextbike)',
  velib: 'Shared bikes (Vélib)',
  'shared-bike': 'Shared bikes',
  'blablacar-mock': 'Carpool',
  flight: 'Flight (estimate)',
};

const NO_COVERAGE_BY_PROVIDER: Record<string, string> = {
  vbb: 'no coverage outside Berlin / Brandenburg',
  nextbike: 'no station within 500 m',
  'shared-bike': 'no shared-bike system covers this city yet',
  'blablacar-mock': 'irrelevant for short trips',
  flight: 'too short for a flight (< 400 km)',
};

const REASON_LABEL: Record<NonNullable<ProviderStatus['reason']>, string> = {
  no_coverage: 'no coverage for this region',
  rate_limited: 'rate limited — try again in a moment',
  unavailable: 'service temporarily unavailable',
  missing_key: 'API key missing on the backend',
  network: 'network error',
  unknown: 'unavailable',
};

function reasonLabel(s: ProviderStatus): string {
  if (s.reason === 'no_coverage') {
    return NO_COVERAGE_BY_PROVIDER[s.provider] ?? REASON_LABEL.no_coverage;
  }
  return s.reason ? REASON_LABEL[s.reason] : 'unavailable';
}

export function ProviderBanner({ statuses }: Props) {
  const issues = statuses.filter((s) => !s.ok || s.reason);
  if (issues.length === 0) return null;

  const hard = issues.filter((s) => !s.ok);
  const soft = issues.filter((s) => s.ok && s.reason);

  return (
    <div className={`border-b border-line px-5 py-3 ${hard.length > 0 ? 'bg-danger/[0.05]' : 'bg-paper-raised/40'}`}>
      <div className="flex items-start gap-2.5">
        <AlertCircle
          size={14}
          strokeWidth={1.75}
          className={`mt-0.5 shrink-0 ${hard.length > 0 ? 'text-danger' : 'text-ink-soft'}`}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-2xs uppercase tracking-widest text-ink-soft">
            {hard.length > 0 ? 'Provider issues' : 'Notes'}
          </p>
          <ul className="space-y-0.5">
            {[...hard, ...soft].map((s) => (
              <li key={s.provider} className="text-xs leading-snug text-ink-soft">
                <span className="font-medium text-ink">
                  {PROVIDER_NICE_NAME[s.provider] ?? s.provider}
                </span>
                <span className="text-ink-muted"> — {reasonLabel(s)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
