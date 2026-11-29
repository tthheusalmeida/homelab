import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HexVignette } from './HexVignette';

describe('HexVignette', () => {
  it('when rendered, should be a decorative dark layer only in the dark theme, behind the content', () => {
    render(<HexVignette />);

    const layer = screen.getByTestId('hex-vignette');

    expect(layer).toHaveAttribute('aria-hidden', 'true');
    expect(layer).toHaveClass('pointer-events-none', '-z-10', 'hidden', 'dark:block');
    expect(layer).toHaveAttribute('data-strength', 'normal');
  });

  it('when the strong level is asked, should darken more than the normal one', () => {
    const { rerender } = render(<HexVignette strength="normal" />);
    const normal = screen.getByTestId('hex-vignette').className;

    rerender(<HexVignette strength="strong" />);
    const strong = screen.getByTestId('hex-vignette').className;

    expect(strong).not.toBe(normal);
    expect(strong).toContain('rgb(0_0_0/0.9)');
    expect(normal).toContain('rgb(0_0_0/0.7)');
  });
});
