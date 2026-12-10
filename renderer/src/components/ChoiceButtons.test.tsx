import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ChoiceButtons } from './ChoiceButtons';

const choices = [
  { id: 'a', label: 'Primeira' },
  { id: 'b', label: 'Segunda' },
] as const;

describe('ChoiceButtons', () => {
  it('when rendered, should mark only the chosen option', () => {
    render(<ChoiceButtons label="Opção" choices={choices} value="b" onChange={() => undefined} />);

    expect(screen.getByRole('radiogroup', { name: 'Opção' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Primeira' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Segunda' })).toBeChecked();
  });

  it('when nothing is chosen, should mark no option', () => {
    render(
      <ChoiceButtons label="Opção" choices={choices} value={null} onChange={() => undefined} />,
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }
  });

  it('when an option is clicked, should report its id', async () => {
    const onChange = vi.fn();

    render(<ChoiceButtons label="Opção" choices={choices} value="a" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Segunda' }));

    expect(onChange).toHaveBeenCalledWith('b');
  });
});
