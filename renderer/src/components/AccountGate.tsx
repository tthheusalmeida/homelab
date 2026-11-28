import type { ReactNode } from "react";

import { AccountLockScreen } from "#components/AccountLockScreen";
import { ErrorState } from "#components/ErrorState";
import { LoadingState } from "#components/LoadingState";
import { useAccount } from "#hooks/use-account";

interface AccountGateProps {
  children: ReactNode;
}

/**
 * Só deixa o app aparecer com conta válida. Bloqueado (sem login ou sem internet para confirmar o
 * plano), mostra só a tela de login. É a parte visual: quem barra de verdade são os canais do main
 * (`ACCOUNT_REQUIRED`), então esconder esta tela não dá acesso a nada.
 */
export function AccountGate({ children }: AccountGateProps) {
  const { data: state, isError, refetch } = useAccount();

  if (isError) {
    return (
      <main className="flex h-svh items-center justify-center bg-background">
        <ErrorState
          primaryMessage="Não foi possível verificar a sua conta."
          action={() => void refetch()}
        />
      </main>
    );
  }

  if (!state) {
    return (
      <main className="flex h-svh items-center justify-center bg-background">
        <LoadingState message="Abrindo o HomeLab…" />
      </main>
    );
  }

  return state.access === "locked" ? <AccountLockScreen state={state} /> : <>{children}</>;
}
