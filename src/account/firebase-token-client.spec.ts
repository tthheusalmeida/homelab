import {
  InvalidResponseError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import { FirebaseTokenClient } from './firebase-token-client';
import type { HttpFetch } from './http';

const reply =
  (status: number, body: unknown = {}): HttpFetch =>
  async () => ({ status, json: async () => body });

describe('FirebaseTokenClient', () => {
  it('when Firebase accepts the refresh token, should return the new tokens', async () => {
    const fetchFn = jest.fn(reply(200, { id_token: 'id', refresh_token: 'next' }));

    await expect(new FirebaseTokenClient('KEY', fetchFn).refresh('old')).resolves.toEqual({
      idToken: 'id',
      refreshToken: 'next',
    });

    const [url, init] = fetchFn.mock.calls[0];

    expect(url).toBe('https://securetoken.googleapis.com/v1/token?key=KEY');
    expect(init?.body).toBe('grant_type=refresh_token&refresh_token=old');
  });

  it.each([400, 401, 403])(
    'when Firebase answers %i, should report a rejected session',
    async (status) => {
      await expect(new FirebaseTokenClient('K', reply(status)).refresh('t')).rejects.toBeInstanceOf(
        SessionRejectedError,
      );
    },
  );

  it('when Firebase answers 500, should report the server as unreachable', async () => {
    await expect(new FirebaseTokenClient('K', reply(500)).refresh('t')).rejects.toBeInstanceOf(
      ServerUnreachableError,
    );
  });

  it('when the network fails, should report the server as unreachable', async () => {
    const fetchFn: HttpFetch = async () => {
      throw new TypeError('fetch failed');
    };

    await expect(new FirebaseTokenClient('K', fetchFn).refresh('t')).rejects.toBeInstanceOf(
      ServerUnreachableError,
    );
  });

  it('when the answer has no tokens, should report an invalid response', async () => {
    await expect(
      new FirebaseTokenClient('K', reply(200, { id_token: 'only' })).refresh('t'),
    ).rejects.toBeInstanceOf(InvalidResponseError);
  });
});
