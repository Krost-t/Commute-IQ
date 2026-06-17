import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouteCard } from './RouteCard';
import type { ScoredRoute } from '../types';

const baseRoute: ScoredRoute = {
  mode: 'transit',
  durationMin: 12,
  distanceKm: 2.6,
  transfers: 0,
  provider: 'vbb',
  scores: {
    crowdedness: 0.5,
    weather: 0.95,
    accessibility: 0.7,
    safety: 0.8,
    reliability: 0.9,
    cost: 0.825,
    eco: 0.95,
    comfort: 0.7,
  },
  finalScore: 0.79,
};

describe('RouteCard', () => {
  it('renders mode label, score as percentage, and meta row', () => {
    render(<RouteCard route={baseRoute} rank={0} isBest isSelected={false} onSelect={() => {}} />);
    expect(screen.getByText('Public transit')).toBeInTheDocument();
    expect(screen.getByText('via vbb')).toBeInTheDocument();
    expect(screen.getByText('79')).toBeInTheDocument();
    expect(screen.getByText('12 min')).toBeInTheDocument();
    expect(screen.getByText('2.6 km')).toBeInTheDocument();
  });

  it('shows "Best match" label when isBest is true', () => {
    render(<RouteCard route={baseRoute} rank={0} isBest isSelected={false} onSelect={() => {}} />);
    expect(screen.getByText(/Best match/i)).toBeInTheDocument();
  });

  it('shows "Selected" when isSelected is true', () => {
    render(<RouteCard route={baseRoute} rank={0} isBest={false} isSelected onSelect={() => {}} />);
    expect(screen.getByText(/Selected/i)).toBeInTheDocument();
  });

  it('calls onSelect when clicked', async () => {
    const onSelect = vi.fn();
    render(<RouteCard route={baseRoute} rank={1} isBest={false} isSelected={false} onSelect={onSelect} />);
    await userEvent.click(screen.getByText('Public transit'));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('formats duration above one hour as "h mm"', () => {
    const long = { ...baseRoute, durationMin: 95 };
    render(<RouteCard route={long} rank={0} isBest isSelected={false} onSelect={() => {}} />);
    expect(screen.getByText('1 h 35')).toBeInTheDocument();
  });

  it('shows cost when transfers undefined but costEur present', () => {
    const carpool: ScoredRoute = {
      ...baseRoute,
      mode: 'carpool',
      transfers: undefined,
      costEur: 15.5,
      provider: 'blablacar-mock',
    };
    render(<RouteCard route={carpool} rank={0} isBest isSelected={false} onSelect={() => {}} />);
    expect(screen.getByText(/15\.50/)).toBeInTheDocument();
  });
});
