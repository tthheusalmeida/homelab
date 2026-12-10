# CLAUDE.md — Desktop (homelab-desktop)

App desktop (Windows e Linux; sem macOS) do Zettel: **Electron + React + IPC**. É a raiz do projeto Electron: o front fala com o back por **IPC** (não há HTTP). A migração do front + back para o desktop está **concluída**; o projeto evolui com funcionalidades novas, sempre pelo fluxo de `docs/versionamento.md`.

- **Back:** os services do Nest 11 vivem em `src/back` (copiados do antigo `back/`). Nest é só contêiner de injeção de dependência (`createApplicationContext`): sem HTTP, sem controllers, sem `.env`, sem porta. Os handlers IPC substituíram os controllers.
- **Front:** o renderer é o próprio front em `renderer/src` (mesma estrutura de pastas: `pages/<rota>`, `components`, `ui`, `lib`, `hooks`, `app`), com IPC nos `api.ts`, sem overrides e sem `fetch`.
- `desktop/` (este repo): `main`, `preload`, `shared` (contratos IPC), `back`, handlers, settings e empacotamento.

**Independência:** o desktop **não lê mais `../back` nem `../front`**; os dois são repositórios antigos, sem manutenção. **Não os edite nem commite neles.** Mudanças de código vão só em `desktop/`.

Estado: app instalável e em uso (versão `0.1.x`). Todas as fases da migração estão concluídas (`docs/migracao.md`).

## Como consultar
**Leia `docs/` antes de abrir código.** Cada arquivo descreve em frases uma área. Abra só o que a tarefa pede.

| Arquivo | Assunto |
|---|---|
| `docs/migracao.md` | Decisões da migração (concluída), o que ficou fora do escopo e pendências técnicas |
| `docs/versionamento.md` | **SemVer, Conventional Commits, branch + merge request e validação** (regra obrigatória) |
| `docs/arquitetura.md` | Processos, estrutura de pastas, Nest como DI, padrão dos handlers (classes/SOLID), envelope de resultado, preload e segurança |
| `docs/ipc-canais.md` | Inventário dos 37 endpoints HTTP → canais IPC (nomes e payloads) |
| `docs/configuracoes.md` | Settings (substitui `.env`), providers externos e locais, segredos, binários por plataforma |
| `docs/testing.md` | Convenções de teste, mocks, roteiro manual e smoke E2E |
| `docs/identidade.md` | Identidade Colmeia: tema claro/escuro/sistema, cor de destaque configurável, componentes hexagonais |
| `docs/componentes.md` | Catálogo de componentes (Whisper, ffmpeg, CUDA, modelos), download com checksum, recomendação por hardware e assistente de instalação |
| `docs/download-de-videos.md` | Download de YouTube e outras plataformas com yt-dlp, aviso ao usuário e login por janela do app (cookies temporários) |
| `docs/atalhos.md` | Paleta de comandos (Ctrl K), atalhos "G e uma letra" e notificação do sistema quando um job termina |
| `docs/desempenho.md` | Otimizações para PCs fracos (telas sob demanda, consultas mais calmas) e o que foi deixado de fora para não perder fluidez |
| `docs/movimento.md` | Transições e animações: réguas de tempo, utilities `animate-*`, onde aplicar |
| `docs/apoio.md` | Convite para estrelar o projeto no GitHub: onde aparece, quando some e como fica salvo |
| `docs/atualizacoes.md` | Atualização do app: consulta aos Releases do GitHub, cartão na barra lateral, seção em Configurações, download com checksum e instalação |
| `docs/empacotamento.md` | Instalador Windows e AppImage Linux (`electron-builder`), release na CI, como rodar no Linux, binários, caminhos empacotados, ícone |
| `docs/transcricao.md` | Transcrição com tempo: formato `[HH:MM:SS]`, linha do tempo lateral, progresso de cada trecho, horário como link para o vídeo e ajustes em Configurações > Aparência |
| `docs/infografico.md` | Aba "Infográfico" do resumo: IA orquestradora que conta uma história (capa, seções em modelos diferentes, fechamento), 10 modelos, banco de 216 peças em colmeia, guardado em disco, baixar como PNG |
| `docs/mapa-mental.md` | Aba "Mapa mental" do resumo: gerado pela IA com prompt próprio ao abrir a aba, guardado em disco, mapa simples de reserva, desenho próprio em colmeia |
| `docs/formulas.md` | Fórmulas em LaTeX (`$...$`, `$$...$$`) no resumo, mapa mental e infográfico: regras de notação nos prompts, KaTeX no renderer, `MathText`, cuidados com `_`/`*` e barras no JSON |
| `docs/prompts.md` | Prompts personalizáveis: instruções editáveis (versões nomeadas) separadas do contrato fixo (limites, formato, segurança), onde ficam, canais e limites do texto |
| `docs/leitura-de-pdf.md` | Criar página a partir de um PDF: leitura só do texto, limites, avisos, divisão em partes, IA por parte, progresso em disco e retomada |
| `docs/migracoes.md` | Mudanças que quebram a compatibilidade com dados antigos: como o app as aplica uma vez na abertura, como acrescentar uma nova e a lista das registradas (HomeLab -> Zettel) |
| `docs/persistencia.md` | Jobs e chats em disco, pasta-raiz única para backup, exclusão de jobs, seção de Chats |
| `docs/chat-com-paginas.md` | RAG no chat: a pergunta busca nas páginas publicadas, o modelo responde com base nos trechos e a resposta traz as referências (link que abre a página na seção); busca por palavras, correção de digitação, âncoras |
| `docs/ia-padrao.md` | IA padrão (Configurações), troca temporária por sessão, o chip "IA em uso" e as camadas que decidem qual IA vale |
| `docs/adicionar-provider.md` | Como adicionar um provider de IA na nuvem (cinco passos, o que o compilador e os testes cobram, peças comuns para reaproveitar) |
| `docs/idiomas.md` | Idiomas da interface (pt e en): onde fica a escolha, padrão no primeiro uso, dicionários e `useT`, como traduzir uma tela, textos da IA e o que falta |
| `docs/regras-de-negocio.md` | Onde ficam as regras que **não mudam** (`docs/regras/back`, `docs/regras/front`) |

