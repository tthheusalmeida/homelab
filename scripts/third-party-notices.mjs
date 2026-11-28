#!/usr/bin/env node
/**
 * Gera THIRD_PARTY_NOTICES.md: a lista de tudo de terceiros que viaja dentro do app, com versão, licença e o texto
 * de licença de cada pacote. Entram (1) as `dependencies` (processo principal) e (2) os pacotes que o front importa
 * (o Vite junta no bundle, mesmo estando em `devDependencies`), com as dependências de cada um.
 * Uso: `npm run notices` (o `dist:*` já roda antes de empacotar, então o instalador sempre leva a lista certa).
 * `npm run notices -- --check` também falha se aparecer uma dependência com licença que não podemos levar no app
 * (GPL/AGPL/SSPL sem exceção, sem licença ou "UNLICENSED"); a CI roda isso em todo pull request.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const nm = path.join(root, "node_modules");

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}
/** Acha a pasta do pacote, subindo as node_modules aninhadas até a raiz. */
function locate(name, from) {
  let dir = from;
  while (dir.startsWith(root)) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const flat = path.join(nm, name);
  return fs.existsSync(path.join(flat, "package.json")) ? flat : null;
}

// 1) pacotes que o front importa
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== "node_modules") walk(full, out); }
    else if (/\.(ts|tsx|css|mts)$/.test(entry.name) && !/\.test\.|\.spec\./.test(entry.name)) out.push(full);
  }
  return out;
}
const roots = new Set(Object.keys(pkg.dependencies || {}));
const spec = /(?:from\s+|import\s+|@import\s+(?:url\()?['"]?|require\()\s*['"]([^'"]+)['"]/g;
for (const file of walk(path.join(root, "renderer", "src"))) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(spec)) {
    const s = m[1];
    if (s.startsWith(".") || s.startsWith("#") || s.startsWith("node:") || s.startsWith("/")) continue;
    const name = s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0];
    if (name && fs.existsSync(path.join(nm, name, "package.json"))) roots.add(name);
  }
}

// 2) fecho das dependências
const seen = new Map();
function visit(name, from) {
  const dir = locate(name, from);
  if (!dir) return;
  const meta = readJson(path.join(dir, "package.json"));
  if (!meta) return;
  const key = meta.name + "@" + meta.version;
  if (seen.has(key)) return;
  seen.set(key, { dir, meta });
  for (const dep of Object.keys(meta.dependencies || {})) visit(dep, dir);
  for (const dep of Object.keys(meta.optionalDependencies || {})) {
    // só o que existe nesta máquina (os binários nativos de outras plataformas não são instalados)
    visit(dep, dir);
  }
}
for (const name of roots) visit(name, root);

function licenseOf(meta) {
  const l = meta.license ?? (Array.isArray(meta.licenses) ? meta.licenses.map((x) => x.type).join(" OR ") : undefined);
  if (!l) return "SEE LICENSE";
  return typeof l === "string" ? l : l.type ?? "SEE LICENSE";
}
function licenseText(dir) {
  const names = fs.readdirSync(dir).filter((f) => /^(licen[sc]e|copying|notice)(\.|$)/i.test(f) && fs.statSync(path.join(dir, f)).isFile());
  names.sort((a, b) => (/^licen/i.test(a) ? 0 : 1) - (/^licen/i.test(b) ? 0 : 1));
  const f = names[0];
  return f ? fs.readFileSync(path.join(dir, f), "utf8").replace(/\r\n/g, "\n").trim() : "";
}
function repoOf(meta) {
  const r = meta.repository;
  const url = typeof r === "string" ? r : r?.url;
  return (url || meta.homepage || "").replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://").replace(/^ssh:\/\/git@github.com/, "https://github.com");
}

const list = [...seen.values()].sort((a, b) => a.meta.name.localeCompare(b.meta.name));

// Licenças que exigem decisão humana antes de entrar no app
const BLOCKED = /(^|[^L])GPL|AGPL|SSPL|BUSL|UNLICENSED|UNKNOWN|SEE LICENSE/i;
// "MIT OR GPL-2.0": basta uma alternativa liberada para valer
const isBlocked = (expr) => expr.replace(/[()]/g, "").split(/s+ORs+/i).every((part) => BLOCKED.test(part));
const blocked = list.filter(({ meta }) => isBlocked(licenseOf(meta)));
if (blocked.length) {
  const lines = blocked.map(({ meta }) => "  - " + meta.name + "@" + meta.version + " (" + licenseOf(meta) + ")");
  console.error(["Licença que precisa de revisão:", ...lines].join("\n"));
  if (process.argv.includes("--check")) process.exit(1);
}
const own = pkg.name;
let out = `# Avisos de terceiros

O HomeLab (${own}) é distribuído sob a licença PolyForm Strict 1.0.0 (arquivo \`LICENSE\`). Este arquivo lista o que é de **terceiros**
e viaja com o app, cada item com a **licença própria**. Gerado por \`npm run notices\`; não edite à mão.

## Programas incluídos ou baixados pelo app

| Programa | Uso | Licença |
|---|---|---|
| Electron e Chromium | janela e interface do app | MIT (Electron) e licenças do Chromium; a lista completa vem no arquivo \`LICENSES.chromium.html\` do instalador |
| whisper.cpp | transcrição, no computador do usuário | MIT |
| ffmpeg | processamento de áudio | LGPL/GPL, conforme a compilação baixada (licença junto do programa) |
| yt-dlp | download de vídeos (opcional, baixado pelo usuário) | The Unlicense |
| Pacote CUDA (cuBLAS e CUDA Runtime) | aceleração por placa de vídeo (opcional, baixado pelo usuário) | NVIDIA CUDA Toolkit EULA; não é redistribuído por nós |
| Modelos do Whisper (ggml) | transcrição | MIT |
| Ollama | IA local; é instalado pelo usuário, não vem no app | MIT |
| Serviços de IA (Google Gemini, Anthropic Claude, Groq) | chamados pela internet com a chave do usuário | termos de cada empresa; as marcas são delas |

## Pacotes npm (${list.length})

| Pacote | Versão | Licença |
|---|---|---|
`;
for (const { meta } of list) out += `| ${meta.name} | ${meta.version} | ${licenseOf(meta).replace(/\|/g, "/")} |\n`;
out += `\n## Textos de licença\n`;
for (const { dir, meta } of list) {
  const text = licenseText(dir);
  const repo = repoOf(meta);
  out += `\n### ${meta.name} ${meta.version}\n\n- Licença: ${licenseOf(meta)}${repo ? `\n- Origem: ${repo}` : ""}\n`;
  out += text ? `\n\`\`\`text\n${text.replace(/```/g, "'''")}\n\`\`\`\n` : "\n(Sem arquivo de licença no pacote; vale a licença indicada acima.)\n";
}
fs.writeFileSync(path.join(root, "THIRD_PARTY_NOTICES.md"), out);
console.log(`THIRD_PARTY_NOTICES.md: ${list.length} pacotes`);
