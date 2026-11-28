import { createHexScene } from "../components/hex-scene-three";

/**
 * Cena 3D da página que o navegador mostra ao fim do login (a mesma da tela de login do app). Vira o arquivo
 * `dist/account/login-scene.js` (`npm run build:login-scene`), servido pelo servidor local do login.
 * O tema segue o do sistema; sem WebGL a página mantém o logo desenhado em SVG.
 */
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const syncTheme = () => document.documentElement.classList.toggle("dark", dark.matches);

syncTheme();
dark.addEventListener("change", syncTheme);

const canvas = document.getElementById("bg") as HTMLCanvasElement | null;
const anchor = document.getElementById("logo-space");
const probe = document.createElement("canvas");
const hasWebGL = Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));

if (canvas && hasWebGL) {
  createHexScene(canvas, { anchor });
  document.documentElement.classList.add("gl");
}
