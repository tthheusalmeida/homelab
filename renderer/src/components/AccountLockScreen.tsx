import { useRef, type ReactNode } from "react";

import { LogIn, RefreshCcw } from "lucide-react";

import { HexScene } from "#components/HexScene";
import { LoadingState } from "#components/LoadingState";
import { useErrorAlert } from "#hooks/use-error-alert";
import {
  useCancelSignIn,
  useRefreshAccount,
  useSignIn,
  useSignOut,
} from "#hooks/use-account";
import type { AccountLockReason, AccountState } from "#shared/contracts/account";
import { Button } from "#ui/button";
import { Card, CardContent } from "#ui/card";

interface LockCopy {
  title: string;
  description: string;
}

/** Texto de cada motivo de bloqueio (registro único: motivo novo não compila sem a sua entrada). */
const COPY: Record<AccountLockReason, LockCopy> = {
  "signed-out": {
    title: "Bem-vindo!",
    description:
      "Para continuar, é preciso fazer login.",
  },
  "needs-internet": {
    title: "Conecte-se à internet",
    description:
      "O HomeLab precisa confirmar o seu plano. Assim que a conexão voltar, o app abre sozinho.",
  },
  "terms-required": {
    title: "Aceite os Termos para continuar",
    description:
      "Os Termos de Uso ou a confirmação de idade estão pendentes. Faça login de novo: o aceite é pedido e você volta para o app.",
  },
  "not-configured": {
    title: "Login não configurado",
    description: "Esta instalação do HomeLab ainda não está ligada ao serviço de contas.",
  },
};

interface AccountLockScreenProps {
  state: AccountState;
}

/** Tela única do app bloqueado: pede o login ou a conexão. Nada do app aparece atrás dela. */
export function AccountLockScreen({ state }: AccountLockScreenProps) {
  const signIn = useSignIn();
  const cancel = useCancelSignIn();
  const signOut = useSignOut();
  const refresh = useRefreshAccount();
  const logoSpace = useRef<HTMLDivElement>(null);
  const copy = COPY[state.lockReason ?? "signed-out"];

  useErrorAlert(state.error);

  return (
    <main className="relative flex h-svh animate-enter-fade flex-col items-center justify-center gap-4 overflow-hidden bg-[#f4f5f7] p-6 dark:bg-[#0b0c0e]">
      <HexScene anchor={logoSpace} />

      <div ref={logoSpace} aria-hidden="true" className="relative size-[115px]" />
      <span className="relative mb-4 text-3xl font-semibold tracking-tight select-none">HomeLab</span>

      <Card className="relative h-72 w-96 max-w-full bg-card/85 backdrop-blur-md">
        <CardContent className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
          <h1 className="text-lg font-semibold">{copy.title}</h1>
          <p className="text-sm text-muted-foreground">{copy.description}</p>

          <div className="mt-6 flex w-full flex-col items-stretch gap-2">
            {state.signingIn ? (
              <>
                <LoadingState message="Aguardando o login no navegador…" />
                <Button variant="ghost" onClick={() => cancel.mutate()}>
                  Cancelar
                </Button>
              </>
            ) : (
              actionFor(state.lockReason, {
                signIn: () => signIn.mutate(),
                refresh: () => refresh.mutate(),
                signOut: () => signOut.mutate(),
                refreshing: refresh.isPending,
              })
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

interface Actions {
  signIn: () => void;
  refresh: () => void;
  signOut: () => void;
  refreshing: boolean;
}

function actionFor(reason: AccountLockReason | null, actions: Actions): ReactNode {
  switch (reason) {
    case "needs-internet":
      return (
        <>
          <Button onClick={actions.refresh} loading={actions.refreshing}>
            <RefreshCcw /> Tentar de novo
          </Button>
          <Button variant="ghost" onClick={actions.signOut}>
            Sair da conta
          </Button>
        </>
      );
    case "not-configured":
      return null;
    default:
      return (
        <Button onClick={actions.signIn}>
          <LogIn /> Continuar no navegador
        </Button>
      );
  }
}
