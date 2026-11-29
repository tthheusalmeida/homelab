import { PlanRequiredError } from '../../account/account-errors';
import { IpcChannels } from '../../shared/channels';
import type { AccountState } from '../../shared/contracts/account';
import { IpcRegistrar } from '../ipc-registrar';
import { FakeIpcMain } from '../testing/fake-ipc-main';

import { AccountHandler } from './account.handler';

const state = { access: 'full', plan: 'trial' } as AccountState;

function setup() {
  const account = {
    state: jest.fn(() => state),
    refresh: jest.fn(async () => state),
    signIn: jest.fn(async () => state),
    cancelSignIn: jest.fn(() => state),
    signOut: jest.fn(() => state),
    openCheckout: jest.fn(async () => undefined),
    openPortal: jest.fn(async () => undefined),
    openSubscriptions: jest.fn(async () => undefined),
  };
  const ipc = new FakeIpcMain();

  new IpcRegistrar(ipc).register([new AccountHandler(account)]);

  return { account, ipc };
}

describe('AccountHandler', () => {
  it.each([
    [IpcChannels.account.state, 'state'],
    [IpcChannels.account.refresh, 'refresh'],
    [IpcChannels.account.signIn, 'signIn'],
    [IpcChannels.account.cancelSignIn, 'cancelSignIn'],
    [IpcChannels.account.signOut, 'signOut'],
  ] as const)(
    'when %s is called, should delegate to the account service and answer its state',
    async (channel, method) => {
      const { account, ipc } = setup();

      await expect(ipc.invoke(channel)).resolves.toEqual({ ok: true, data: state });
      expect(account[method]).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    [IpcChannels.account.checkout, 'openCheckout'],
    [IpcChannels.account.portal, 'openPortal'],
    [IpcChannels.account.subscriptions, 'openSubscriptions'],
  ] as const)('when %s is called, should open it in the browser', async (channel, method) => {
    const { account, ipc } = setup();

    await expect(ipc.invoke(channel)).resolves.toEqual({ ok: true, data: undefined });
    expect(account[method]).toHaveBeenCalledTimes(1);
  });

  it('when the server refuses the checkout because the user is already Pro, should answer PLAN_REQUIRED', async () => {
    const { account, ipc } = setup();

    account.openCheckout.mockRejectedValue(new PlanRequiredError('already_pro'));

    await expect(ipc.invoke(IpcChannels.account.checkout)).resolves.toMatchObject({
      ok: false,
      error: { code: 'PLAN_REQUIRED', message: 'Você já é Pro.' },
    });
  });
});
