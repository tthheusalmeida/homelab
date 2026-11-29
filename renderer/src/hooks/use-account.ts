import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useIpcEvent } from "#hooks/use-ipc-event";
import { ipc } from "#lib/ipc";
import { IpcChannels } from "#shared/channels";
import type { AccountState } from "#shared/contracts/account";
import { IpcEvents } from "#shared/events";

export const AccountQueryKey = ["account", "state"] as const;

/**
 * Estado da conta (quem está logado e o que o app libera). O main avisa por `account:changed` a cada
 * mudança (login, saída, nova confirmação do plano, plano vencido), então toda a tela vê o mesmo valor.
 */
export function useAccount() {
  const queryClient = useQueryClient();

  useIpcEvent(IpcEvents.accountChanged, (state) => {
    queryClient.setQueryData(AccountQueryKey, state);
  });

  return useQuery({
    queryKey: AccountQueryKey,
    queryFn: () => ipc.invoke(IpcChannels.account.state),
    staleTime: Infinity,
  });
}

function useAccountAction(mutationFn: () => Promise<AccountState>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (state) => queryClient.setQueryData(AccountQueryKey, state),
  });
}

/** Abre o login no navegador e espera o retorno (a promessa só termina quando o login acaba). */
export function useSignIn() {
  return useAccountAction(() => ipc.invoke(IpcChannels.account.signIn));
}

export function useCancelSignIn() {
  return useAccountAction(() => ipc.invoke(IpcChannels.account.cancelSignIn));
}

export function useSignOut() {
  return useAccountAction(() => ipc.invoke(IpcChannels.account.signOut));
}

/** Confirma o plano no servidor agora ("Tentar de novo" sem internet). */
export function useRefreshAccount() {
  return useAccountAction(() => ipc.invoke(IpcChannels.account.refresh));
}

/** Abre o pagamento do Pro no navegador. */
export function useOpenCheckout() {
  return useMutation({ mutationFn: () => ipc.invoke(IpcChannels.account.checkout) });
}

/** Abre a área de assinaturas do site (desistir da compra em até 7 dias). */
export function useOpenSubscriptions() {
  return useMutation({ mutationFn: () => ipc.invoke(IpcChannels.account.subscriptions) });
}

/** Abre o portal de assinatura (cartão, faturas, cancelar) no navegador. */
export function useOpenPortal() {
  return useMutation({ mutationFn: () => ipc.invoke(IpcChannels.account.portal) });
}
