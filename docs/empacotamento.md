# Empacotamento e release

O instalador é gerado pelo `electron-builder` (config em `electron-builder.yml`). Windows x64 (NSIS), **sem assinatura de código** (o SmartScreen avisa). A atualização dentro do app (baixar o instalador do Release e aplicar) está em `atualizacoes.md`. O Linux sai como **AppImage** (um arquivo que roda direto, ver abaixo); não há build para macOS.

## Comandos
- `npm run icons`: gera `build/icon.png` e `build/icon.ico` (16 a 256 px) a partir de `build/icon.svg` (ícone escolhido: colmeia, fundo circular).
- `npm run dist:dir`: build + app desempacotado em `release/win-unpacked` (rápido; serve para testar).
- `npm run dist:win` (e `npm run dist`): build + instalador `release/Zettel-Setup-<versão>.exe`.
- `npm run dist:linux` (AppImage, **nada embutido**: ffmpeg e yt-dlp são baixados pelo app para `userData/bin/linux-x64`). Cada um é gerado no **próprio sistema**; na CI, cada um roda no seu runner.
- `npx playwright test e2e/packaged.spec.ts`: abre o `Zettel.exe` desempacotado (usuário novo) e confere o Whisper embutido. É pulado se `release/win-unpacked` não existir.

## O que entra
- `dist/` (main e preload), `dist-renderer/` (as duas janelas) e `package.json`, dentro do `app.asar`. As dependências do renderer (React, Vite, Tailwind…) são `devDependencies` e **não** entram: só as do main (`@google/genai`, Nest, axios, rxjs, uuidv7, yaml…).
- **Fora do `app.asar` (`asarUnpack`):** o motor de leitura de páginas escaneadas (`tesseract.js` e `tesseract.js-core`, mais as bibliotecas que o worker carrega: `bmp-js`, `idb-keyval`, `is-url`, `regenerator-runtime`, `wasm-feature-detect`, `zlibjs`). Um worker não roda de dentro do `.asar`; `tesseract-engine.ts` troca `app.asar` por `app.asar.unpacked` ao apontar o worker e o núcleo WASM. Se o `tesseract.js` ganhar dependência nova que o worker carregue, ela entra nessa lista. O `@napi-rs/canvas` (desenha a página para o reconhecimento) é binário nativo e o `electron-builder` já o desempacota sozinho.
- `resources/bin/<plataforma>-<arch>/` vai para `<instalação>/resources/bin/<plataforma>-<arch>` (`extraResources`; **no Windows instalado o app usa uma cópia em `userData/bin`**, feita por `seedBinDir` só do que falta ou mudou de tamanho, para a atualização não refazer o que já foi instalado dentro de `win:`, **fora do asar**, porque é executado): cada instalador leva só os binários do seu sistema. No Windows entram `whisper-cli.exe`, as DLLs de CPU e o `ffmpeg.exe`. **Não entram** os modelos (`*.bin`) nem o pacote CUDA (`cublas*`, `cudart*`, `nvblas*`, `nvrtc*`, `ggml-cuda.dll`): o instalador NSIS não passa de ~2 GB, então o assistente de instalação do app baixa esses itens depois. Como obter os binários: `resources/bin/README.md`.
- **ffmpeg:** o app usa o embutido (`resolveFfmpegPath`, `src/providers/ffmpeg-binary-resolver.ts`) e, se ele não existir (desenvolvimento), o `ffmpeg` do PATH.
- `resources/bin` não é versionado. Antes de `npm run dist`, ele precisa estar preenchido (a CI baixa o pacote `bin-v1`, ver abaixo). Para **desenvolver**, não é preciso copiar nada à mão: o app baixa o pacote sozinho quando faltar (ver `componentes.md`); `npm run bin:fetch` faz o mesmo pela linha de comando.
- O bloco `publish` do `electron-builder.yml` aponta para o repositório dos Releases: gera `latest.yml`/`latest-linux.yml` e os `.blockmap` (lidos pelo atualizador do app). Nunca publica sozinho (`--publish never`).

