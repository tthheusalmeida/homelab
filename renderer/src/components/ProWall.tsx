import type { ReactNode } from "react";

import { Sparkles } from "lucide-react";

import { cn } from "#lib/utils";

import crownDark from "../assets/stickers/coroa-dark.svg";
import crownLight from "../assets/stickers/coroa-light.svg";

import { useOpenCheckout } from "#hooks/use-account";
import { useErrorAlert } from "#hooks/use-error-alert";
import { ProWallStrings } from "#lib/account-text";
import { Button } from "#ui/button";
import { Card, CardContent } from "#ui/card";

interface ProWallProps {
  title: string;
  message: string;
  /** O que aparece desfocado atrás: um desenho de mentira do recurso (nunca dados reais). */
  backdrop: ReactNode;
  /** Botões extras ao lado de "Assinar o Pro" (ex.: "Ir para páginas"). */
  actions?: ReactNode;
  /** Para encaixar a parede num espaço que não é a página comum (ex.: a tela cheia da Conversa). */
  className?: string;
}

/**
 * Parede de um recurso que o plano não inclui, a mesma em todo o app: o recurso aparece **desfocado** (um
 * desenho de mentira, sem dado real, e fora do alcance do clique), e no centro da área de conteúdo um cartão
 * com o adesivo de coroa do plano Pro (o mesmo do site), a mensagem e o botão para assinar. Quem usa só dá o
 * texto e o desenho de fundo.
 */
export function ProWall({ title, message, backdrop, actions, className }: ProWallProps) {
  const checkout = useOpenCheckout();

  useErrorAlert(checkout.error?.message);

  return (
    <div
      data-testid="pro-wall"
      className={cn(
        "relative min-h-[calc(100dvh-9rem)] animate-enter-fade overflow-hidden rounded-lg",
        className,
      )}
    >
      <div
        aria-hidden="true"
        inert
        data-testid="pro-wall-backdrop"
        className="pointer-events-none h-full opacity-70 blur-md select-none"
      >
        {backdrop}
      </div>

      <div className="absolute inset-0 flex items-center justify-center p-6">
        <Card className="relative w-full max-w-md overflow-visible bg-card/90 backdrop-blur-md">
          <CardContent className="flex flex-col items-center gap-3 px-6 pt-6 pb-2 text-center">
            <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-6 rotate-[8deg]">
              <img src={crownDark} alt="" draggable={false} className="hidden size-20 dark:block" />
              <img src={crownLight} alt="" draggable={false} className="size-20 dark:hidden" />
            </span>

            <h2 className="text-base font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{message}</p>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <Button loading={checkout.isPending} onClick={() => checkout.mutate()}>
                {!checkout.isPending && <Sparkles />}
                {ProWallStrings.subscribe}
              </Button>

              {actions}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
