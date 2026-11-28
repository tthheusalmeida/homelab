import { useState } from 'react';

import crownDark from '../assets/stickers/coroa-dark.svg';
import crownLight from '../assets/stickers/coroa-light.svg';

import { initialsOf } from '#lib/account-text';
import { HEX_CLIP } from '#lib/hex';
import { cn } from '#lib/utils';

/** Um hexágono regular de pontas para cima tem largura = 0,866 x a altura. */
const HEX_WIDTH_RATIO = 0.866;
/** Espessura do contorno, em px. */
const RIM = 2;
/** Tamanho do adesivo de coroa em relação à altura do hexágono. */
const CROWN_RATIO = 0.6;

interface AccountAvatarProps {
  name: string | null;
  email: string | null;
  photoUrl: string | null;
  /** Altura do hexágono, em px. */
  size?: number;
  /** Conta Pro: um adesivo de coroa no canto superior direito do hexágono. */
  premium?: boolean;
  className?: string;
}

/**
 * Foto da conta dentro de um hexágono com contorno na cor de destaque do app (o desenho do site); sem foto
 * (ou se ela não carregar) mostra as iniciais. Quem é Pro ganha o adesivo de coroa do plano no canto
 * superior direito: virado para a esquerda, a 30° como a aresta do hexágono, por fora do recorte.
 */
export function AccountAvatar({
  name,
  email,
  photoUrl,
  size = 32,
  premium = false,
  className,
}: AccountAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== null && failedUrl !== photoUrl;
  const crown = Math.round(size * CROWN_RATIO);

  return (
    <span
      aria-hidden="true"
      style={{ height: size, width: size * HEX_WIDTH_RATIO }}
      className={cn('relative inline-block shrink-0 select-none', className)}
    >
      <span className={cn('absolute inset-0 bg-primary', HEX_CLIP)}>
        <span
          style={{ inset: RIM, fontSize: size * 0.32 }}
          className={cn(
            'absolute flex items-center justify-center overflow-hidden bg-card font-semibold text-primary',
            HEX_CLIP,
          )}
        >
          {showPhoto ? (
            <img
              src={photoUrl}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="size-full object-cover"
              onError={() => setFailedUrl(photoUrl)}
            />
          ) : (
            initialsOf(name, email)
          )}
        </span>
      </span>

      {premium && (
        <span
          data-slot="premium-crown"
          style={{ height: crown, width: crown }}
          className="pointer-events-none absolute top-[4%] left-[10%] -translate-x-1/2 -translate-y-[72%] -rotate-[30deg] z-50"
        >
          <img src={crownDark} alt="" draggable={false} className="hidden size-full dark:block" />
          <img src={crownLight} alt="" draggable={false} className="size-full dark:hidden" />
        </span>
      )}
    </span>
  );
}
