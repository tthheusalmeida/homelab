import { useNavigate } from "react-router";

import { Button } from "#ui/button";
import { Skeleton } from "#ui/skeleton";

import { LoadingState } from "#components/LoadingState";
import { PageHeader } from "#components/PageHeader";
import { ProTag } from "#components/ProTag";
import { ProWall } from "#components/ProWall";
import { LockedBooksStrings } from "#lib/account-text";

import { gradientOf } from "../cover";
import { useBooksPreview } from "../hooks";
import type { BookPreview } from "../types";

/** Quantos livros de mentira a estante bloqueada desenha, no máximo (o resto cabe na contagem do texto). */
const MAX_SKELETONS = 18;
/** Livros de exemplo, só para quando a prévia não pôde ser lida. */
const SAMPLE_SHELF: BookPreview[] = (["blue", "teal", "violet", "rose", "amber", "emerald"] as const).map(
  (coverColor) => ({ coverColor, kind: "book" }),
);

/** Um livro de mentira: a capa na cor do livro real e linhas de texto cinzas. Nenhum dado verdadeiro. */
function SkeletonBook({ color }: { color: BookPreview["coverColor"] }) {
  return (
    <div className="space-y-4 text-center">
      <div
        className={`mx-auto aspect-[3/4] w-full max-w-44 rounded-l-sm rounded-r-md bg-linear-to-br shadow-[3px_6px_16px_rgb(0_0_0/0.4)] ${gradientOf(color)}`}
      >
        <div className="space-y-2 p-4">
          <Skeleton className="h-2 w-1/3 bg-white/30" />
          <Skeleton className="h-3 w-4/5 bg-white/40" />
          <Skeleton className="h-3 w-3/5 bg-white/40" />
        </div>
      </div>

      <div className="space-y-2">
        <Skeleton className="mx-auto h-3 w-3/4" />
        <Skeleton className="mx-auto h-2.5 w-1/2" />
      </div>
    </div>
  );
}

/**
 * Livros num plano que não os inclui (teste grátis ou vencido): a estante do usuário aparece **desfocada**, com um
 * livro de mentira para cada livro dele (mesma cor e mesma quantidade, sem título nem conteúdo, que nem chegam à
 * tela), e a parede do Pro por cima. Tirar o desfoque não revela nada, e o usuário vê que os livros continuam
 * guardados. Enquanto lê a prévia mostra o carregamento (sem desenhar uma estante que não é a dele).
 */
export function LockedBooks() {
  const navigate = useNavigate();
  const preview = useBooksPreview(true);

  if (preview.isPending) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <LoadingState message="Carregando" />
      </div>
    );
  }

  const known = preview.data !== undefined;
  const count = preview.data?.length ?? 0;
  const shelf = (known ? preview.data : SAMPLE_SHELF).slice(0, MAX_SKELETONS);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Livros"
        command="library --books"
        description={LockedBooksStrings.description}
        tag={<ProTag />}
      />

      <ProWall
        title={LockedBooksStrings.title(count)}
        message={LockedBooksStrings.message(count)}
        backdrop={
          <div
            data-testid="locked-shelf"
            className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-8 gap-y-12"
          >
            {shelf.map((book, index) => (
              <SkeletonBook key={index} color={book.coverColor} />
            ))}
          </div>
        }
        actions={
          <Button variant="ghost" onClick={() => void navigate("/library")}>
            {LockedBooksStrings.toLibrary}
          </Button>
        }
      />
    </div>
  );
}