Regras de negócio (biblioteca, jobs, IA, vídeo) estão documentadas em `docs/regras/back/` e `docs/regras/front/` (ver `docs/regras-de-negocio.md`). Leia a regra antes de mexer em `src/back`.

## Comandos
- **Node:** o projeto usa o **Node 24**: a versão está em `.nvmrc` (24.14.0), a CI lê o mesmo arquivo (`node-version-file`) e o `engines` do `package.json` exige `>=24.14.0` (o npm avisa em outra versão); para subir de versão, mude o `.nvmrc` e o `engines`. O Electron traz o próprio Node, então isso vale só para as ferramentas (npm, Jest, Vite, build).
- `npm run dev` — compila o main e sobe: Vite do app (5173) e o Electron
- `npm start` — build completo (renderer e main) e abre o app com os arquivos estáticos (`dist-renderer`)
- `npm run build` / `build:renderer` (`:main`) / `build:main`
- `npm test` (Jest, `src/**/*.spec.ts`, inclui os testes de `src/back`) / `npm run test:watch` / `npm run test:cov`
- `npm run test:renderer` (Vitest, `renderer/**/*.test.{ts,tsx}`) / `npm run typecheck:renderer`
- `npm run test:e2e` — smoke E2E com Playwright (build + app real com `userData` temporário)
- `npm run dist:dir` / `npm run dist` — app desempacotado / instalador Windows (ver `docs/empacotamento.md`); `npm run icons` gera o `.ico`
- `npm run lint` / `npm run format`
- `npm run check:changed` — verificação local rápida: lint e testes só dos arquivos alterados ou criados (é o que o gancho `pre-push` roda); `npm run check:all` roda tudo. A suíte completa roda na CI antes do merge (ver `docs/versionamento.md`).

