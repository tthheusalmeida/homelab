/** Nome e foto da conta Google, só para mostrar na interface (não dão acesso a nada). */
export interface AccountProfile {
  name: string | null;
  photoUrl: string | null;
}

const EMPTY: AccountProfile = { name: null, photoUrl: null };

/**
 * Lê `name` e `picture` do token de acesso do Firebase. O token veio direto do Google por HTTPS e aqui só
 * se lê o texto do perfil (o plano nunca vem dele: vem da resposta assinada do site). Token ilegível ou foto
 * que não seja `https` viram campo vazio.
 */
export function profileFromIdToken(idToken: string): AccountProfile {
  try {
    const payload = JSON.parse(
      Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as { name?: unknown; picture?: unknown };
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const picture = typeof payload.picture === 'string' ? payload.picture : '';

    return {
      name: name || null,
      photoUrl: picture.startsWith('https://') ? picture : null,
    };
  } catch {
    return EMPTY;
  }
}
