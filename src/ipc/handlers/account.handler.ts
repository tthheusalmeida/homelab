import { toAccountIpcError } from '../../account/access-policy';
import { IpcChannels } from '../../shared/channels';
import type { AccountState } from '../../shared/contracts/account';
import { IpcHandler, type IpcRoute } from '../ipc-handler';

const rethrow = (error: unknown): never => {
  throw toAccountIpcError(error, undefined, 'payment');
};

/** Porta do `AccountService`. */
export interface AccountPort {
  state(): AccountState;
  refresh(): Promise<AccountState>;
  signIn(): Promise<AccountState>;
  cancelSignIn(): AccountState;
  signOut(): AccountState;
  openCheckout(): Promise<void>;
  openPortal(): Promise<void>;
  openSubscriptions(): Promise<void>;
}

/** Canais `account:*`. Endereços, tokens e chaves ficam no main; o renderer só vê o estado. */
export class AccountHandler extends IpcHandler {
  constructor(private readonly account: AccountPort) {
    super();
  }

  routes(): IpcRoute[] {
    return [
      this.route(IpcChannels.account.state, () => this.account.state()),
      this.route(IpcChannels.account.refresh, () => this.account.refresh()),
      this.route(IpcChannels.account.signIn, () => this.account.signIn()),
      this.route(IpcChannels.account.cancelSignIn, () => this.account.cancelSignIn()),
      this.route(IpcChannels.account.signOut, () => this.account.signOut()),
      this.route(IpcChannels.account.checkout, () => this.account.openCheckout().catch(rethrow)),
      this.route(IpcChannels.account.subscriptions, () =>
        this.account.openSubscriptions().catch(rethrow),
      ),
      this.route(IpcChannels.account.portal, () => this.account.openPortal().catch(rethrow)),
    ];
  }
}
