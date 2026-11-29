import type { ReactNode } from 'react';

import { cn } from '#lib/utils';

interface CardLockProps {
  /** O cartão que fica desfocado e fora do alcance. */
  children: ReactNode;
  /** O aviso por cima do cartão (título, dica e um botão). Sem ele (`null`), o cartão aparece normal. */
  overlay: ReactNode | null;
  className?: string;
}

/**
 * A mesma ideia da parede do Pro (`ProWall`), mas para **um cartão**: enquanto há `overlay`, o cartão fica
 * desfocado e sem clique (`inert`, nem o teclado alcança) e o aviso aparece centralizado por cima. Sem
 * `overlay`, não muda nada.
 */
export function CardLock({ children, overlay, className }: CardLockProps) {
  const locked = overlay !== null && overlay !== undefined && overlay !== false;

  return (
    <div className={cn('relative h-full', className)}>
      <div
        inert={locked}
        aria-hidden={locked || undefined}
        data-testid={locked ? 'card-lock-backdrop' : undefined}
        className={cn(
          'h-full transition-[filter,opacity] duration-200',
          locked && 'pointer-events-none opacity-70 blur-[5px] select-none',
        )}
      >
        {children}
      </div>

      {locked && (
        <div
          data-testid="card-lock"
          className="absolute inset-0 flex animate-enter-fade flex-col items-center justify-center gap-1.5 p-4 text-center"
        >
          {overlay}
        </div>
      )}
    </div>
  );
}
