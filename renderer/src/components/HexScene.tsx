import { useEffect, useRef, type RefObject } from "react";

import { cn } from "#lib/utils";

interface HexSceneProps {
  /** O espaço da tela onde o logo 3D fica (ele acompanha a posição e a altura desse elemento). */
  anchor?: RefObject<HTMLElement | null>;
  /**
   * `true` deixa só a colmeia, sem o logo, e a cena passa a ter o tamanho do espaço onde está (um cartão ou uma
   * página), em vez da janela inteira, e a colmeia segue a cor de destaque do app. É o fundo dos lugares exclusivos
   * de quem é Pro. Para não distorcer o desenho (um canvas muito largo e baixo estica a perspectiva), dê ao canvas
   * a proporção 16:9 da tela do site (`aspect-video`) e deixe o contêiner cortar o que passar: o hexágono fica do
   * mesmo tamanho e com o mesmo formato do site.
   */
  backdrop?: boolean;
  /** Só no `backdrop`: tamanho dos hexágonos em relação ao do site (1 = igual, 0,7 = 30% menores). */
  cellScale?: number;
  className?: string;
}

/**
 * Fundo 3D da marca: o logo do HomeLab (três hexágonos) sobre um campo de colmeia animado, o mesmo da
 * página do site. Decorativo: sem WebGL (ou em testes) não desenha nada e a tela segue funcionando.
 * O three.js só é carregado quando o componente aparece (import dinâmico).
 */
export function HexScene({ anchor, backdrop = false, cellScale, className }: HexSceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    let dispose: (() => void) | undefined;
    let cancelled = false;

    if (element) {
      void import("./hex-scene-three")
        .then(({ createHexScene }) => {
          if (cancelled) return;
          dispose = createHexScene(
            element,
            backdrop ? { logo: false, fit: "canvas", cellScale } : { anchor: anchor?.current },
          );
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [anchor, backdrop, cellScale]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-testid="hex-scene"
      data-cell-scale={backdrop ? (cellScale ?? 1) : undefined}
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
}
