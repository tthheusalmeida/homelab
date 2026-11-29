/**
 * Página que o navegador mostra quando o login termina (`/callback` do servidor local). Mesma identidade da
 * tela de login do app, com "Pronto!" no lugar do "Bem-vindo!": o fundo de colmeia e o logo em 3D (a cena
 * `login-scene.js`, servida pelo mesmo servidor local), o nome, um cartão enxuto e o tema claro/escuro do
 * sistema. Sem WebGL (ou sem o arquivo da cena) fica o logo desenhado em SVG. Nenhum recurso externo.
 */

/** O servidor local só carrega o que ele mesmo serve. */
export const LOGIN_PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'";

const HEX = 'M24 8.9L29.72 12.2V18.8L24 22.1L18.28 18.8V12.2Z';

/** Os três hexágonos do logo (mesmas cores do ícone): dois claros e o ciano embaixo à esquerda. */
const LOGO =
  '<svg class="logo" viewBox="9 7 30 30" aria-hidden="true">' +
  `<path class="light" d="${HEX}"/>` +
  `<path class="light" d="${HEX}" transform="translate(7.4 12.9)"/>` +
  `<path class="cyan" d="${HEX}" transform="translate(-7.4 12.9)"/>` +
  '</svg>';

const STYLE = `
:root{color-scheme:light dark;--bg:#f4f5f7;--card:rgba(255,255,255,.85);--fg:#1c1d20;--muted:#5d6570;--edge:rgba(0,0,0,.1);--light:#bfe6f5;--lightEdge:#8e99a6}
@media(prefers-color-scheme:dark){:root{--bg:#0b0c0e;--card:rgba(24,26,30,.85);--fg:#ecedee;--muted:#98a1ad;--edge:rgba(255,255,255,.1);--light:#e0f2fe;--lightEdge:#9aa5b1}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;
font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);
background:var(--bg)}
.brand{display:flex;flex-direction:column;align-items:center;gap:4px;user-select:none}
#bg{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.brand,.card{position:relative}
.brand{animation:rise .5s ease-out both}
.card{animation:rise .5s .1s ease-out both}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.brand,.card{animation:none}}
#logo-space{width:115px;height:115px;display:flex;align-items:center;justify-content:center}
.gl .logo{opacity:0}
.logo{width:100%;height:100%;overflow:visible}
.logo path{stroke-width:.5;stroke-linejoin:round}
.logo .light{fill:var(--light);stroke:var(--lightEdge)}
.logo .cyan{fill:#22d3ee;stroke:#0e7490}
.name{font-size:30px;font-weight:600;letter-spacing:-.02em}
.card{min-width:320px;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:6px;
padding:24px 36px;text-align:center;background:var(--card);border-radius:14px;box-shadow:0 0 0 1px var(--edge),0 8px 30px rgba(0,0,0,.12);backdrop-filter:blur(8px)}
h1{margin:0;font-size:18px;font-weight:600}
p{margin:0;font-size:14px;line-height:1.5;color:var(--muted)}
`;

export const LOGIN_DONE_PAGE =
  '<!doctype html><html lang="pt-BR"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>HomeLab</title>' +
  `<style>${STYLE}</style><body>` +
  '<canvas id="bg" aria-hidden="true"></canvas>' +
  `<div class="brand"><div id="logo-space">${LOGO}</div><span class="name">HomeLab</span></div>` +
  '<main class="card"><h1>Pronto!</h1><p>Você já pode fechar esta aba e voltar ao HomeLab.</p></main>' +
  '<script src="/login-scene.js"></script></body></html>';