## Mapa do código
- `src/main/` — `index.ts` (bootstrap), `content-security-policy.ts`, `first-run.ts`, `local-state-guard.ts`, `shortcuts.ts`, `constants.ts`, `paths.ts`, `front-target.ts`, `window-options.ts`, `navigation-guard.ts`, `static-files.ts` (protocolo `app://`), `back-container.ts` (Nest como contêiner de DI), `back-services.ts` (instâncias do back para os handlers), `composition.ts`, `electron-cipher.ts`
- `src/back/` — o back dentro do desktop: `back.module.ts` (`BackModule.forRoot`), `config/back-config.ts` (`BackConfig`), `modules/{ai,chat,health,jobs,library,video}` (services, domínio, providers; testes ao lado), `utils/`, `testing/` (helper de biblioteca temporária)
- `src/storage/` — `json-file.ts` (JSON atômico com `.bak`) e `tree.ts` (cópia conferida de pastas, escaneamento, progresso)
- `src/backup/` — backup e restauração em `.zip` (`zip.ts`, `manifest.ts`, `backup.service.ts`)
- `src/preload/` — `bridge.ts` (ponte com lista de canais permitidos) e `index.ts` (`contextBridge` expõe `window.api`); empacotado com esbuild
- `renderer/` — UI do desktop, **fora do `src/`**: `src/` (o front: `app`, `pages/<rota>`, `components`, `ui`, `lib` com `ipc.ts`, `hooks`, `test` com `api-mock.ts`), `settings/` (tela de Configurações, rota `/settings`), `index.html`, `public`, `vite-aliases.mts`, `tsconfig.json`
- `vite.renderer.main.config.mts`, `vitest.renderer.config.mts`, `tsconfig.renderer.json` — build, testes e tipos do renderer (dependências próprias; instalar com `npm install`)
- `dist-renderer/` — saída do build do renderer (não versionada)
- `src/shared/` — **contratos usados por main, preload e front**: `channels.ts` (`IpcChannels`), `errors.ts` (`IpcErrorCode`, `IpcError`), `result.ts` (`IpcResult`), `contracts/` (request/response por canal), `renderer-api.ts`, `ipc-client.ts` (cliente do front)
- `src/ipc/` — `IpcHandler` (base, `routes()`), `IpcRegistrar`, `IpcErrorMapper`, `IpcMainLike`, `handlers/*.handler.ts` + `handlers/index.ts` (`createHandlers`), `testing/FakeIpcMain`
- `src/settings/` — `app-paths.ts` (raiz fixa), `library-mover.ts`, `SettingsStore`, `SecretStore` (`safeStorage`), validador, defaults, `SettingsBackConfig` (a `BackConfig` do back sobre o store e os segredos)
- `src/providers/` — serviços e definições dos providers externos (Gemini) e locais (Whisper, Ollama, ffmpeg)
- `resources/bin/<platform>-<arch>/` — binários nativos (Whisper). Não versionados.
- `e2e/` + `playwright.config.ts` — smoke E2E do Electron real
- `electron-builder.yml`, `build/` (ícone), `scripts/build-icons.mjs` — empacotamento
- `docs/` — documentação

## Princípios de código (OBRIGATÓRIO)
Uma feature deve **estender** o que já existe, não espalhar edições. Se entregar algo exige mexer em muitos arquivos parecidos, o desenho está errado: melhore-o na mesma entrega.
- **Extrair antes de copiar:** antes de duplicar um arquivo ou bloco parecido (um provider, um handler, um formulário), procure a peça comum e extraia-a; o novo só traz o que é específico dele. Duplicação que já existe e a feature toca vira refatoração na mesma entrega (commit `refactor:` separado do `feat:`).
- **SOLID e clean code:** uma responsabilidade por classe e arquivo (SRP); abrir para extensão sem editar o que funciona (OCP: provider, handler e perfil novos entram por **registro**, não por `if`/`switch` por nome); depender de interfaces injetadas, não de classes concretas (DIP, ex.: `AIService` recebe `AIProvider[]`); nomes que dizem a intenção, funções curtas, sem número ou string mágicos.
- **Registro único e tipado:** uma lista de ids (`as const`) é a fonte da verdade e `Record<Id, ...>` obriga cada id a ter a sua entrada: esquecer um passo **não compila**. Nada de mapas por nome espalhados pelas telas.
- **Poucos arquivos por feature:** meta de um provider, tela ou canal novo é tocar só o arquivo novo, uma linha de registro e os testes. Ao implementar, conte os arquivos alterados; se passar disso sem motivo, pare e refatore.
- **Refatore ao longo do tempo:** deixe o código melhor do que encontrou, em passos pequenos e com a suíte verde, sem mudar comportamento (testes existentes passam sem edição). Mudança de estrutura e de comportamento ficam em commits diferentes.

