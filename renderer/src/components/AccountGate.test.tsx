import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { IpcEvents } from '#shared/events';
import { accountState, lockedAccount } from '#test/account-fixtures';
import { emitEvent, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { AccountGate } from './AccountGate';

const renderGate = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <AccountGate>
          <p>conteúdo do app</p>
        </AccountGate>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

// O fundo 3D precisa de WebGL, que o jsdom não tem.
vi.mock('#components/HexScene', () => ({ HexScene: () => null }));

describe('AccountGate', () => {
  it('when the account has full access, should show the app', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderGate();

    expect(await screen.findByText('conteúdo do app')).toBeInTheDocument();
  });

  it('when the plan expired (read only), should still show the app', async () => {
    mockApi({
      [IpcChannels.account.state]: () => ok(accountState({ access: 'readonly', plan: 'expired' })),
    });

    renderGate();

    expect(await screen.findByText('conteúdo do app')).toBeInTheDocument();
  });

  it('when the user is signed out, should show the login and hide the app', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('signed-out')) });

    renderGate();

    expect(await screen.findByRole('button', { name: /continuar no navegador/i })).toBeInTheDocument();
    expect(screen.queryByText('conteúdo do app')).not.toBeInTheDocument();
  });

  it('when the user is signed out, should show the logo and a friendly login message without naming Google', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('signed-out')) });

    renderGate();

    expect(await screen.findByText('Bem-vindo!')).toBeInTheDocument();
    expect(screen.getByText(/é preciso fazer login/i)).toBeInTheDocument();
    expect(screen.getByText('HomeLab')).toBeInTheDocument();
    expect(screen.queryByText(/google/i)).not.toBeInTheDocument();
  });

  it('when the user clicks to sign in, should call the sign-in channel', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(lockedAccount('signed-out')),
      [IpcChannels.account.signIn]: () => ok(accountState()),
    });

    renderGate();
    await userEvent.click(await screen.findByRole('button', { name: /continuar no navegador/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.signIn));
    expect(await screen.findByText('conteúdo do app')).toBeInTheDocument();
  });

  it('when the login is open in the browser, should show the waiting message and a cancel button', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(lockedAccount('signed-out', { signingIn: true })),
      [IpcChannels.account.cancelSignIn]: () => ok(lockedAccount('signed-out')),
    });

    renderGate();
    await userEvent.click(await screen.findByRole('button', { name: /cancelar/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.cancelSignIn));
    expect(await screen.findByRole('button', { name: /continuar no navegador/i })).toBeInTheDocument();
  });

  it('when the login is open in the browser, should hide the sign-in button', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('signed-out', { signingIn: true })) });

    renderGate();

    await screen.findByText(/aguardando o login/i);
    expect(screen.queryByRole('button', { name: /continuar no navegador/i })).not.toBeInTheDocument();
  });

  it('when internet is needed, should offer to retry and to sign out', async () => {
    const invoke = mockApi({
      [IpcChannels.account.state]: () => ok(lockedAccount('needs-internet')),
      [IpcChannels.account.refresh]: () => ok(accountState()),
    });

    renderGate();
    await userEvent.click(await screen.findByRole('button', { name: /tentar de novo/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.refresh));
    expect(screen.queryByRole('button', { name: /sair da conta/i })).not.toBeInTheDocument();
  });

  it('when the terms are pending, should explain it and offer to sign in again', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('terms-required')) });

    renderGate();

    expect(await screen.findByText('Aceite os Termos para continuar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continuar no navegador/i })).toBeInTheDocument();
  });

  it('when the app is not configured, should explain it and offer no login', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('not-configured')) });

    renderGate();

    expect(await screen.findByText('Login não configurado')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('when the main reports a problem, should show it in the alert', async () => {
    mockApi({
      [IpcChannels.account.state]: () =>
        ok(lockedAccount('signed-out', { error: 'Sua sessão expirou. Entre de novo para continuar.' })),
    });

    renderGate();

    expect(await screen.findByText(/sua sessão expirou/i)).toBeInTheDocument();
  });

  it('when the account is locked while using the app, should replace the app with the lock screen', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderGate();
    expect(await screen.findByText('conteúdo do app')).toBeInTheDocument();

    act(() => emitEvent(IpcEvents.accountChanged, lockedAccount('needs-internet')));

    expect(await screen.findByText('Conecte-se à internet')).toBeInTheDocument();
    expect(screen.queryByText('conteúdo do app')).not.toBeInTheDocument();
  });

  it('when the account is unlocked by the main, should bring the app back', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(lockedAccount('needs-internet')) });

    renderGate();
    await screen.findByText('Conecte-se à internet');

    act(() => emitEvent(IpcEvents.accountChanged, accountState()));

    expect(await screen.findByText('conteúdo do app')).toBeInTheDocument();
  });
});
