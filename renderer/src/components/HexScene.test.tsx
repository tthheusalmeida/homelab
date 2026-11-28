import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HexScene } from './HexScene';

describe('HexScene', () => {
  it('when used as a backdrop, should draw a decorative canvas that fills its container and ignores clicks', () => {
    render(<HexScene backdrop className="opacity-50" />);

    const canvas = screen.getByTestId('hex-scene');

    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas).toHaveClass('absolute', 'inset-0', 'pointer-events-none', 'opacity-50');
    expect(canvas).toHaveAttribute('data-cell-scale', '1');
  });

  it('when a cell scale is given, should pass it on so the hexagons get smaller', () => {
    render(<HexScene backdrop cellScale={0.7} />);

    expect(screen.getByTestId('hex-scene')).toHaveAttribute('data-cell-scale', '0.7');
  });
});
