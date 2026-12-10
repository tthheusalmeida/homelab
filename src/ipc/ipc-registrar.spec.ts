import { IpcChannels } from '../shared/channels';
import { IpcError, IpcErrorCode } from '../shared/errors';

import { IpcHandler, type IpcRoute } from './ipc-handler';
import { IpcRegistrar } from './ipc-registrar';
import { FakeIpcMain } from './testing/fake-ipc-main';

class FakeHandler extends IpcHandler {
  constructor(private readonly list: IpcRoute[]) {
    super();
  }

  routes(): IpcRoute[] {
    return this.list;
  }
}

const route = (channel: string, run: (payload: unknown) => unknown): IpcRoute => ({
  channel: channel as IpcRoute['channel'],
  run,
});

describe('IpcRegistrar', () => {
  it('when registering handlers, should register every route in the ipc', () => {
    const ipc = new FakeIpcMain();

    new IpcRegistrar(ipc).register([
      new FakeHandler([
        route(IpcChannels.app.ping, () => 'pong'),
        route(IpcChannels.app.version, () => '1'),
      ]),
    ]);

    expect(ipc.channels()).toEqual([IpcChannels.app.ping, IpcChannels.app.version]);
  });

  it('when a route succeeds, should answer with an ok envelope', async () => {
    const ipc = new FakeIpcMain();
    new IpcRegistrar(ipc).register([
      new FakeHandler([route(IpcChannels.app.ping, () => Promise.resolve('pong'))]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.ping)).resolves.toEqual({ ok: true, data: 'pong' });
  });

  it('when a route receives a payload, should pass it to the runner', async () => {
    const ipc = new FakeIpcMain();
    const run = jest.fn().mockReturnValue('x');
    new IpcRegistrar(ipc).register([new FakeHandler([route(IpcChannels.app.version, run)])]);

    await ipc.invoke(IpcChannels.app.version, { a: 1 });

    expect(run).toHaveBeenCalledWith({ a: 1 });
  });

  it('when a route throws an IpcError, should answer with a failed envelope keeping the code', async () => {
    const ipc = new FakeIpcMain();
    new IpcRegistrar(ipc).register([
      new FakeHandler([
        route(IpcChannels.app.ping, () => {
          throw new IpcError(IpcErrorCode.NOT_CONFIGURED, 'Falta configurar');
        }),
      ]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.ping)).resolves.toEqual({
      ok: false,
      error: { code: 'NOT_CONFIGURED', message: 'Falta configurar' },
    });
  });

  it('when an async route rejects with a plain Error, should answer with INTERNAL and not reject', async () => {
    const ipc = new FakeIpcMain();
    new IpcRegistrar(ipc).register([
      new FakeHandler([route(IpcChannels.app.ping, () => Promise.reject(new Error('quebrou')))]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.ping)).resolves.toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: 'quebrou' },
    });
  });

  it('when the guard refuses a channel, should answer with the guard error and not run the route', async () => {
    const ipc = new FakeIpcMain();
    const run = jest.fn();
    const guard = () => {
      throw new IpcError(IpcErrorCode.ACCOUNT_REQUIRED, 'Entre na conta');
    };

    new IpcRegistrar(ipc, undefined, guard).register([
      new FakeHandler([route(IpcChannels.app.version, run)]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.version)).resolves.toEqual({
      ok: false,
      error: { code: IpcErrorCode.ACCOUNT_REQUIRED, message: 'Entre na conta' },
    });
    expect(run).not.toHaveBeenCalled();
  });

  it('when the guard allows a channel, should run the route', async () => {
    const ipc = new FakeIpcMain();
    const guard = jest.fn();

    new IpcRegistrar(ipc, undefined, guard).register([
      new FakeHandler([route(IpcChannels.app.version, () => '1')]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.version)).resolves.toEqual({ ok: true, data: '1' });
    expect(guard).toHaveBeenCalledWith(IpcChannels.app.version, undefined);
  });

  it('when an async guard refuses after waiting, should answer with its error and not run the route', async () => {
    const ipc = new FakeIpcMain();
    const run = jest.fn();
    const guard = async () => {
      await Promise.resolve();

      throw new IpcError(IpcErrorCode.QUOTA_EXCEEDED, 'Cota do dia acabou');
    };

    new IpcRegistrar(ipc, undefined, guard).register([
      new FakeHandler([route(IpcChannels.app.version, run)]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.version)).resolves.toEqual({
      ok: false,
      error: { code: IpcErrorCode.QUOTA_EXCEEDED, message: 'Cota do dia acabou' },
    });
    expect(run).not.toHaveBeenCalled();
  });

  it('when the guard gives a ticket, should tell it the route data when the route works', async () => {
    const ipc = new FakeIpcMain();
    const settle = jest.fn();
    const guard = jest.fn(() => ({ settle }));

    new IpcRegistrar(ipc, undefined, guard).register([
      new FakeHandler([route(IpcChannels.app.version, () => 'v1')]),
    ]);

    await ipc.invoke(IpcChannels.app.version, { a: 1 });

    expect(guard).toHaveBeenCalledWith(IpcChannels.app.version, { a: 1 });
    expect(settle).toHaveBeenCalledWith({ ok: true, data: 'v1' });
  });

  it('when the route fails, should tell the ticket and still answer with the error', async () => {
    const ipc = new FakeIpcMain();
    const settle = jest.fn();

    new IpcRegistrar(ipc, undefined, () => ({ settle })).register([
      new FakeHandler([
        route(IpcChannels.app.version, () => {
          throw new IpcError(IpcErrorCode.VALIDATION, 'inválido');
        }),
      ]),
    ]);

    await expect(ipc.invoke(IpcChannels.app.version)).resolves.toMatchObject({ ok: false });
    expect(settle).toHaveBeenCalledWith({ ok: false });
  });

  it('when the ticket itself throws, should not change the answer of the route', async () => {
    const ipc = new FakeIpcMain();

    new IpcRegistrar(ipc, undefined, () => ({
      settle: () => {
        throw new Error('boom');
      },
    })).register([new FakeHandler([route(IpcChannels.app.version, () => 'v1')])]);

    await expect(ipc.invoke(IpcChannels.app.version)).resolves.toEqual({ ok: true, data: 'v1' });
  });

  it('when the same channel is registered twice, should throw', () => {
    const registrar = new IpcRegistrar(new FakeIpcMain());
    const handler = new FakeHandler([route(IpcChannels.app.ping, () => 'pong')]);

    expect(() => registrar.register([handler, handler])).toThrow(/já registrado/);
  });

  it('when a channel is not declared in IpcChannels, should throw', () => {
    const registrar = new IpcRegistrar(new FakeIpcMain());

    expect(() => registrar.register([new FakeHandler([route('x:y', () => 1)])])).toThrow(
      /não declarado/,
    );
  });
});
