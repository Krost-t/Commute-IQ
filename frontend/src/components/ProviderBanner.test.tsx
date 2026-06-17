import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProviderBanner } from './ProviderBanner';

describe('ProviderBanner', () => {
  it('renders nothing when all providers ok with no reason', () => {
    const { container } = render(
      <ProviderBanner
        statuses={[
          { provider: 'vbb', ok: true },
          { provider: 'ors', ok: true },
        ]}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('labels VBB no_coverage outside Berlin / Brandenburg', () => {
    render(
      <ProviderBanner
        statuses={[{ provider: 'vbb', ok: false, reason: 'no_coverage' }]}
      />,
    );
    expect(screen.getByText('Public transit (VBB)')).toBeInTheDocument();
    expect(screen.getByText(/no coverage outside Berlin/i)).toBeInTheDocument();
  });

  it('labels Nextbike no_coverage with station-distance hint', () => {
    render(
      <ProviderBanner
        statuses={[{ provider: 'nextbike', ok: true, reason: 'no_coverage' }]}
      />,
    );
    expect(screen.getByText(/no station within 500 m/i)).toBeInTheDocument();
  });

  it('shows "Provider issues" when at least one is hard-failing', () => {
    render(
      <ProviderBanner
        statuses={[
          { provider: 'vbb', ok: false, reason: 'unavailable' },
          { provider: 'ors', ok: true },
        ]}
      />,
    );
    expect(screen.getByText(/Provider issues/i)).toBeInTheDocument();
  });

  it('shows "Notes" when only soft reasons present', () => {
    render(
      <ProviderBanner
        statuses={[{ provider: 'blablacar-mock', ok: true, reason: 'no_coverage' }]}
      />,
    );
    expect(screen.getByText(/Notes/i)).toBeInTheDocument();
  });
});
