import { Crown } from "lucide-react";

import { useOpenCheckout } from "#hooks/use-account";
import { useErrorAlert } from "#hooks/use-error-alert";
import { ProWallStrings } from "#lib/account-text";
import { Button } from "#ui/button";

/**
 * **O** botão "Assinar o Pro" do app, igual em todo lugar (paredes do Pro, cartões travados, diálogos e a
 * modal da conta): tamanho padrão, ícone de coroa e o texto. Abre o pagamento no navegador. Enquanto
 * trabalha, todo o conteúdo dá lugar ao carregamento, e a largura mínima evita que o botão encolha e quebre
 * o layout. Falhas aparecem no alerta do rodapé.
 */
export function SubscribeButton() {
  const checkout = useOpenCheckout();

  useErrorAlert(checkout.error?.message);

  return (
    <Button
      data-slot="subscribe-button"
      className="min-w-36"
      loading={checkout.isPending}
      onClick={() => checkout.mutate()}
    >
      {!checkout.isPending && (
        <>
          <Crown />
          {ProWallStrings.subscribe}
        </>
      )}
    </Button>
  );
}
