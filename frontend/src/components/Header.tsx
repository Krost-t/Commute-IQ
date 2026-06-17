import { Globe2 } from 'lucide-react';
import { WeatherBadge } from './WeatherBadge';
import type { WeatherContext } from '../types';

type Props = {
  weather: WeatherContext | undefined;
  coverageVisible: boolean;
  onToggleCoverage: () => void;
};

export function Header({ weather, coverageVisible, onToggleCoverage }: Props) {
  return (
    <header className="relative flex h-16 shrink-0 items-center justify-between border-b border-line bg-paper-elevated/80 px-6 backdrop-blur-md">
      {/* Faint contour filigree behind the title */}
      <div
        className="pointer-events-none absolute inset-0 topo-fade opacity-50"
        aria-hidden
      />

      <div className="relative flex items-baseline gap-4">
        <div className="flex items-center gap-2.5">
          <CompassMark />
          <span className="font-display text-[24px] font-light italic leading-none text-ink">
            Trace
          </span>
        </div>
        <span className="hidden text-2xs uppercase tracking-widest text-ink-muted md:inline">
          Multimodal routing — across Europe
        </span>
      </div>

      <div className="relative flex items-center gap-3">
        <CoverageToggle active={coverageVisible} onClick={onToggleCoverage} />
        <WeatherBadge weather={weather} />
      </div>
    </header>
  );
}

function CompassMark() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      className="text-accent compass-drift"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" strokeOpacity="0.4" />
      <circle cx="12" cy="12" r="5" strokeOpacity="0.25" />
      <path d="M12 2 L13.4 12 L12 22 L10.6 12 Z" fill="currentColor" opacity="0.85" />
      <path d="M2 12 L12 10.6 L22 12 L12 13.4 Z" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

function CoverageToggle({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title="Highlight cities and regions where Trace has live mobility data (public transit, shared bikes, …)"
      className={`group flex items-center gap-2 border px-3 py-1.5 transition-all ${
        active
          ? 'border-accent/60 bg-accent/[0.08] text-accent shadow-brass-glow'
          : 'border-line bg-paper-raised/40 text-ink-soft hover:border-accent/40 hover:text-accent'
      }`}
    >
      <Globe2 size={13} strokeWidth={1.75} />
      <span className="text-2xs uppercase tracking-widest">
        {active ? 'Data zones · on' : 'Data zones'}
      </span>
    </button>
  );
}
