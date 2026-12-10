import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PlanTag } from './PlanTag';

describe('PlanTag', () => {
  it.each([
    ['trial', 'Teste grátis', 'bg-muted-foreground/25'],
    ['pro', 'Plano Pro', 'bg-brand'],
    ['expired', 'Teste encerrado', 'bg-muted'],
  ] as const)('when the plan is %s, should write "%s" in the tone %s', (plan, label, tone) => {
    render(<PlanTag plan={plan} />);

    const tag = screen.getByText(label);

    expect(tag).toHaveClass(tone);
    expect(tag).toHaveAttribute('data-plan', plan);
    expect(tag.className).toContain('clip-path:polygon');
  });
});
