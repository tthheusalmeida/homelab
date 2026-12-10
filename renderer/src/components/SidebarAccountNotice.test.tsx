import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IpcChannels } from '#shared/channels';
import { accountState, lockedAccount } from '#test/account-fixtures';
import { mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { AccountDialogProvider } from './AccountDialog';
import { SidebarAccountNotice } from './SidebarAccountNotice';

const NOW = Date.UTC(2026, 11, 1, 12);
const DAY = 86_400_000;

const renderNotice = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <AccountDialogProvider>
          <SidebarAccountNotice />
        </AccountDialogProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('SidebarAccountNotice', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => vi.useRealTimers());

  it('when the trial has many days left, should show nothing', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(accountState({ trialEndsAt: NOW + 5 * DAY })),
    });

    renderNotice();
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.state));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('when the trial ends in two days, should warn and open the account dialog', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState({ trialEndsAt: NOW + 2 * DAY - 1000 })),
    });

    renderNotice();

    expect(await screen.findByText('O seu teste grátis acaba em 2 dias.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /ver plano/i }));

    expect(await screen.findByRole('dialog', { name: 'Minha conta' })).toBeInTheDocument();
  });

  it('when the trial ends today, should say so', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState({ trialEndsAt: NOW + 3_600_000 })),
    });

    renderNotice();

    expect(await screen.findByText('O seu teste grátis acaba hoje.')).toBeInTheDocument();
  });

  it('when the plan expired, should say the user only sees what was created', async () => {
    mockApi({
      [IpcChannels.account.state]: () =>
        ok(accountState({ access: 'readonly', plan: 'expired', trialEndsAt: NOW - DAY })),
    });

    renderNotice();

    expect(await screen.findByText(/o seu teste grátis acabou/i)).toBeInTheDocument();
  });

  it('when offline with a valid confirmation, should say until when it works and offer to reconnect', async () => {
    mockApi({
      [IpcChannels.account.state]: () =>
        ok(accountState({ offline: true, trialEndsAt: NOW + 5 * DAY, validUntil: NOW + DAY })),
    });

    renderNotice();

    expect(await screen.findByText('Sem conexão')).toBeInTheDocument();
    expect(screen.getByText(/usando a última confirmação do plano/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ver plano/i })).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Tentar reconectar' })).toBeInTheDocument();
  });

  it('when offline and the user tries to reconnect, should check the plan again right there', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () =>
        ok(accountState({ offline: true, trialEndsAt: NOW + 5 * DAY, validUntil: NOW + DAY })),
      [IpcChannels.account.refresh]: () => ok(accountState({ trialEndsAt: NOW + 5 * DAY })),
    });

    renderNotice();
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar reconectar' }));

    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.refresh));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('when the account is locked, should show nothing', async () => {
    const invoke = mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount()) });

    renderNotice();
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.state));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
