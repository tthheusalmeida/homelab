import { useEffect, useRef, type RefObject } from "react";

import { cn } from "#lib/utils";

/**
 * Fundo 3D da marca: o logo do HomeLab (três hexágonos) sobre um campo de colmeia animado, o mesmo da
 * página do site. Decorativo: sem WebGL (ou em testes) não desenha nada e a tela segue funcionando.
 * O three.js só é carregado quando o componente aparece (import dinâmico).
 */
/** `anchor` é o espaço da tela onde o logo 3D fica (ele acompanha a posição e a altura desse elemento). */
export function HexScene({
  anchor,
  className,
}: {
  anchor?: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    let dispose: (() => void) | undefined;
    let cancelled = false;

    if (element) {
      void import("./hex-scene-three")
        .then(({ createHexScene }) => {
          if (cancelled) return;
          dispose = createHexScene(element, anchor?.current);
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [anchor]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
}
