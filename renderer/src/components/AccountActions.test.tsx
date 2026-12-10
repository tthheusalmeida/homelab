import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { accountState } from '#test/account-fixtures';
import { failure, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { AccountActions } from './AccountActions';

const renderActions = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <AccountActions />
      </SnackbarProvider>
    </QueryClientProvider>,
  );

const pro = () => accountState({ plan: 'pro', trialEndsAt: null, proValidUntil: 2_000_000_000_000 });

describe('AccountActions', () => {
  it('when on the trial, should offer to subscribe with a label and no manage button', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(accountState()),
      [IpcChannels.account.checkout]: () => ok(undefined),
    });

    renderActions();
    await userEvent.click(await screen.findByRole('button', { name: 'Assinar o Pro' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.checkout));
    expect(screen.queryByRole('button', { name: /gerenciar assinatura/i })).not.toBeInTheDocument();
  });

  it('when on Pro, should offer to manage the subscription instead of subscribing', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(pro()),
      [IpcChannels.account.portal]: () => ok(undefined),
    });

    renderActions();
    await userEvent.click(await screen.findByRole('button', { name: 'Gerenciar assinatura' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.portal));
    expect(screen.queryByRole('button', { name: 'Assinar o Pro' })).not.toBeInTheDocument();
  });

  it('when the actions are icons, should name each one with an accessible label', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderActions();

    const refresh = await screen.findByRole('button', { name: 'Atualizar plano' });
    const signOut = screen.getByRole('button', { name: 'Sair da conta' });

    expect(refresh).toHaveTextContent('');
    expect(signOut).toHaveTextContent('');
  });

  it('when the purchase can still be withdrawn, should offer to withdraw and open the site', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok({ ...pro(), withdrawalUntil: 2_000_000_000_000 }),
      [IpcChannels.account.subscriptions]: () => ok(undefined),
    });

    renderActions();
    await userEvent.click(await screen.findByRole('button', { name: 'Desistir da compra' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.subscriptions));
  });

  it('when there is no withdrawal period, should not offer to withdraw', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderActions();
    await screen.findByRole('button', { name: 'Gerenciar assinatura' });

    expect(screen.queryByRole('button', { name: 'Desistir da compra' })).not.toBeInTheDocument();
  });

  it('when the server refuses the checkout, should show its message in the alert', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState()),
      [IpcChannels.account.checkout]: () => failure('PLAN_REQUIRED', 'Você já é Pro.'),
    });

    renderActions();
    await userEvent.click(await screen.findByRole('button', { name: 'Assinar o Pro' }));

    expect(await screen.findByText('Você já é Pro.')).toBeInTheDocument();
  });

  it('when the plan is being refreshed, should show only the loader in the button, not the icon too', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState()),
      [IpcChannels.account.refresh]: () => new Promise(() => undefined),
    });

    renderActions();

    const button = await screen.findByRole('button', { name: 'Atualizar plano' });

    expect(button.querySelectorAll('svg')).toHaveLength(1);

    await userEvent.click(button);

    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    expect(button.querySelectorAll('svg')).toHaveLength(1);
    expect(button.querySelector('[data-slot=button] svg, svg')).not.toHaveClass('lucide-refresh-cw');
  });

  it('when the user refreshes and signs out, should call the account channels', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(accountState()),
      [IpcChannels.account.refresh]: () => ok(accountState()),
      [IpcChannels.account.signOut]: () => ok(accountState({ access: 'locked' })),
    });

    renderActions();
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar plano' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.refresh));

    await userEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.signOut));
  });
});
