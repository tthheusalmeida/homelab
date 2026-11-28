import { PlanTagStrings } from "#lib/account-text";
import { HEX_TAG_CLIP } from "#lib/hex";
import { cn } from "#lib/utils";
import type { AccountPlan } from "#shared/contracts/account";

/**
 * Cor de cada plano: cinza discreto no teste grátis, ciano da marca no Pro (o destaque) e cinza apagado no teste
 * encerrado.
 */
const TONES: Record<AccountPlan, string> = {
  trial: "bg-muted-foreground/25 text-foreground",
  pro: "bg-brand text-black",
  expired: "bg-muted text-muted-foreground",
};

/** A etiqueta hexagonal do plano da conta (a mesma forma da etiqueta de plano do site). */
export function PlanTag({ plan, className }: { plan: AccountPlan; className?: string }) {
  return (
    <span
      data-slot="plan-tag"
      data-plan={plan}
      className={cn(
        "inline-flex items-center px-5 py-1 font-mono text-[10.5px] font-bold tracking-[0.1em] whitespace-nowrap uppercase select-none",
        HEX_TAG_CLIP,
        TONES[plan],
        className,
      )}
    >
      {PlanTagStrings[plan]}
    </span>
  );
}