## Caminhos
- `resolveResourcesDir` (`src/main/paths.ts`): empacotado usa `process.resourcesPath`; em desenvolvimento, `resources/` do projeto. O padrão do Whisper em Configurações é `<resources>/bin/<plataforma>-<arch>`.
- Dados do usuário (`userData`): `%APPDATA%\Zettel` (fixo no código, igual em dev e instalado; antes da 0.3.0 era `%APPDATA%\homelab-desktop`, ver `migracoes.md`). `HOMELAB_USER_DATA_DIR` troca a pasta. Bibliotecas e jobs ficam nas pastas escolhidas em Configurações (padrão em Documentos\Zettel).
- Desinstalar **não apaga** `userData` nem os dados do usuário (`deleteAppDataOnUninstall: false`).

## Identidade
`appId: homelab`, nome `Zettel`, instalador por usuário (sem administrador), com escolha da pasta de instalação.

## Tamanho
O instalador fica pequeno de propósito (app + Whisper em CPU + ffmpeg). Os itens grandes (modelos do Whisper e o pacote CUDA, ~1 GB) são baixados pelo app. Até o assistente de instalação existir, um instalador novo não traz modelo: o job de vídeo avisa "Modelo Whisper não encontrado".

## Release automático (CI)
`.github/workflows/release.yml` roda a cada push na `main`: se houver `feat`, `fix` ou quebra desde a última tag `vX.Y.Z`, calcula a versão (`scripts/release/`), gera o changelog, builda o instalador do Windows e o AppImage do Linux e publica o Release com tudo anexado (`.exe`, `.blockmap`, `latest.yml`, `.AppImage`, `latest-linux.yml`). Os outros tipos de commit esperam o próximo release e entram no changelog dele. Regra de versão: `versionamento.md`.
- A versão é injetada só no build (`npm version --no-git-tag-version`); nada é commitado de volta na `main`. O changelog fica nas notas do Release.
- **Binários do Windows na CI:** `resources/bin` não é versionado, então o build baixa o pacote `win32-x64.zip` do Release `bin-v1` (`scripts/bin-fetch.mjs`, SHA-256 fixado em `scripts/windows-bin.json`). O zip não leva modelos nem CUDA. Para gerar ou trocar o pacote: `npm run bin:pack` (usa o seu `resources/bin/win32-x64`) e siga o que ele imprime.
- Ver o release que sairia agora: `node scripts/release/plan.mjs`.

## Configuração do GitHub (já feita)
Para recriar o repositório em outro lugar: publicar o pacote `bin-v1` (pré-lançamento com o `win32-x64.zip` de `npm run bin:pack`, o mesmo arquivo do SHA-256 em `scripts/windows-bin.json`); **Settings > Actions > General > Workflow permissions** em "Read and write permissions"; proteção da `main` exigindo pull request e os checks `Commits e título` e `Lint, tipos e testes`, sem push direto nem force push; só *squash* e/ou *rebase* nos pull requests; repositório **público** (o app e a CI baixam sem token). Conferir com Actions > release > Run workflow (`dry_run` ligado).

## Rodar no Linux
Baixe o `Zettel-<versão>.AppImage` do Release, marque como executável (`chmod +x Zettel-*.AppImage`) e execute (`./Zettel-*.AppImage`) ou dê duplo clique. Não instala nada e não pede senha; para remover, apague o arquivo. Se não abrir: em distribuições recentes pode faltar o FUSE 2 (`sudo apt install libfuse2`, ou `libfuse2t64` no Ubuntu 24.04), e o sandbox do Chromium pode ser bloqueado pelo AppArmor (rode com `--no-sandbox`). Ffmpeg, yt-dlp e Whisper são baixados pelo assistente do app para `userData/bin/linux-x64`, porque o AppImage é somente leitura. Não atualiza sozinho (o app avisa e abre o Release).

