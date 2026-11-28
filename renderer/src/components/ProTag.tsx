import { cn } from "#lib/utils";

import { ProWallStrings } from "#lib/account-text";

/** Etiqueta em hexágono achatado (a mesma forma da etiqueta de plano do site) que marca um recurso do Pro. */
const HEX_TAG_CLIP = "[clip-path:polygon(8px_0,calc(100%-8px)_0,100%_50%,calc(100%-8px)_100%,8px_100%,0_50%)]";

/**
 * "Plano Pro" em destaque no canto da tela (`PageHeader` com `tag`): avisa de longe que aquela parte do app só
 * abre com o Pro. Aparece nas paredes do Pro (`ProWall`); quem já é Pro nunca as vê.
 */
export function ProTag({ className }: { className?: string }) {
  return (
    <span
      data-slot="pro-tag"
      className={cn(
        "inline-flex items-center bg-primary px-5 py-1 font-mono text-[10.5px] font-bold tracking-[0.1em] whitespace-nowrap text-primary-foreground uppercase select-none",
        HEX_TAG_CLIP,
        className,
      )}
    >
      {ProWallStrings.tag}
    </span>
  );
}
