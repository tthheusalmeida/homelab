import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProTag } from './ProTag';

describe('ProTag', () => {
  it('when rendered, should write "Plano Pro" in a hexagon-shaped tag', () => {
    render(<ProTag />);

    const tag = screen.getByText('Plano Pro');

    expect(tag).toHaveAttribute('data-slot', 'pro-tag');
    expect(tag.className).toContain('clip-path:polygon');
  });

  it('when a class is given, should merge it with the tag style', () => {
    render(<ProTag className="ml-2" />);

    expect(screen.getByText('Plano Pro')).toHaveClass('ml-2', 'bg-primary');
  });
});
