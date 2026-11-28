import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { IpcEvents } from '#shared/events';
import { accountState } from '#test/account-fixtures';
import { emitEvent, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { ProWelcome } from './ProWelcome';

const renderWelcome = (initial: ReturnType<typeof accountState>) => {
  mockApi({ [IpcChannels.account.state]: () => ok(initial) });

  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <ProWelcome />
      </SnackbarProvider>
    </QueryClientProvider>,
  );
};

const pro = () => accountState({ plan: 'pro', trialEndsAt: null, proValidUntil: 2_000_000_000_000 });

describe('ProWelcome', () => {
  it('when the plan turns Pro while the app is open, should burst confetti and say thanks', async () => {
    renderWelcome(accountState());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    act(() => emitEvent(IpcEvents.accountChanged, pro()));

    expect(await screen.findByTestId('confetti')).toBeInTheDocument();
    expect(await screen.findByText('Plano Pro ativado! Obrigado por assinar o HomeLab.')).toBeInTheDocument();
  });

  it('when the app already opens as Pro, should not celebrate again', async () => {
    renderWelcome(pro());

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
    expect(screen.queryByText(/plano pro ativado/i)).not.toBeInTheDocument();
  });

  it('when the plan stays on the trial, should not celebrate', async () => {
    renderWelcome(accountState());

    act(() => emitEvent(IpcEvents.accountChanged, accountState({ daily: null })));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByTestId('confetti')).not.toBeInTheDocument();
  });
});
