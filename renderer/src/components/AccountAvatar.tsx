import { useState } from "react";

import { initialsOf } from "#lib/account-text";
import { HEX_CLIP } from "#lib/hex";
import { cn } from "#lib/utils";

/** Um hexágono regular de pontas para cima tem largura = 0,866 x a altura. */
const HEX_WIDTH_RATIO = 0.866;
/** Espessura do contorno, em px. */
const RIM = 2;

interface AccountAvatarProps {
  name: string | null;
  email: string | null;
  photoUrl: string | null;
  /** Altura do hexágono, em px. */
  size?: number;
  className?: string;
}

/**
 * Foto da conta dentro de um hexágono com contorno na cor da marca (o mesmo desenho do site); sem foto
 * (ou se ela não carregar) mostra as iniciais.
 */
export function AccountAvatar({ name, email, photoUrl, size = 32, className }: AccountAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== null && failedUrl !== photoUrl;

  return (
    <span
      aria-hidden="true"
      style={{ height: size, width: size * HEX_WIDTH_RATIO }}
      className={cn("relative inline-block shrink-0 bg-brand select-none", HEX_CLIP, className)}
    >
      <span
        style={{ inset: RIM, fontSize: size * 0.32 }}
        className={cn(
          "absolute flex items-center justify-center overflow-hidden bg-card font-semibold text-brand-text",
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
  );
}
