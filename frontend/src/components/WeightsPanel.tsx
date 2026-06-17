import { useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { DIMENSION_LABEL } from '../lib/modes';
import { DIMENSIONS, type Dimension } from '../types';

type Props = {
  weights: Record<Dimension, number>;
  defaultWeights: Record<Dimension, number>;
  onChange: (next: Record<Dimension, number>) => void;
};

export function WeightsPanel({ weights, defaultWeights, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const modified = DIMENSIONS.some((d) => weights[d] !== defaultWeights[d]);

  return (
    <div className="shrink-0 border-t border-line bg-paper-elevated/70 backdrop-blur-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-3.5 transition-colors hover:bg-paper-raised/40"
      >
        <span className="flex items-center gap-2.5">
          <SlidersHorizontal size={14} strokeWidth={1.75} className={modified ? 'text-accent' : 'text-ink-soft'} />
          <span className="text-2xs uppercase tracking-widest text-ink">
            Adjust priorities
          </span>
          {modified && (
            <span className="text-2xs uppercase tracking-widest text-accent">— modified</span>
          )}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-line px-5 py-5">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {DIMENSIONS.map((dim) => (
              <Slider
                key={dim}
                label={DIMENSION_LABEL[dim]}
                value={weights[dim]}
                onChange={(value) => onChange({ ...weights, [dim]: value })}
              />
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
            <p className="text-2xs uppercase tracking-widest text-ink-muted">
              0 = ignore · 5 = critical
            </p>
            <button
              type="button"
              onClick={() => onChange(defaultWeights)}
              disabled={!modified}
              className="flex items-center gap-1.5 text-2xs uppercase tracking-widest text-ink-soft transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw size={11} strokeWidth={2} />
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  const fillPct = (value / 5) * 100;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-2xs uppercase tracking-widest text-ink-soft">{label}</span>
        <span className="num font-mono text-2xs text-ink">{value.toFixed(1)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={5}
        step={0.5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider"
        style={{ ['--fill' as string]: `${fillPct}%` }}
      />
    </div>
  );
}
