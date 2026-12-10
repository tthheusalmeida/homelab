import { TriangleAlert, WifiOff } from "lucide-react";

import { useAccountDialog } from "#components/AccountDialog";
import { ReconnectButton } from "#components/ReconnectButton";
import { SidebarNotice } from "#components/SidebarNotice";
import { useAccount } from "#hooks/use-account";
import { useNow } from "#hooks/use-now";
import { AccountStrings, TRIAL_WARNING_DAYS, trialDaysLeft } from "#lib/account-text";
import { formatDateTime } from "#lib/format";
import { Button } from "#ui/button";

const MINUTE_MS = 60_000;

interface Notice {
  title: string;
  hint?: string;
  offline: boolean;
}

/**
 * Aviso da conta na barra lateral, acima de Configurações (junto dos outros avisos do app): sem conexão (usando a
 * última confirmação), teste acabando ou teste encerrado. O botão leva à modal da conta, onde dá para verificar
 * a conexão de novo. Some quando está tudo normal. Visual padrão em `SidebarNotice`.
 */
export function SidebarAccountNotice() {
  const { data: state } = useAccount();
  const { open } = useAccountDialog();
  const now = useNow(MINUTE_MS);

  if (!state || state.access === "locked") {
    return null;
  }

  const notice = noticeFor(state, trialDaysLeft(state, now));

  if (!notice) {
    return null;
  }

  return (
    <SidebarNotice
      role="status"
      icon={notice.offline ? WifiOff : TriangleAlert}
      title={notice.title}
      hint={notice.hint}
      action={
        notice.offline ? (
          <ReconnectButton />
        ) : (
          <Button size="xs" variant="outline" onClick={open}>
            {AccountStrings.seePlan}
          </Button>
        )
      }
    />
  );
}

function noticeFor(
  state: NonNullable<ReturnType<typeof useAccount>["data"]>,
  daysLeft: number | null,
): Notice | null {
  if (state.offline && state.validUntil !== null) {
    return {
      title: AccountStrings.offlineTitle,
      hint: AccountStrings.offlineBanner(formatDateTime(new Date(state.validUntil))),
      offline: true,
    };
  }

  if (state.plan === "expired") {
    return {
      title: AccountStrings.expiredBanner,
      hint: AccountStrings.expiredBannerHint,
      offline: false,
    };
  }

  if (daysLeft !== null && daysLeft <= TRIAL_WARNING_DAYS) {
    return { title: AccountStrings.trialEnding(daysLeft), offline: false };
  }

  return null;
}