## Convenções
- Textos de interface e mensagens de erro em **português**; código e commits em inglês.
- **Ferramentas internas são transparentes ao usuário:** nenhum texto da interface, mensagem de erro ou resultado de teste cita ffmpeg, Whisper, yt-dlp, CUDA ou nome de modelo; use "Transcrição", "Processamento de áudio", "Download de vídeos" e as opções de qualidade. Só serviços de terceiros configurados pelo usuário (Gemini, Ollama) aparecem pelo nome.
- **Commits em Conventional Commits** (`feat:`, `fix:`, `docs:`, `build:`, `refactor:`, `test:`, `chore:`... em inglês) e versão em **SemVer**; ver a seção abaixo.
- **Handlers IPC são classes** (`extends IpcHandler`), uma por domínio, com dependências injetadas (SOLID, clean code). Detalhes em `docs/arquitetura.md`.
- **Nada repetido em string solta**: nomes de canal, códigos de erro e mensagens ficam em constantes (`shared/channels.ts`, `shared/errors.ts`). Handler e front importam as mesmas constantes.
- **Sem `.env`**: caminhos, URLs e chaves vêm de `SettingsStore`/`SecretStore`, configurados pela tela de Configurações. Não existe mais `.env` nem importação dele. Nenhum caminho fixo no código. Segredos cifrados com `safeStorage`.
- Providers separados: **externos** (Gemini e outras IAs) e **locais** (Whisper, Ollama, ffmpeg). Ver `docs/configuracoes.md`.
- Segurança do renderer: `contextIsolation: true`, `nodeIntegration: false`; o preload expõe só métodos tipados, nunca `ipcRenderer`.
- **Não há HTTP**: o front fala com o main só por `window.api` (IPC) e o back é só contêiner de DI. Ninguém abre porta; a CSP não libera `localhost`.
- Código em `src/back` mantém a estrutura de módulos do back original (Nest com decorators) e imports relativos; o `BackConfig` é a única entrada de configuração dele (nada de `process.env`).
- Imports relativos dentro de `desktop/src` (compilação com `tsc` puro, sem reescrita de alias).
- **Fonte única de UI (OBRIGATÓRIO):** `renderer/src/ui` (primitivos) e `renderer/src/components` (baseComponentes) são a **única fonte** de componentes, em todas as telas (inclusive Configurações). **Antes de criar qualquer coisa, procure o que já existe** (`ui/`, `components/`, `docs/identidade.md`, `docs/movimento.md`) e reutilize; se faltar uma variante, estenda o componente existente; se for novo e reaproveitável, crie em `components/` (ou `ui/`) e passe a usar nos lugares. Nada de HTML/Tailwind específico reimplementando o que um componente já faz, e as Configurações recebem as mesmas transições e o mesmo visual do app.
- **UI do desktop (`renderer/`)**: reaproveite os componentes por alias (`#ui/*`, `#components/*`, `#lib/*`, `#hooks/*`, `#shared/*`, `#test/*`); não duplique HTML/Tailwind solto. Componentes por rota ficam em `pages/<rota>/components`; a base própria em `components`, construída sobre `ui`.
- **Erro = alerta centralizado no rodapé (OBRIGATÓRIO):** falha de uma ação aparece pelo `Snackbar` (`useErrorAlert` em `hooks/use-error-alert.ts`), nunca como parágrafo ou aviso no meio do conteúdo, que empurra a tela. Modal usa só `ui/dialog` (rodapé filho direto ou `asDialogSlot`), espaço entre grupos de Configurações é `SettingsStack` (32px) e escolha de cor é `HexColorPicker`. Detalhes em `docs/identidade.md`.
- **Ações por prioridade (OBRIGATÓRIO):** primária em destaque, secundárias em contorno e terciárias/perigosas (Excluir, Remover) dentro de um menu "Mais ações"; nunca Editar e Excluir lado a lado com o mesmo peso. Várias opções (ex.: baixar PNG/SVG/PDF) = um botão `ActionMenu` com rótulos curtos, nunca uma fileira de botões.
- **Cores e marca:** nada de cor de destaque fixa (`cyan-*`, `blue-*`) em componente: ação = `primary`, marca = `brand` (ver `docs/identidade.md`); carregando = `LoadingState`/`HexLoader`, status = `HexDot`. Tema e cor são configuráveis em Configurações > Aparência.
- **Barra de progresso (OBRIGATÓRIO):** todo progresso de processamento (arquivo, job, instalação, backup, atualização) usa o `ProgressBar` único de `components/` (colmeia de hexágonos pequenos e de tamanho fixo: a largura define quantos cabem); ele é sempre **determinado e começa em 0%**: sem total conhecido mostra vazio, nunca uma faixa parcial (o antigo "1/3 pulsando" foi removido). Não crie barra própria para progresso.
- **Movimento:** o que entra ou sai da tela anima (`animate-enter`, `animate-exit-down`, collapsible); use as utilities e réguas de `docs/movimento.md`, sem keyframes soltos. `prefers-reduced-motion` já é tratado globalmente.
- Os `api.ts` do renderer falam só por `ipc.invoke(IpcChannels.x)`; nada de `fetch`, URL ou `import.meta.env`.
- Arquivos de `renderer/src` vieram do front com CRLF e sem config do prettier; **não** rodar `prettier --write` em pastas, só em arquivos novos.