## Licença e avisos de terceiros
- O código está sob a **PolyForm Strict 1.0.0** (`LICENSE`): visível, mas só leitura e uso não comercial. O instalador leva o `LICENSE` (como `LICENSE.txt`) e o `THIRD_PARTY_NOTICES.md` ao lado do executável (`extraResources` em `electron-builder.yml`).
- `THIRD_PARTY_NOTICES.md` é **gerado a cada build** (`npm run dist:*` roda `npm run notices` antes do `electron-builder`; `scripts/third-party-notices.mjs`) a partir das dependências do processo principal e dos pacotes que o front importa, com a licença de cada um. Não é versionado: nada para atualizar à mão. Em todo pull request a CI roda `npm run notices -- --check`, que **falha** se entrar dependência com GPL/AGPL/SSPL, sem licença ou `UNLICENSED`.%APPDATA%Zettel` (fixo no código, igual em dev e instalado; antes da 0.3.0 era `%APPDATA%homelab-desktop`, ver `migracoes.md`). `HOMELAB_USER_DATA_DIR` troca a pasta. Bibliotecas e jobs ficam nas pastas escolhidas em Configurações (padrão em Documentos\HomeLab).
- Desinstalar **não apaga** `userData` nem os dados do usuário (`deleteAppDataOnUninstall: false`).

## Identidade
`appId: homelab`, nome `Zettel`, instalador por usuário (sem administrador), com escolha da pasta de instalação.

## Tamanho
O instalador fica pequeno de propósito (app + Whisper em CPU + ffmpeg). Os itens grandes (modelos do Whisper e o pacote CUDA, ~1 GB) são baixados pelo app. Até o assistente de instalação existir, um instalador novo não traz modelo: o job de vídeo avisa "Modelo Whisper não encontrado".

## Release automático (CI)
`.github/workflows/release.yml` roda a cada push na `main`: se houver `feat`, `fix` ou quebra desde a última tag `vX.Y.Z`, calcula a versão (`scripts/release/`), gera o changelog, builda o instalador do Windows e o AppImage do Linux e publica o Release com tudo anexado (`.exe`, `.blockmap`, `latest.yml`, `.AppImage`, `latest-linux.yml`). Os outros tipos de commit esperam o próximo release e entram no changelog dele. Regra de versão: `versionamento.md`.
- A versão é injetada só no build (`npm version --no-git-tag-version`); nada é commitado de volta na `main`. O changelog fica nas notas do Release.
- **Binários do Windows na CI:** `resources/bin` não é versionado, então o build baixa o pacote `win32-x64.zip` do Release `bin-v1` (`scripts/bin-fetch.mjs`, SHA-256 fixado em `scripts/windows-bin.json`). O zip não leva modelos nem CUDA. Para gerar ou trocar o pacote: `npm run bin:pack` (usa o seu `resources/bin/win32-x64`) e siga o que ele imprime.
- Ver o release que sairia agora: `node scripts/release/plan.mjs`.

## Configuração do GitHub (já feita)
Para recriar o repositório em outro lugar: publicar o pacote `bin-v1` (pré-lançamento com o `win32-x64.zip` de `npm run bin:pack`, o mesmo arquivo do SHA-256 em `scripts/windows-bin.json`); **Settings > Actions > General > Workflow permissions** em "Read and write permissions"; proteção da `main` exigindo pull request e os checks `Commits e título` e `Lint, tipos e testes`, sem push direto nem force push; só *squash* e/ou *rebase* nos pull requests; repositório **público** (o app e a CI baixam sem token). Conferir com Actions > release > Run workflow (`dry_run` ligado).

## Rodar no Linux
Baixe o `Zettel-<versão>.AppImage` do Release, marque como executável (`chmod +x Zettel-*.AppImage`) e execute (`./Zettel-*.AppImage`) ou dê duplo clique. Não instala nada e não pede senha; para remover, apague o arquivo. Se não abrir: em distribuições recentes pode faltar o FUSE 2 (`sudo apt install libfuse2`, ou `libfuse2t64` no Ubuntu 24.04), e o sandbox do Chromium pode ser bloqueado pelo AppArmor (rode com `--no-sandbox`). Ffmpeg, yt-dlp e Whisper são baixados pelo assistente do app para `userData/bin/linux-x64`, porque o AppImage é somente leitura. Não atualiza sozinho (o app avisa e abre o Release).

## Licença e avisos de terceiros
- O código está sob a **PolyForm Strict 1.0.0** (`LICENSE`): visível, mas só leitura e uso não comercial. O instalador leva o `LICENSE` (como `LICENSE.txt`) e o `THIRD_PARTY_NOTICES.md` ao lado do executável (`extraResources` em `electron-builder.yml`).
- `THIRD_PARTY_NOTICES.md` é **gerado a cada build** (`npm run dist:*` roda `npm run notices` antes do `electron-builder`; `scripts/third-party-notices.mjs`) a partir das dependências do processo principal e dos pacotes que o front importa, com a licença de cada um. Não é versionado: nada para atualizar à mão. Em todo pull request a CI roda `npm run notices -- --check`, que **falha** se entrar dependência com GPL/AGPL/SSPL, sem licença ou `UNLICENSED`.
