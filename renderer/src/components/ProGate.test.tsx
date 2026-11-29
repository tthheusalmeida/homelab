import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { ProPermission } from '#lib/plan-access';
import { IpcChannels } from '#shared/channels';
import { accountState } from '#test/account-fixtures';
import { failure, mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { ProGate } from './ProGate';
import { ProWall } from './ProWall';

const renderGate = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <ProGate
          permission={ProPermission.books}
          wall={<ProWall title="Só no Pro" message="Assine para usar." backdrop={<p>fundo falso</p>} />}
        >
          <p>recurso real</p>
        </ProGate>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

describe('ProGate and ProWall', () => {
  it('when the plan has the permission, should show the feature and no wall', async () => {
    mockApi({
      [IpcChannels.account.state]: () =>
        ok(accountState({ plan: 'pro', permissions: ['books.access'] })),
    });

    renderGate();

    expect(await screen.findByText('recurso real')).toBeInTheDocument();
    expect(screen.queryByTestId('pro-wall')).not.toBeInTheDocument();
  });

  it('when the plan lacks the permission, should hide the feature and show the wall with the crown sticker', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderGate();

    expect(await screen.findByText('Só no Pro')).toBeInTheDocument();
    expect(screen.queryByText('recurso real')).not.toBeInTheDocument();
    expect(screen.getByText('Assine para usar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assinar o Pro' })).toBeInTheDocument();
    expect(screen.getByTestId('pro-wall').querySelectorAll('img')).toHaveLength(2);
  });

  it('when the wall is shown, should blur the fake backdrop and keep it out of reach', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    renderGate();

    const backdrop = await screen.findByTestId('pro-wall-backdrop');

    expect(backdrop).toHaveClass('blur-md', 'pointer-events-none');
    expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveAttribute('inert');
  });

  it('when the account state cannot be read, should let the feature through', async () => {
    mockApi({ [IpcChannels.account.state]: () => failure('INTERNAL', 'falhou') });

    renderGate();

    expect(await screen.findByText('recurso real')).toBeInTheDocument();
  });

  it('when the account is still loading, should show neither the feature nor the wall', () => {
    mockApi({ [IpcChannels.account.state]: () => new Promise(() => undefined) });

    renderGate();

    expect(screen.queryByText('recurso real')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pro-wall')).not.toBeInTheDocument();
  });
});
