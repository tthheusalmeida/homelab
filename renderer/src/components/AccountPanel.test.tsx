import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { IpcEvents } from '#shared/events';
import type { AccountDaily } from '#shared/contracts/account';
import { accountState } from '#test/account-fixtures';
import { emitEvent, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { AccountPanel } from './AccountPanel';

const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>{ui}</SnackbarProvider>
    </QueryClientProvider>,
  );

const NO_USE: AccountDaily['byFeature'] = {
  summary: 0,
  infographic: 0,
  mindmap: 0,
  videoTranscription: 0,
  videoSummary: 0,
};
const DAILY: AccountDaily = {
  limit: 1,
  used: 1,
  byFeature: { ...NO_USE, summary: 1 },
  inProgress: false,
};

const trial = () =>
  accountState({ plan: 'trial', trialEndsAt: Date.UTC(2026, 11, 6, 15), daily: DAILY });
const pro = () =>
  accountState({
    plan: 'pro',
    trialEndsAt: null,
    proValidUntil: Date.UTC(2027, 0, 10, 15),
    daily: { limit: null, used: 3, byFeature: { ...NO_USE, summary: 3 }, inProgress: false },
  });

describe('AccountPanel', () => {
  it('when on the trial, should separate the profile, the plan and the use of each creation today', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText('Perfil')).toBeInTheDocument();
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument();
    expect(screen.getByText('Teste grátis')).toBeInTheDocument();
    expect(screen.getByText('06/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Criações de hoje')).toBeInTheDocument();
  });

  it('when on the trial, should show how many of each creation were made today out of the limit', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);

    const row = async (label: string) => (await screen.findByText(label)).closest('li');

    expect(await row('Resumo de PDF')).toHaveTextContent('1 de 1');
    expect(await row('Infográfico')).toHaveTextContent('0 de 1');
    expect(await row('Mapa mental')).toHaveTextContent('0 de 1');
    expect(await row('Transcrição de vídeo')).toHaveTextContent('0 de 1');
    expect(await row('Resumo de vídeo')).toHaveTextContent('0 de 1');
  });

  it('when a creation is running, should say so below the counts', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState({ daily: { ...DAILY, inProgress: true } })),
    });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText('Há uma criação em andamento.')).toBeInTheDocument();
  });

  it('when the plan expired, should explain it and hide the daily use', async () => {
    mockApi({
      [IpcChannels.account.state]: () =>
        ok(accountState({ access: 'readonly', plan: 'expired', daily: DAILY })),
    });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText(/o seu teste grátis acabou/i)).toBeInTheDocument();
    expect(screen.queryByText('Criações de hoje')).not.toBeInTheDocument();
  });

  it('when on Pro, should show no limit for each creation', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText('3 (sem limite)')).toBeInTheDocument();
    expect(screen.getAllByText('0 (sem limite)')).toHaveLength(4);
  });

  it('when the Pro was canceled, should show until when it still works', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok({ ...pro(), cancelsAtPeriodEnd: true }) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText(/cancelada: vale até 10\/01\/2027/i)).toBeInTheDocument();
  });

  it('when the purchase can still be withdrawn, should show the deadline', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok({ ...pro(), withdrawalUntil: Date.UTC(2026, 11, 8, 15) }),
    });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText(/até 08\/12\/2026/)).toBeInTheDocument();
  });

  it('when offline, should explain it and offer a labeled button to reconnect', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState({ offline: true })) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByText(/tente reconectar/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar reconectar' })).toBeInTheDocument();
  });

  it('when the connection comes back, should remove the offline box', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState({ offline: true })) });

    renderWithProviders(<AccountPanel />);
    await screen.findByRole('button', { name: 'Tentar reconectar' });

    act(() => emitEvent(IpcEvents.accountChanged, accountState({ offline: false })));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Tentar reconectar' })).not.toBeInTheDocument(),
    );
  });

  it('when online, should not show the offline hint', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderWithProviders(<AccountPanel />);
    await screen.findByText('Perfil');

    expect(screen.queryByText(/tente reconectar/i)).not.toBeInTheDocument();
  });

  it('when there is no name, should show the email as the title and no second line', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState({ name: null })) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findAllByText('ana@exemplo.com')).toHaveLength(1);
  });
});