## Versionamento e fluxo de mudanças (OBRIGATÓRIO)
Detalhes em `docs/versionamento.md`. Vale para toda mudança feita **depois** da adoção do SemVer:
- **Nunca commitar direto na `main`.** Crie uma **branch** a partir da `main` atualizada (`feat/<assunto>`, `fix/<assunto>`, `docs/<assunto>`, `build/<assunto>`, `chore/<assunto>`), faça os commits nela e abra um **merge request** (pull request no GitHub) para a `main`, com o título também em Conventional Commits.
- **Mensagem de commit:** `tipo(escopo opcional)!: descrição em inglês`, um assunto por commit. `feat` sobe o MINOR, `fix` o PATCH, `!` ou `BREAKING CHANGE` quebra compatibilidade (em `0.x` sobe o MINOR).
- **Validação ao subir para o GitHub:** título do MR e commits no padrão, lint, Jest, Vitest e typecheck passando. Localmente o `pre-push` testa **só o que foi alterado ou criado** (`npm run check:changed`); **tudo roda na CI antes do merge**. É automatizada: `husky` + `commitlint` (ganchos `commit-msg` e `pre-push`) e `.github/workflows/pr.yml` (ver `versionamento.md`); `npm run test:commitlint` testa a config.
- A versão sai dos commits e o release é **automático**: todo merge na `main` com `feat`, `fix` ou quebra publica tag `v<versão>` e Release com changelog, `.exe` e AppImage (`.github/workflows/release.yml`; ver `versionamento.md`). Não escolher número de versão "no olho" nem editar a versão à mão.
- Commits e branches só quando o usuário pedir; **push e abertura do MR também só quando ele pedir**.

## Regra de entrega (OBRIGATÓRIO)
- Entregas **faseadas** quando o trabalho for grande: uma etapa por vez, e **não comece a seguinte sem o "ok" do usuário**.
- Cada entrega traz: código + testes unitários + atualização de `docs/`.
- **README é a vitrine do app (OBRIGATÓRIO):** feature nova que o usuário final enxerga entra no `README.md` (seção "Recursos", em uma frase de benefício, com print em `docs/img/` quando fizer sentido); feature removida ou que mudou de comportamento sai ou é corrigida no mesmo MR. Mudança interna, de infraestrutura ou de documentação não entra. Se a feature for visual, o print deve vir do app real.
- Ao terminar, dizer que terminou **e** listar "O que testar" (passos numerados e resultado esperado) do lado do usuário.
- O que uma entrega deixar de novo vira documentação de uso em `docs/`, não arquivos de plano.

## Regras para testes (OBRIGATÓRIO)
- **Toda feature (nova ou alterada) vem com testes unitários na mesma entrega.** Sem teste, não está concluída; cubra caminho feliz, erros e casos de borda.
- Teste ao lado do arquivo (`x.ts` → `x.spec.ts`).
- **Nome de cada teste: `when <situação>, should <resultado>`.**
- Componentes do `renderer/` são testados com Vitest (`npm run test:renderer`), mockando `window.api` (`#test/api-mock`), nome `when ..., should ...`.
- Handlers são testados com `FakeIpcMain` (registrados via `IpcRegistrar`) e service mockado, sem Electron real.
- Não chamar serviços reais (rede, ffmpeg, Whisper, Gemini, Ollama) em testes: use mocks.
- Se uma mudança quebrar um teste, decida se é regressão (corrija o código) ou mudança de regra (atualize teste **e** `docs/`).
- Ao mudar comportamento, atualize o `docs/` correspondente na mesma entrega.
