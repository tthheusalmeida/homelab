import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const account = { data: undefined as { plan: string } | undefined };

vi.mock('#hooks/use-account', () => ({ useAccount: () => account }));
vi.mock('./hooks/useSystemHealth', () => ({
  useSystemHealth: () => ({ isLoading: false, allOnline: true, allOffline: false }),
}));
vi.mock('./components/ActivitySection', () => ({ ActivitySection: () => null }));
vi.mock('./components/OverviewSection', () => ({ OverviewSection: () => null }));
vi.mock('./components/QuickActions', () => ({ QuickActions: () => null }));
vi.mock('./components/RecentPagesSection', () => ({ RecentPagesSection: () => null }));
vi.mock('./components/ServicesSection', () => ({ ServicesSection: () => null }));
vi.mock('./components/SystemStatus', () => ({ SystemStatus: () => null }));

import { HomePage } from './HomePage';

describe('HomePage backdrop', () => {
  beforeEach(() => {
    account.data = undefined;
  });

  it('when the account is Pro, should draw the 3D honeycomb and the darkening vignette in the status panel', () => {
    account.data = { plan: 'pro' };

    render(<HomePage />);

    const scene = screen.getByTestId('hex-scene');

    expect(scene).toBeInTheDocument();
    // proporção 16:9 do site, centralizada e cortada pelo painel: sem distorcer o desenho
    expect(scene).toHaveClass('aspect-video', 'h-auto', 'top-1/2', '-translate-y-1/2');
    // só na Início os hexágonos são 30% menores que os do site
    expect(scene).toHaveAttribute('data-cell-scale', '0.7');
    expect(scene.closest('section')).not.toBeNull();
    expect(screen.getByTestId('hex-vignette')).toHaveClass('dark:block', 'pointer-events-none');
  });

  it.each([['trial'], ['expired'], [undefined]])(
    'when the plan is %s, should keep the simple 2D honeycomb and no 3D scene',
    (plan) => {
      account.data = plan ? { plan } : undefined;

      const { container } = render(<HomePage />);

      expect(screen.queryByTestId('hex-scene')).not.toBeInTheDocument();
      expect(screen.queryByTestId('hex-vignette')).not.toBeInTheDocument();
      // o desenho simples (`HoneycombBackdrop`) continua no fundo da página
      expect(container.querySelector('svg.text-brand')).not.toBeNull();
    },
  );
});
