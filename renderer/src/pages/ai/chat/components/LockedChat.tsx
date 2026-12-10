import { useNavigate } from "react-router";

import { Button } from "#ui/button";
import { Skeleton } from "#ui/skeleton";

import { PageHeader } from "#components/PageHeader";
import { ProTag } from "#components/ProTag";
import { ProWall } from "#components/ProWall";
import { LockedChatStrings } from "#lib/account-text";

/**
 * Uma conversa de mentira com o desenho da tela de verdade (lista de conversas à esquerda, balões e campo de
 * envio), sem nenhum texto: dá para adivinhar o que há ali, mas não ler nem usar.
 */
function FakeChat() {
  return (
    <div className="flex h-full min-h-[28rem]">
      <aside className="hidden w-64 shrink-0 flex-col gap-3 border-r p-4 sm:flex">
        <Skeleton className="h-9 w-full rounded-md bg-primary/50" />

        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="space-y-2 rounded-md border bg-muted p-3">
            <Skeleton className="h-3 w-4/5 bg-foreground/15" />
            <Skeleton className="h-2.5 w-1/2 bg-foreground/15" />
          </div>
        ))}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <div className="ml-auto w-2/5 space-y-2 rounded-2xl bg-primary/40 p-4">
          <Skeleton className="h-3 w-full bg-primary/50" />
          <Skeleton className="h-3 w-2/3 bg-primary/50" />
        </div>

        <div className="w-3/5 space-y-2 rounded-2xl border bg-muted p-4">
          <Skeleton className="h-3 w-full bg-foreground/15" />
          <Skeleton className="h-3 w-11/12 bg-foreground/15" />
          <Skeleton className="h-3 w-4/5 bg-foreground/15" />
          <Skeleton className="h-3 w-1/2 bg-foreground/15" />
          <div className="flex gap-2 pt-2">
            <Skeleton className="h-5 w-24 rounded-full bg-primary/50" />
            <Skeleton className="h-5 w-20 rounded-full bg-primary/50" />
          </div>
        </div>

        <div className="ml-auto w-1/3 space-y-2 rounded-2xl bg-primary/40 p-4">
          <Skeleton className="h-3 w-4/5 bg-primary/50" />
        </div>

        <div className="w-1/2 space-y-2 rounded-2xl border bg-muted p-4">
          <Skeleton className="h-3 w-full bg-foreground/15" />
          <Skeleton className="h-3 w-3/4 bg-foreground/15" />
        </div>

        <Skeleton className="mt-auto h-12 w-full rounded-xl bg-foreground/15" />
      </div>
    </div>
  );
}

/**
 * Chat com IA num plano que não o inclui, no mesmo padrão da tela de Livros: o mesmo cabeçalho (comando, título,
 * descrição e a etiqueta "Plano Pro") e, embaixo, a conversa desfocada com a parede do Pro por cima (`ProWall`).
 */
export function LockedChat() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Conversa"
        command="ai --chat"
        description={LockedChatStrings.description}
        tag={<ProTag />}
      />

      <ProWall
        className="min-h-0 flex-1"
        title={LockedChatStrings.title}
        message={LockedChatStrings.message}
        backdrop={<FakeChat />}
        actions={
          <Button variant="ghost" onClick={() => void navigate("/library")}>
            {LockedChatStrings.toLibrary}
          </Button>
        }
      />
    </div>
  );
}
