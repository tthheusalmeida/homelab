import { ErrorState } from '#components/ErrorState';
import { LoadingState } from '#components/LoadingState';
import { ReconnectButton } from '#components/ReconnectButton';
import { AccountAvatar } from '#components/AccountAvatar';
import { HexScene } from '#components/HexScene';
import { HexVignette } from '#components/HexVignette';
import { PlanTag } from '#components/PlanTag';
import { SettingsGroup, SettingsPanel, SettingsRow, SettingsStack } from '#components/SettingsGroup';
import { useAccount } from '#hooks/use-account';
import {
  AccountStrings,
  FEATURE_LABELS,
  ProPlanStrings,
  planName,
  usageText,
  validityText,
} from '#lib/account-text';
import { formatDate } from '#lib/format';
import { HEX_CLIP } from '#lib/hex';
import { cn } from '#lib/utils';
import { ACCOUNT_FEATURES, type AccountFeature, type AccountState } from '#shared/contracts/account';
import { Collapsible, CollapsibleContent } from '#ui/collapsible';

type Daily = NonNullable<AccountState['daily']>;

/** Quantos hexágonos pulsam no Pro, que não tem limite (o desenho de "sempre disponível"). */
const UNLIMITED_PIPS = 3;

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

  const pro = state.plan === 'pro';
  const validity = validityText(state);

  return (
    <SettingsStack>
      <SettingsGroup title={AccountStrings.profile}>
        <SettingsPanel className="flex-row items-center gap-6">
          <AccountAvatar
            name={state.name}
            email={state.email}
            photoUrl={state.photoUrl}
            size={64}
            premium={pro}
          />

          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{state.name ?? state.email ?? '—'}</p>
            {state.name && <p className="truncate text-sm text-muted-foreground">{state.email}</p>}
          </div>

          {/* A etiqueta do plano fica no perfil; a chave a refaz (com uma transição) quando o plano muda. */}
          {state.plan && (
            <PlanTag
              key={state.plan}
              plan={state.plan}
              className="shrink-0 animate-enter-scale self-start"
            />
          )}
        </SettingsPanel>
      </SettingsGroup>

      <SettingsGroup title={AccountStrings.plan}>
        {/* A chave refaz o painel quando o plano muda (teste para Pro e vice-versa): ele entra com uma transição. */}
        <SettingsPanel
          key={state.plan ?? 'none'}
          data-slot="plan-panel"
          data-plan={state.plan ?? undefined}
          className={cn(
            'relative isolate animate-enter-fade overflow-hidden transition-colors duration-300',
            pro && 'border-brand/40 bg-brand/5',
          )}
        >
          {/* O mesmo fundo 3D de colmeia do resto do app, só para quem é Pro (atrás do conteúdo, bem escuro). A colmeia segue a cor de destaque; o resto do plano é ciano. */}
          {pro && (
            <>
              <HexScene
                backdrop
                className="-z-10 top-1/2 bottom-auto left-auto h-auto aspect-video w-[65%] -translate-y-1/2 opacity-70 [mask-image:linear-gradient(to_left,black_35%,transparent)]"
              />

              <HexVignette strength="strong" />
            </>
          )}

          {pro && <ProCelebration />}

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
              <p className={cn('text-sm font-medium', pro && 'text-brand-text')}>{planName(state)}</p>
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

          {pro && <p className="text-xs text-muted-foreground">{AccountStrings.manageHint}</p>}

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

/** Quem assinou o Pro: o título de comemoração e o agradecimento (a coroa já fica no avatar). */
function ProCelebration() {
  return (
    <div data-testid="pro-celebration" className="min-w-0 animate-enter space-y-1">
      <p className="text-lg font-semibold text-brand-text">{ProPlanStrings.title}</p>
      <p className="text-sm text-muted-foreground">{ProPlanStrings.thanks}</p>
    </div>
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
  const unlimited = daily.limit === null;
  const slots = daily.limit ?? UNLIMITED_PIPS;

  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="flex w-12 shrink-0 items-center gap-1">
        {Array.from({ length: slots }, (_, index) => (
          <span
            key={index}
            data-pulsing={unlimited || undefined}
            style={unlimited ? { animationDelay: `${index * 200}ms` } : undefined}
            className={cn(
              'h-[0.9rem] w-[0.78rem] shrink-0',
              HEX_CLIP,
              unlimited
                ? 'animate-pulse bg-primary'
                : index < used
                  ? 'bg-primary'
                  : 'bg-muted-foreground/25',
            )}
          />
        ))}
      </span>

      <span className="min-w-0 flex-1 truncate text-sm">{FEATURE_LABELS[feature]}</span>
      <span className="font-mono text-sm text-muted-foreground">{usageText(used, daily.limit)}</span>
    </li>
  );
}
