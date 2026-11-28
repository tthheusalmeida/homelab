import type { ReactNode } from "react";

import { LoadingState } from "#components/LoadingState";
import { useAccount } from "#hooks/use-account";
import { planAllows, type ProPermissionId } from "#lib/plan-access";

interface ProGateProps {
  /** A permissão do Pro que o recurso exige (`ProPermission`). */
  permission: ProPermissionId;
  /** O que aparece no lugar do recurso quando o plano não o inclui (um `ProWall`). */
  wall: ReactNode;
  children: ReactNode;
}

/**
 * Veda uma parte do app que é do plano Pro: com a permissão, mostra o recurso; sem ela (teste grátis ou plano
 * vencido), mostra a parede (`wall`). É só a tela: quem barra de verdade é o `AccessPolicy` no main. Sem o
 * estado da conta (falha ao ler) deixa passar, e o main responde por si.
 */
export function ProGate({ permission, wall, children }: ProGateProps) {
  const { data: state, isPending } = useAccount();

  if (isPending) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <LoadingState message="Carregando" />
      </div>
    );
  }

  return state && !planAllows(state, permission) ? wall : children;
}
