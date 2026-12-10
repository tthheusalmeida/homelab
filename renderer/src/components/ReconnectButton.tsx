import { WifiSync } from "lucide-react";

import { useRefreshAccount } from "#hooks/use-account";
import { AccountStrings } from "#lib/account-text";
import { Button } from "#ui/button";

/**
 * "Tentar reconectar": confere o plano no servidor agora, sem sair de onde o usuário está. Usado no aviso de
 * "sem conexão" (barra lateral e modal da conta). Com texto e ícone; enquanto trabalha, só o carregamento no
 * lugar do ícone.
 */
export function ReconnectButton({ size = "xs" }: { size?: "xs" | "default" }) {
  const refresh = useRefreshAccount();

  return (
    <Button
      size={size}
      loading={refresh.isPending}
      onClick={() => refresh.mutate()}
    >
      {!refresh.isPending && <WifiSync />}
      {AccountStrings.reconnect}
    </Button>
  );
}
