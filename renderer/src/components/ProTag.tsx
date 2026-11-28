import { ProWallStrings } from "#lib/account-text";
import { HEX_TAG_CLIP } from "#lib/hex";
import { cn } from "#lib/utils";

/**
 * "Plano Pro" em destaque no canto da tela (`PageHeader` com `tag`): avisa de longe que aquela parte do app só
 * abre com o Pro. Aparece nas paredes do Pro (`ProWall`); quem já é Pro nunca as vê.
 */
export function ProTag({ className }: { className?: string }) {
  return (
    <span
      data-slot="pro-tag"
      className={cn(
        "inline-flex items-center bg-brand px-5 py-1 font-mono text-[10.5px] font-bold tracking-[0.1em] whitespace-nowrap text-black uppercase select-none",
        HEX_TAG_CLIP,
        className,
      )}
    >
      {ProWallStrings.tag}
    </span>
  );
}
