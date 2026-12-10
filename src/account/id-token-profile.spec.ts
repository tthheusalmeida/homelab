import { profileFromIdToken } from './id-token-profile';

function token(payload: object): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

  return `${part({ alg: 'RS256' })}.${part(payload)}.assinatura`;
}

describe('profileFromIdToken', () => {
  it('when the token has name and picture, should return them', () => {
    expect(
      profileFromIdToken(token({ name: ' Ana Souza ', picture: 'https://lh3.example/a.jpg' })),
    ).toEqual({ name: 'Ana Souza', photoUrl: 'https://lh3.example/a.jpg' });
  });

  it('when the picture is not https, should drop it', () => {
    expect(profileFromIdToken(token({ name: 'Ana', picture: 'http://x/a.jpg' }))).toEqual({
      name: 'Ana',
      photoUrl: null,
    });
  });

  it.each([['lixo'], [''], ['a.%%%.c']])(
    'when the token is %p, should return an empty profile',
    (value) => {
      expect(profileFromIdToken(value)).toEqual({ name: null, photoUrl: null });
    },
  );

  it('when the token has no profile fields, should return an empty profile', () => {
    expect(profileFromIdToken(token({ email: 'a@b.c' }))).toEqual({ name: null, photoUrl: null });
  });
});
