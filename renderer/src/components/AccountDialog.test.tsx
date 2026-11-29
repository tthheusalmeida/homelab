import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import { accountState } from '#test/account-fixtures';
import { mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { AccountDialogProvider, useAccountDialog } from './AccountDialog';

function Opener() {
  return <button onClick={useAccountDialog().open}>abrir</button>;
}

describe('AccountDialog', () => {
  it('when opened, should be a large dialog whose body scrolls while the header and footer stay fixed', async () => {
    mockApi({ [IpcChannels.account.state]: () => ok(accountState()) });

    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <SnackbarProvider>
          <AccountDialogProvider>
            <Opener />
          </AccountDialogProvider>
        </SnackbarProvider>
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'abrir' }));

    const dialog = await screen.findByRole('dialog', { name: 'Minha conta' });
    const body = dialog.querySelector('[data-slot=dialog-body]');

    expect(dialog).toHaveClass('sm:max-w-3xl');
    expect(dialog.className).toContain('h-[min(60rem');
    expect(body).toHaveClass('overflow-y-auto');
    expect(dialog.querySelector('[data-slot=dialog-header]')).not.toBeNull();
    expect(await screen.findByRole('button', { name: 'Sair da conta' })).toBeInTheDocument();
    expect(dialog.querySelector('[data-slot=dialog-footer]')).not.toBeNull();
  });
});
