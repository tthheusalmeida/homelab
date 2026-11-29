import { useEffect, useRef, useState } from "react";

import { Confetti } from "#components/Confetti";
import { useSnackbar } from "#components/Snackbar";
import { useAccount } from "#hooks/use-account";
import { ProPlanStrings } from "#lib/account-text";
import type { AccountPlan } from "#shared/contracts/account";

/** Quanto o confete fica na tela (a animação dele dura ~1,8 s). */
export const PRO_CONFETTI_MS = 2200;

/**
 * A comemoração de quem acaba de assinar: quando o plano muda de teste (ou vencido) para Pro com o app aberto,
 * o confete estoura no meio da janela e um aviso agradece. Abrir o app já como Pro não comemora de novo.
 */
export function ProWelcome() {
  const { data: account } = useAccount();
  const snackbar = useSnackbar();
  const plan = account?.plan ?? null;
  const previous = useRef<AccountPlan | null | undefined>(undefined);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const before = previous.current;

    previous.current = plan;

    if (plan === "pro" && (before === "trial" || before === "expired")) {
      setOrigin({ x: window.innerWidth / 2, y: window.innerHeight / 3 });
      snackbar.success(ProPlanStrings.welcome);
    }
  }, [plan, snackbar]);

  useEffect(() => {
    if (!origin) {
      return;
    }

    const timer = setTimeout(() => setOrigin(null), PRO_CONFETTI_MS);

    return () => clearTimeout(timer);
  }, [origin]);

  return origin ? <Confetti origin={origin} /> : null;
}
