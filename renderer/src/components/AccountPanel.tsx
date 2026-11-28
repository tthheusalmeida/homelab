import { ErrorState } from '#components/ErrorState';
import { LoadingState } from '#components/LoadingState';
import { ReconnectButton } from '#components/ReconnectButton';
import { AccountAvatar } from '#components/AccountAvatar';
import { SettingsGroup, SettingsPanel, SettingsRow, SettingsStack } from '#components/SettingsGroup';
import { useAccount } from '#hooks/use-account';
import {
  AccountStrings,
  FEATURE_LABELS,
  planName,
  usageText,
  validityText,
} from '#lib/account-text';
import { formatDate } from '#lib/format';
import { HEX_CLIP } from '#lib/hex';
import { cn } from '#lib/utils';
import { Collapsible, CollapsibleContent } from '#ui/collapsible';
import { ACCOUNT_FEATURES, type AccountFeature, type AccountState } from '#shared/contracts/account';

type Daily = NonNullable<AccountState['daily']>;

/**
 * Miolo da modal da conta, em áreas separadas: quem é o usuário, o plano e o que já foi criado hoje. As
 * ações ficam no rodapé da modal (`AccountActions`).
 */
export function AccountPanel() {
  const { data: state, isPending, isError, refetch } = useAccount();

  if (isPending) {
    return <LoadingState message={AccountStrings.loading} />;
  }

  if (isError || !state) {
    return <ErrorState primaryMessage={AccountStrings.loadError} action={() => void refetch()} />;
  }

  const validity = validityText(state);

  return (
    <SettingsStack>
      <SettingsGroup title={AccountStrings.profile}>
        <SettingsPanel className="flex-row items-center gap-4">
          <AccountAvatar name={state.name} email={state.email} photoUrl={state.photoUrl} size={64} />

          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{state.name ?? state.email ?? '—'}</p>
            {state.name && <p className="truncate text-sm text-muted-foreground">{state.email}</p>}
          </div>
        </SettingsPanel>
      </SettingsGroup>

      <SettingsGroup title={AccountStrings.plan}>
        <SettingsPanel highlight={state.plan === 'pro'}>
          {/* Recolhe suavemente quando a conexão volta; `contents` evita um vão do `gap` com ele fechado. */}
          <Collapsible open={state.offline} className="contents">
            <CollapsibleContent>
              <div
                role="status"
                className="flex flex-col items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3"
              >
                <p className="text-xs text-foreground">{AccountStrings.offlineHint}</p>
                <ReconnectButton />
              </div>
            </CollapsibleContent>
          </Collapsible>

          <div className="flex flex-col gap-2">
            <SettingsRow label={AccountStrings.plan}>
              <p className="text-sm font-medium">{planName(state)}</p>
            </SettingsRow>

            {validity && (
              <SettingsRow label={AccountStrings.validity}>
                <p className="text-sm text-muted-foreground">{validity}</p>
              </SettingsRow>
            )}
          </div>

          {state.plan === 'trial' && (
            <p className="text-xs text-muted-foreground">{AccountStrings.trialHint}</p>
          )}

          {state.plan === 'expired' && (
            <p className="text-xs text-muted-foreground">{AccountStrings.expiredHint}</p>
          )}

          {state.plan === 'pro' && (
            <p className="text-xs text-muted-foreground">{AccountStrings.manageHint}</p>
          )}

          {state.withdrawalUntil !== null && (
            <p className="text-xs text-muted-foreground">
              {AccountStrings.withdrawalHint(formatDate(new Date(state.withdrawalUntil)))}
            </p>
          )}
        </SettingsPanel>
      </SettingsGroup>

      {state.daily && state.plan !== 'expired' && <UsageGroup daily={state.daily} />}
    </SettingsStack>
  );
}

function UsageGroup({ daily }: { daily: Daily }) {
  return (
    <SettingsGroup title={AccountStrings.today} hint={AccountStrings.todayHint}>
      <SettingsPanel>
        <ul className="flex flex-col gap-2.5">
          {ACCOUNT_FEATURES.map((feature) => (
            <UsageRow key={feature} feature={feature} daily={daily} />
          ))}
        </ul>

        {daily.inProgress && (
          <p className="text-xs text-muted-foreground">{AccountStrings.inProgress}</p>
        )}
      </SettingsPanel>
    </SettingsGroup>
  );
}

/** Uma criação: um hexágono por unidade da cota (cheio = já feita hoje) e "x de y" ao lado. */
function UsageRow({ feature, daily }: { feature: AccountFeature; daily: Daily }) {
  const used = daily.byFeature[feature];
  const slots = daily.limit ?? 0;

  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="flex w-10 shrink-0 items-center gap-1">
        {Array.from({ length: slots }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-[0.9rem] w-[0.78rem] shrink-0',
              HEX_CLIP,
              index < used ? 'bg-primary' : 'bg-muted-foreground/25',
            )}
          />
        ))}
      </span>

      <span className="min-w-0 flex-1 truncate text-sm">{FEATURE_LABELS[feature]}</span>
      <span className="font-mono text-sm text-muted-foreground">{usageText(used, daily.limit)}</span>
    </li>
  );
}
