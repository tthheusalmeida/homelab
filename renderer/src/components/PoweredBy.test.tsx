import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FALGRIN_URL, PoweredBy } from './PoweredBy';

describe('components/PoweredBy', () => {
  it('when rendered, should link to the Falgrin site with the text "powered by Falgrin"', () => {
    render(<PoweredBy />);

    const link = screen.getByRole('link', { name: /powered by\s+Falgrin/i });

    expect(link).toHaveAttribute('href', FALGRIN_URL);
    expect(FALGRIN_URL).toBe('https://falgrin.com.br/');
  });

  it('when rendered, should open outside the app without leaking the opener', () => {
    render(<PoweredBy />);

    const link = screen.getByRole('link');

    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('when rendered, should hide the decorative mark from screen readers', () => {
    const { container } = render(<PoweredBy />);

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
