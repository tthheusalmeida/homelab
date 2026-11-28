import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { failure, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { SubscribeButton } from './SubscribeButton';

const renderButton = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <SubscribeButton />
      </SnackbarProvider>
    </QueryClientProvider>,
  );

describe('SubscribeButton', () => {
  it('when idle, should show the crown icon and the text "Assinar o Pro" with a minimum width', () => {
    mockApi({});

    renderButton();

    const button = screen.getByRole('button', { name: 'Assinar o Pro' });

    expect(button.querySelectorAll('svg')).toHaveLength(1);
    expect(button).toHaveClass('min-w-36');
  });

  it('when clicked, should open the checkout and swap all the content for the loader meanwhile', async () => {
    const invoke = mockApi({ [IpcChannels.account.checkout]: () => new Promise(() => undefined) });

    renderButton();

    const button = screen.getByRole('button', { name: 'Assinar o Pro' });

    await userEvent.click(button);

    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    expect(invoke).toHaveBeenCalledWith(IpcChannels.account.checkout);
    expect(button).not.toHaveTextContent('Assinar o Pro');
    expect(button.querySelectorAll('svg')).toHaveLength(1);
    expect(button).toHaveClass('min-w-36');
  });

  it('when the checkout fails, should show the message in the alert and bring the button back', async () => {
    mockApi({ [IpcChannels.account.checkout]: () => ok(undefined) });
    mockApi({
      [IpcChannels.account.checkout]: () =>
        failure('INTERNAL', 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.'),
    });

    renderButton();
    await userEvent.click(screen.getByRole('button', { name: 'Assinar o Pro' }));

    expect(await screen.findByText(/não foi possível abrir o pagamento/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Assinar o Pro' })).not.toHaveAttribute('aria-busy');
  });
});
