import { ExternalLink } from '#components/ExternalLink';
import { FalgrinMark } from '#components/FalgrinMark';
import { cn } from '#lib/utils';

export const FALGRIN_URL = 'https://falgrin.com.br/';

/**
 * Assinatura "powered by Falgrin" (marca + nome, com link para o site). Fica no rodapé das
 * Configurações; o texto "powered by" é o mesmo nos dois idiomas, por ser parte da assinatura.
 */
export function PoweredBy({ className }: { className?: string }) {
  return (
    <ExternalLink
      bare
      href={FALGRIN_URL}
      className={cn(
        'flex items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground',
        className,
      )}
    >
      <span>powered by</span>{' '}
      <FalgrinMark className="h-4" />{' '}
      <span className="font-semibold tracking-[0.2em] text-foreground uppercase">Falgrin</span>
    </ExternalLink>
  );
}
