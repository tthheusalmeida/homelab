import type { ComponentProps, ReactNode } from 'react';

import { CreditCard, LogOut, RefreshCw, Sparkles, Undo2 } from 'lucide-react';

import { Tip } from '#components/Tip';
import {
  useAccount,
  useOpenCheckout,
  useOpenPortal,
  useOpenSubscriptions,
  useRefreshAccount,
  useSignOut,
} from '#hooks/use-account';
import { useErrorAlert } from '#hooks/use-error-alert';
import { AccountStrings } from '#lib/account-text';
import { Button } from '#ui/button';
import { asDialogSlot, DialogFooter } from '#ui/dialog';

type IconActionProps = { label: string; children: ReactNode } & Omit<
  ComponentProps<typeof Button>,
  'size' | 'aria-label'
>;

/**
 * Botão só com ícone: o nome vem no tooltip e no rótulo de acessibilidade. Enquanto trabalha, o ícone dá
 * lugar ao carregamento (o `Button` o desenha antes do conteúdo, e os dois juntos não cabem num botão quadrado).
 */
function IconAction({ label, children, loading = false, ...props }: IconActionProps) {
  return (
    <Tip content={label} side="top">
      <Button size="icon" aria-label={label} loading={loading} {...props}>
        {!loading && children}
      </Button>
    </Tip>
  );
}

/**
 * Ações da conta, no rodapé da modal: só ícones com tooltip (atualizar, gerenciar, desistir e sair, esta
 * em vermelho) e, à direita, "Assinar" em destaque quando o plano não é o Pro.
 */
function AccountActionsBar() {
  const { data: state } = useAccount();
  const checkout = useOpenCheckout();
  const portal = useOpenPortal();
  const subscriptions = useOpenSubscriptions();
  const refresh = useRefreshAccount();
  const signOut = useSignOut();

  useErrorAlert(
    checkout.error?.message ??
      portal.error?.message ??
      subscriptions.error?.message ??
      (refresh.isError ? AccountStrings.refreshFailed : null),
  );

  if (!state) {
    return null;
  }

  return (
    <DialogFooter className="sm:items-center sm:justify-between">
      <div className="flex items-center gap-1.5">
        {!state.offline && (
          <IconAction
            label={AccountStrings.refresh}
            variant="outline"
            loading={refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            <RefreshCw />
          </IconAction>
        )}

        {state.plan === 'pro' && (
          <IconAction
            label={AccountStrings.manage}
            variant="outline"
            loading={portal.isPending}
            onClick={() => portal.mutate()}
          >
            <CreditCard />
          </IconAction>
        )}

        {state.withdrawalUntil !== null && (
          <IconAction
            label={AccountStrings.withdrawal}
            variant="outline"
            loading={subscriptions.isPending}
            onClick={() => subscriptions.mutate()}
          >
            <Undo2 />
          </IconAction>
        )}

        <IconAction
          label={AccountStrings.signOut}
          variant="destructive"
          onClick={() => signOut.mutate()}
        >
          <LogOut />
        </IconAction>
      </div>

      {state.plan !== 'pro' && (
        <Button loading={checkout.isPending} onClick={() => checkout.mutate()}>
          <Sparkles /> {AccountStrings.subscribeShort}
        </Button>
      )}
    </DialogFooter>
  );
}

export const AccountActions = asDialogSlot(AccountActionsBar, 'footer');
