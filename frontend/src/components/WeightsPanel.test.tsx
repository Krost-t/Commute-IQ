import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeightsPanel } from './WeightsPanel';
import { DIMENSIONS, type Dimension } from '../types';

const DEFAULTS: Record<Dimension, number> = DIMENSIONS.reduce(
  (acc, d) => ({ ...acc, [d]: 1 }),
  {} as Record<Dimension, number>,
);

describe('WeightsPanel', () => {
  it('is collapsed by default and shows the toggle label', () => {
    render(<WeightsPanel weights={DEFAULTS} defaultWeights={DEFAULTS} onChange={() => {}} />);
    expect(screen.getByText(/Adjust priorities/i)).toBeInTheDocument();
    expect(screen.queryByText(/Crowdedness/i)).not.toBeInTheDocument();
  });

  it('reveals 8 sliders when expanded', async () => {
    render(<WeightsPanel weights={DEFAULTS} defaultWeights={DEFAULTS} onChange={() => {}} />);
    await userEvent.click(screen.getByText(/Adjust priorities/i));
    const sliders = screen.getAllByRole('slider');
    expect(sliders).toHaveLength(DIMENSIONS.length);
  });

  it('shows the "modified" indicator when weights differ from defaults', () => {
    const modified = { ...DEFAULTS, cost: 5 };
    render(<WeightsPanel weights={modified} defaultWeights={DEFAULTS} onChange={() => {}} />);
    expect(screen.getByText(/modified/i)).toBeInTheDocument();
  });

  it('calls onChange when a slider is moved', async () => {
    const onChange = vi.fn();
    render(<WeightsPanel weights={DEFAULTS} defaultWeights={DEFAULTS} onChange={onChange} />);
    await userEvent.click(screen.getByText(/Adjust priorities/i));

    const sliders = screen.getAllByRole('slider');
    const costSlider = sliders[5]!;
    fireEvent.change(costSlider, { target: { value: '2.5' } });

    expect(onChange).toHaveBeenCalled();
    const next = onChange.mock.calls[0]![0] as Record<Dimension, number>;
    expect(next.cost).toBe(2.5);
  });

  it('reset calls onChange with default weights', async () => {
    const onChange = vi.fn();
    const modified = { ...DEFAULTS, cost: 5 };
    render(<WeightsPanel weights={modified} defaultWeights={DEFAULTS} onChange={onChange} />);
    await userEvent.click(screen.getByText(/Adjust priorities/i));
    await userEvent.click(screen.getByText(/Reset/i));
    expect(onChange).toHaveBeenCalledWith(DEFAULTS);
  });
});
