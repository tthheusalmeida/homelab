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
    // o nome do plano na linha e a etiqueta amarela
    expect(screen.getAllByText('Teste grátis')).toHaveLength(2);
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

  it('when on Pro, should celebrate with the title and a short thanks, with no crown sticker repeated', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    const celebration = await screen.findByTestId('pro-celebration');

    expect(celebration).toHaveTextContent('Você é Pro!');
    expect(celebration).toHaveTextContent('Obrigado por apoiar o HomeLab.');
    expect(celebration).not.toHaveTextContent(/criações sem limite estão liberados/i);
    expect(celebration.querySelectorAll('img')).toHaveLength(0);
    expect(screen.getByText('Pro', { selector: 'p.text-sm' })).toHaveClass('text-brand-text');
  });

  it('when on Pro, should keep a single crown: the one on the avatar', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);
    await screen.findByTestId('pro-celebration');

    expect(document.querySelectorAll('[data-slot=premium-crown]')).toHaveLength(1);
  });

  it('when on Pro, should draw the 3D honeycomb behind the plan', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    const scene = await screen.findByTestId('hex-scene');

    expect(scene).toBeInTheDocument();
    // 16:9 como o site, para a perspectiva não esticar num painel largo e baixo
    expect(scene).toHaveClass('aspect-video', 'h-auto');
    // na modal os hexágonos têm o tamanho do site (a Início é que usa os 30% menores)
    expect(scene).toHaveAttribute('data-cell-scale', '1');
  });

  it('when on the trial, should show the gray tag in the profile and no 3D honeycomb', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);

    const tag = await screen.findByText('Teste grátis', { selector: '[data-slot=plan-tag]' });

    expect(tag).toHaveClass('bg-muted-foreground/25');
    expect(tag.closest('[data-slot=plan-panel]')).toBeNull();
    expect(screen.queryByTestId('hex-scene')).not.toBeInTheDocument();
  });

  it('when on Pro, should keep the plan in the brand cyan and the rest in the accent color', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    const panel = await screen.findByText('Você é Pro!');

    // o plano: ciano da marca
    expect(panel).toHaveClass('text-brand-text');
    expect(document.querySelector('[data-slot=plan-panel]')).toHaveClass('border-brand/40');
    expect(screen.getByText('Plano Pro', { selector: '[data-slot=plan-tag]' })).toHaveClass('bg-brand');
    // o resto (avatar, criações): cor de destaque
    expect(document.querySelector('[data-slot=plan-panel]')?.querySelectorAll('.bg-primary')).toHaveLength(0);
    expect(screen.getAllByText('0 (sem limite)').length).toBeGreaterThan(0);
  });

  it('when on Pro, should darken the honeycomb background of the plan strongly', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    expect(await screen.findByTestId('hex-vignette')).toHaveAttribute('data-strength', 'strong');
  });

  it('when on Pro, should show the cyan tag', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    const tag = await screen.findByText('Plano Pro', { selector: '[data-slot=plan-tag]' });

    expect(tag).toHaveClass('bg-brand');
    // a etiqueta fica no perfil, junto do nome, e não no painel do plano
    expect(tag.closest('[data-slot=plan-panel]')).toBeNull();
  });

  it('when the plan changes from the trial to Pro, should rebuild the plan panel so it enters with a transition', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);

    const tagBefore = await screen.findByText('Teste grátis', { selector: '[data-slot=plan-tag]' });
    const trialPanel = document.querySelector('[data-slot=plan-panel]');

    expect(trialPanel).toHaveAttribute('data-plan', 'trial');
    expect(trialPanel).toHaveClass('animate-enter-fade');

    act(() => emitEvent(IpcEvents.accountChanged, pro()));

    const tagAfter = await screen.findByText('Plano Pro', { selector: '[data-slot=plan-tag]' });
    const proPanel = document.querySelector('[data-slot=plan-panel]');

    expect(proPanel).toHaveAttribute('data-plan', 'pro');
    expect(proPanel).not.toBe(trialPanel);
    expect(proPanel).toHaveClass('animate-enter-fade');
    // a etiqueta também é refeita (entra com a transição de crescimento)
    expect(tagAfter).not.toBe(tagBefore);
    expect(tagAfter).toHaveClass('animate-enter-scale');
  });

  it('when not on Pro, should show no celebration', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);
    await screen.findByText('Perfil');

    expect(screen.queryByTestId('pro-celebration')).not.toBeInTheDocument();
  });

  it('when on Pro, should keep the hexagons of each creation and make them pulse', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(pro()) });

    renderWithProviders(<AccountPanel />);

    const row = (await screen.findByText('Resumo de PDF')).closest('li');
    const pips = row?.querySelectorAll('[data-pulsing]');

    expect(pips).toHaveLength(3);
    // as criações de hoje usam a cor de destaque do app (só o que é do plano é ciano)
    pips?.forEach((pip) => expect(pip).toHaveClass('animate-pulse', 'bg-primary'));
  });

  it('when on the trial, should keep the hexagons still: filled for what was used', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(trial()) });

    renderWithProviders(<AccountPanel />);

    const row = (await screen.findByText('Resumo de PDF')).closest('li');

    expect(row?.querySelectorAll('[data-pulsing]')).toHaveLength(0);
    expect(row?.querySelectorAll('.bg-primary')).toHaveLength(1);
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
