import { cn } from "#lib/utils";

/** Quanto o escurecimento chega a cada borda: `strong` deixa o fundo bem mais preto. */
const STRENGTH = {
  normal: "[background:radial-gradient(ellipse_at_75%_50%,transparent_15%,rgb(0_0_0/0.7)_100%)]",
  strong: "[background:radial-gradient(ellipse_at_75%_50%,transparent_5%,rgb(0_0_0/0.9)_85%)]",
} as const;

/**
 * Escurece as bordas de um fundo 3D de colmeia (`HexScene`), só no tema escuro: a colmeia aparece de dentro de um
 * fundo bem preto, como na do site, e o texto por cima fica legível. Vai logo depois do `HexScene`, atrás do
 * conteúdo (`-z-10`, dentro de um contêiner `isolate`).
 */
export function HexVignette({
  strength = "normal",
  className,
}: {
  strength?: keyof typeof STRENGTH;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="hex-vignette"
      data-strength={strength}
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 hidden dark:block",
        STRENGTH[strength],
        className,
      )}
    />
  );
}
