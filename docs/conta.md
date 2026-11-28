# Conta e plano

O app só abre com uma conta. O login é feito **no site** (Google, no navegador do sistema) e o plano é confirmado no servidor do `homelab-web` (`/api/me`). O app guarda só o necessário para continuar logado e para trabalhar sem internet por um tempo limitado. As regras dos planos moram no servidor (`homelab-web/src/Plans.php` e `Entitlement.php`); aqui está o lado do app.

## Planos (resumo do servidor)
| Plano | Vale | Sem internet |
|---|---|---|
| Teste | 7 dias desde o primeiro login | a resposta do servidor vale 1 dia |
| Pro | assinatura ativa (+3 dias se o pagamento atrasar) | a resposta vale até 30 dias |
| Vencido | teste acabou e não há assinatura | só abre o que já existe (a resposta vale até 30 dias) |

## Fluxo de login
1. O app sobe um servidor em `127.0.0.1:<porta aleatória>` (só durante o login), gera um `state` aleatório de 256 bits e abre `<site>/entrar/?app=1&port=<porta>&state=<state>` no navegador do sistema.
2. O usuário entra com o Google no site. O site chama `/api/me` (o primeiro acesso inicia o teste) e devolve o `refresh_token` do Firebase para `http://127.0.0.1:<porta>/callback?state=…&refresh_token=…`.
3. O app confere o `state` (comparação em tempo constante) e o `Host` (`127.0.0.1:<porta>`), guarda o refresh token cifrado (`SecretStore`, `safeStorage`) e fecha o servidor. Sem retorno em 5 minutos, ou se o usuário cancelar, o servidor fecha também.
4. O app troca o refresh token por um token de acesso (`securetoken.googleapis.com`), chama `/api/me` e **confere a assinatura Ed25519** da resposta com a chave pública embutida. Só a parte assinada vale (e-mail, plano, permissões, datas, validade); o resto do corpo é ignorado.

> Exceção à regra "ninguém abre porta" (`arquitetura.md`): o servidor do login escuta só em `127.0.0.1`, vive durante o login e não serve nada além do `/callback`. A CSP continua sem liberar `localhost`.

## O que o app libera (`AccountState.access`)
- `full`: tudo do plano (teste ou Pro).
- `readonly`: plano vencido. O app abre o que já existe; criar, conversar e abrir livros respondem `PLAN_REQUIRED` (ver "Limites por plano").
- `locked`: só a tela de login ou de conexão. Motivos: `signed-out`, `needs-internet` (sem resposta válida do servidor), `not-configured` (a instalação não tem as chaves públicas), `terms-required` (a parte assinada traz `termsOk` ou `ageOk` falso: Termos novos ou idade pendente; "Continuar no navegador" abre o site, que pede o aceite e devolve ao app).

O app confirma o plano ao abrir (em segundo plano, mostrando a última resposta válida enquanto isso), a cada 30 minutos e no fim da validade. Sem resposta válida e sem internet, bloqueia e tenta de novo a cada minuto.

## Limites por plano (alinhados ao `homelab-web`)
As permissões vêm assinadas no `/api/me` (`Plans.php`). O `AccessPolicy` aplica por canal:

| Canal | Permissão | Teste | Pro |
|---|---|---|---|
| `jobs:create-pdf-to-summary` | `summary.create` | conta como a criação do dia | sem limite |
| `jobs:create-video-to-transcript` | `video.transcribe` | idem | sem limite |
| `jobs:create-video-to-summary` | `video.summarize` | idem | sem limite |
| `library:mind-map:generate` | `mindmap.create` | idem | sem limite |
| `library:infographic:generate` | `infographic.create` | idem | sem limite |
| `jobs:retry` | — | reserva de novo (a falha devolveu a anterior) | sem limite |
| `chat:send` | `ai.chat` | não | sim |
| `library:books:*` | `books.access` | não | sim |

**Teste = 1 criação por dia de cada uma das 5 acima** (resumo, infográfico, mapa mental, transcrição e resumo de vídeo), por 7 dias, **uma de cada vez** (nenhuma começa enquanto outra roda). O Pro não tem limite: o custo de IA é de quem usa (Ollama grátis ou a chave de cada um).

### Reserva, confirmação e devolução
A criação é uma **reserva no servidor**, não um desconto na largada:
1. Antes de rodar o canal, o app faz `POST /api/usage {feature}` e recebe um `reservation`. Enquanto há uma reserva aberta o servidor responde 409 (`job_in_progress`) a outra tentativa, então não dá para rodar dois jobs e furar o limite (o app também recusa antes de chamar o servidor).
2. Jobs (PDF, vídeo): a reserva fica aberta até o **job terminar**. `JobTracking` olha o estado do job a cada 3 s: `completed` → `POST /api/usage/complete` (a criação fica contada no dia); `failed` (inclui cancelado) ou job sumido → `POST /api/usage/release` (a criação volta ao dia e o usuário tenta de novo). Mapa mental e infográfico fecham quando a própria chamada termina (sucesso ou erro).
3. `jobs:retry` reserva outra vez, com o recurso do tipo do job, e segue o job do mesmo jeito.
4. O fechamento é gravado em `account.json` antes de ir ao servidor: sem internet na hora, é reenviado na próxima confirmação do plano. Se o app fechar no meio, o servidor expira a reserva sozinho em 2 h.

Erros: 429 `QUOTA_EXCEEDED` (já fez a de hoje), 409 `JOB_IN_PROGRESS`, 403 `PLAN_REQUIRED` (teste acabou, Termos/idade pendentes), sem internet `ACCOUNT_REQUIRED` (o teste não gera offline). O Pro nem chama o servidor. O plano vencido bloqueia todos os canais da tabela.

- `ai.tools` (Pro) ainda não está ligada a nenhum canal: o servidor a entrega, mas falta definir o que ela libera.
- O token de acesso do Firebase fica em memória por 50 minutos; o servidor recusando o token, o app pede outro uma vez antes de dar a sessão por encerrada.

## Minha conta (modal no menu lateral)
Foto e nome da conta Google (lidos do token de acesso e guardados para aparecerem sem internet), e-mail, plano, validade, criações de hoje **de cada item** ("0 de 1"; `daily.byFeature` do `/api/me`, só para mostrar), **Assinar o Pro** (`account:checkout`), **Gerenciar assinatura** (portal do Stripe), **Desistir da compra** (abre `/assinaturas/` no site; o prazo de 7 dias vem de `withdrawalUntil`), atualizar o plano e sair. Preço, valor e reembolso são do servidor e do Stripe; o app só abre o navegador. Um aviso na barra lateral, acima de Configurações (junto dos outros avisos do app), diz quando está sem conexão (usando a última confirmação, com o botão "Tentar reconectar", que confere o plano ali mesmo, sem abrir nada), o teste está acabando (2 dias ou menos) ou já acabou.

## Onde a barreira de verdade fica
A tela de login (`AccountGate`) é só visual. Quem barra é o **main**: o `AccessPolicy` roda antes de **todo** canal do IPC (`IpcRegistrar`, terceiro argumento) e, com a conta bloqueada, responde `ACCOUNT_REQUIRED`. Ficam abertos só `account:*`, `app:*`, `updates:*` e `appearance:get`. Esconder a tela não dá acesso a nada.

## Configuração (chaves públicas, nenhuma é segredo)
O app lê `account-config.json` ao lado dos binários (`resources/` no projeto, `resources` do instalador):

| Campo | O que é |
|---|---|
| `siteUrl` | site do login (`https://…`) |
| `apiUrl` | opcional; padrão `<siteUrl>/api` |
| `firebaseApiKey` | chave **web** do Firebase (pública por natureza) |
| `signingPublicKey` | chave pública Ed25519 (base64, 32 bytes) gerada por `tools/gen-signing-keys.php` do site |

- **App instalado:** só `https`, e variáveis de ambiente são **ignoradas** (ninguém redireciona o app publicado).
- **Desenvolvimento (não empacotado):** o app lê as variáveis `HOMELAB_*` do `.env.local` da raiz (só elas; o resto do arquivo é ignorado, `src/main/dev-env.ts`). As variáveis `HOMELAB_SITE_URL`, `HOMELAB_API_URL`, `HOMELAB_FIREBASE_API_KEY` e `HOMELAB_SIGNING_PUBLIC_KEY` sobrescrevem o arquivo, e `http://localhost` vale (site rodando com `tools/dev.sh`).
- **Sem login em desenvolvimento e nos testes:** `HOMELAB_ACCOUNT_BYPASS=1` (ignorado no app instalado; o teste E2E do app empacotado confere isso).
- Sem configuração válida, o app instalado fica em `not-configured`.

## Canais e eventos
`account:state`, `account:sign-in` (responde quando o login termina), `account:cancel-sign-in`, `account:sign-out`, `account:refresh`, `account:checkout`, `account:portal`, `account:subscriptions`; evento `account:changed` com o `AccountState`. Detalhes em `ipc-canais.md`.

## Código
`src/account/` (config, verificação Ed25519, clientes do Firebase e da API, login por loopback, `AccountStore`, `AccountService`, `AccessPolicy`), `src/main/account-composition.ts` (montagem), `src/ipc/handlers/account.handler.ts`, e no renderer `hooks/use-account.ts`, `components/AccountGate.tsx` e `AccountLockScreen.tsx`.

## Segurança: o que está coberto e o que não está
Coberto: assinatura conferida com chave pública (editar o arquivo de plano não vira Pro), `state` e `Host` conferidos no retorno do login, refresh token só cifrado (nunca em JSON), HTTPS obrigatório no app instalado, relógio que volta mais de 5 minutos invalida a resposta guardada, canais barrados no main.

Limites conhecidos (o código fica visível no GitHub, então dá para recompilar o app):
- Quem recompilar o app pode remover o bloqueio local. Só o que o **servidor** controla (cota diária em `/api/usage`, checkout, plano) é firme; o que roda inteiro no computador (IA com a chave do próprio usuário, Whisper, ffmpeg) não tem como ser protegido por completo.
- Reaplicar uma resposta assinada antiga com o relógio voltado estende o uso offline além da validade (limitado ao que o servidor assinou; `AccountStore.lastSeenMs` só pega quem não restaura o arquivo antigo).
- Sair da conta apaga o token no computador, mas não o revoga no Firebase.
- O instalador não é assinado (sem certificado de código): ninguém prova que um `.exe` veio daqui.

## Build e CI
`scripts/write-account-config.mjs` gera `resources/account-config.json` a partir das variáveis `HOMELAB_*` (na CI, as Variables do GitHub, em modo estrito: falta valor, o build falha). Detalhes em `empacotamento.md`.

## Ainda não feito
- Conformidade que depende de texto jurídico ou do site: aviso de direitos autorais ao importar (item 3 abaixo), identificação da empresa na tela "Sobre" (5), excluir e exportar dados (8, as rotas ainda não existem no site) e a regra de teste contra hosts de fonte (6).
- Decidir o que `ai.tools` libera.


## Conformidade (LGPD, CDC, ECA Digital): parte do app
O plano completo (site e app) está em `homelab-web`. Aqui fica só o que o app faz. Cada item entra junto da Fase 2, no cadastro e login com Firebase.

1. **Aceite dos termos.** No primeiro login o site mostra Termos e Privacidade com aceite explícito e grava `termsVersion` e `termsAcceptedAt` no usuário. A parte assinada do `/api/me` traz `termsOk` (aceitou a versão vigente). O app trata `termsOk=false` como `locked` com o motivo `terms-required`; "Continuar no navegador" abre `<site>/entrar/`, que pede o aceite. **Feito** (site e app).
2. **Idade.** Autodeclaração ("tenho mais de 18 anos") não vale. A parte assinada do `/api/me` traz `ageOk`: `true` quando a verificação não é exigida (flag do servidor desligada) ou já foi registrada (`ageVerified: { method, at }`, sem data de nascimento). O app trava com o mesmo motivo `terms-required` quando `ageOk=false` (a tela de login do site também pede a idade). **Feito**. O método de verificação é escolhido depois da orientação jurídica; o app só reage ao resultado.
3. **Importar arquivos (PDF, livros, vídeo, áudio).** Antes do primeiro import, aviso de direitos autorais (texto aprovado pelo jurídico) com link para os Termos. A versão aceita fica em `SettingsStore`; mudou a versão, o aviso volta. Vale para PDF (`leitura-de-pdf.md`) e download de vídeos (`download-de-videos.md`, que já tem aviso: reaproveitar o componente, não criar outro).
4. **Assinatura e arrependimento.** Na modal da conta, "Assinar" abre o Stripe e "Desistir da compra" abre a `/assinaturas` do site no navegador. **Feito**. O app não processa pagamento nem reembolso (o site já tem `POST /api/refund` e devolve `withdrawalUntil` no `/api/me`).
5. **Identificação.** Tela "Sobre" com razão social, CNPJ (ou CPF), endereço e e-mail, os mesmos do rodapé do site.
6. **Fontes e rede.** As fontes já são locais (`@fontsource-variable`, `renderer/src/fonts.css`): não mudar. O único host externo do app é o login (`securetoken.googleapis.com`) e a API do site. Vale uma regra de teste que barra `fonts.googleapis.com` e `fonts.gstatic.com` em `renderer/`.
7. **Telemetria.** O app não envia nada além do login e do `/api/me` e `/api/usage`. Se um dia houver telemetria, entra desligada e só liga com opt-in no primeiro uso.
8. **Dados do titular (opcional, LGPD).** Excluir a conta e exportar os dados: botão na modal da conta que chama `DELETE /api/me` e `GET /api/me/export` (rotas no site).

Testes (`when ..., should ...`): `AccessPolicy` com `termsOk=false` e com `ageOk=false`; aviso de direitos autorais que aparece uma vez por versão; teste de que `renderer/` não referencia hosts de fonte externos.

## Tela de login

A tela de login (`AccountLockScreen`) usa o mesmo fundo 3D da página do site: o logo de três hexágonos que se monta e uma colmeia animada (`HexScene`, com `three`, carregado sob demanda em `hex-scene-three.ts`). O logo acompanha o espaço reservado na tela; sem WebGL a tela funciona igual, só sem o fundo; com "reduzir movimento" a cena fica parada.

## Onde fica a conta no app

A aba que o navegador mostra ao fim do login (`login-done-page.ts`) usa a mesma identidade da tela de login, com "Pronto!" no lugar do "Bem-vindo!": o fundo de colmeia e o logo em 3D (a mesma cena, empacotada por `npm run build:login-scene` em `dist/account/login-scene.js` e servida por `GET /login-scene.js` no próprio servidor local), o nome e um cartão enxuto, no tema claro ou escuro do sistema. Por isso o servidor local fica no ar por mais 15 s depois do retorno (só para a página buscar a cena) e a política de segurança dele libera script apenas dele mesmo (`script-src 'self'`). Sem WebGL, ou sem o arquivo da cena, a página mantém o logo desenhado em SVG.

Abaixo de **Configurações**, no menu lateral, aparece a foto (num hexágono com contorno na cor da marca, como no site; sem foto, as iniciais) e o nome do usuário, com reticências se for longo. O clique abre a modal **Minha conta** (`AccountDialog`), a mesma do botão "Ver plano" do aviso na barra lateral. Ela segue o padrão das modais do app (cabeçalho com título e descrição, miolo que rola e rodapé fixo) e separa três coisas: **Perfil** (foto, nome, e-mail), **Plano** (plano, validade, avisos) e **Criações de hoje** (um hexágono por unidade da cota de cada item, cheio quando já foi feita, e "x de y"). As ações ficam no rodapé, só com ícone e tooltip: atualizar plano, gerenciar assinatura (Pro), desistir da compra (no prazo) e sair (vermelho); "Assinar", colorido e com texto, aparece à direita enquanto o plano não é o Pro. A conta não está mais nas Configurações.


## Recurso que o plano não inclui (parede do Pro)

Todo recurso que é só do Pro usa a **mesma parede**, para o usuário entender o que acontece e como liberar:
- **`ProGate`** (`components/ProGate.tsx`) veda a rota: com a permissão do plano (`books.access`, `ai.chat`; ver `lib/plan-access.ts`) mostra o recurso; sem ela mostra a parede. No `router.tsx` cada recurso entra com `proRoute(loader, nome, permissão, parede)`. É só a tela: quem barra de verdade é o `AccessPolicy` no main.
- **`ProTag`** (`components/ProTag.tsx`) é a etiqueta hexagonal "Plano Pro" no canto superior direito do cabeçalho (`PageHeader` com `tag`), em vez de uma linha de texto: avisa de longe que a tela é do Pro. As telas bloqueadas mostram o **cabeçalho de verdade** (título, comando, descrição) com a etiqueta, para o usuário ver onde está e sentir que está quase lá.
- **`ProWall`** (`components/ProWall.tsx`) é a parede: o recurso aparece **desfocado** (desenho de mentira, sem dado real, `inert` e fora do alcance do clique) e, no **centro da área de conteúdo**, um cartão com o **adesivo de coroa** do plano Pro (o mesmo do site, em `assets/stickers/`), a mensagem e "Assinar o Pro". Quem usa só informa título, mensagem, o desenho de fundo e botões extras.
- **Livros** (`LockedBooks`): o fundo é a estante do usuário com **um livro de mentira para cada livro dele, na mesma cor** (o canal `library:books:preview` devolve só cor e tipo e funciona em qualquer plano logado). Com livros: "Encontramos N livros salvos neste computador, mas Livros é um recurso do plano Pro. Você não perde nada: as suas páginas continuam na biblioteca e os livros voltam assim que você assinar." Enquanto lê a prévia mostra o carregamento (nunca uma estante que não é a dele). O diálogo "Adicionar a um livro" também explica e leva a assinar.
- **Chat com IA** (`LockedChat`): a conversa desfocada, com o cabeçalho de verdade ("Conversa"), e a mesma parede.
- Para vedar um recurso novo do Pro: dê uma permissão em `ProPermission`, crie o desenho de fundo e registre a rota com `proRoute`.

Outras mensagens:
- **Pagamento:** se o servidor responde com erro ao abrir o checkout ou o portal, a mensagem é "Não foi possível abrir o pagamento agora. Tente de novo em instantes." (e não "sem internet"); sem rede de verdade: "Sem conexão com o servidor. Confira a internet e tente de novo."
- **Cota do dia do teste:** a mensagem nomeia a criação: "Você já criou um mapa mental hoje. Assine o Pro ou espere até amanhã."; com outra em andamento: "Já há uma criação em andamento. Termine uma antes de começar outra."
- **Alerta (Snackbar) de erro:** o texto longo ganha mais tempo na tela (90 ms por caractere, de 6 s até 12 s) e o cartão é mais estreito (até 28 rem).

## Nova tarefa: cartão travado

Na tela **Nova tarefa**, cada cartão (PDF para resumo, vídeo para transcrição, vídeo para resumo) fica **desfocado e fora do alcance** (`CardLock`, `inert`) com um aviso por cima, só no teste grátis:
- **Criação em andamento:** vale para todos os cartões (o teste roda uma de cada vez). Mostra "Criação em andamento", a explicação e "Ver andamento", que leva a Em andamento.
- **Cota do dia usada:** trava só o cartão daquele tipo. Mostra a coroa, "Já criou hoje", "Assine o Pro ou espere até amanhã." e "Assinar o Pro".
- No Pro (sem limite) ou sem a contagem do servidor, nada trava. A regra está em `pages/jobs/create/lock.ts` (`jobTypeLock`, que usa o `daily` da conta) e o cartão destrava sozinho quando a criação termina, é devolvida ou vira o dia.

## Botão "Assinar o Pro"

Há um só botão (`components/SubscribeButton.tsx`), usado nas paredes do Pro, no cartão travado de Nova tarefa, no diálogo "Adicionar a um livro" e na modal da conta: tamanho padrão, **ícone de coroa** e o texto "Assinar o Pro". Ao clicar, todo o conteúdo dá lugar ao carregamento, com largura mínima (`min-w-36`) para o botão não encolher nem quebrar o layout. A falha do pagamento aparece no alerta do rodapé.

## Quem é Pro

- **Coroa no avatar:** quem tem o plano Pro ganha o adesivo de coroa do site no canto superior direito do hexágono da foto, no menu lateral e na modal da conta (`AccountAvatar` com `premium`). Ela fica virada para a esquerda, a 30° (o ângulo da aresta do hexágono), apoiada no vértice de cima e avançando para o lado esquerdo.
- **Etiqueta do plano (`PlanTag`):** na modal da conta, no canto direito do **Perfil**, ao lado do nome: cinza "Teste grátis" (discreta), **ciano** "Plano Pro" (o destaque) e cinza apagado "Teste encerrado", na forma de hexágono achatado do site.
- **Modal da conta no Pro:** o painel ganha o destaque em azul ciano (cor da marca), "Você é Pro!" e "Obrigado por apoiar o HomeLab." (a coroa já está no avatar, então não se repete no texto). O nome do plano também fica ciano.
- **Fundo 3D:** o painel do plano (Pro) e o painel "homelab — status" da **Início** (Pro) trocam a colmeia 2D simples pela colmeia 3D do app (`HexScene` com `backdrop`: só a colmeia, sem o logo, no tamanho do próprio espaço, ancorada à direita e desvanecendo para a esquerda para o texto continuar legível). Na Início ela cobre o painel desvanecendo para a esquerda e tem um efeito que escurece as bordas (tema escuro). Fora do Pro, a Início mantém o desenho simples.
- **Transição entre planos:** o painel do plano é refeito quando o plano muda (teste, Pro, vencido) e entra com um fade; a etiqueta do perfil também é refeita e entra com um leve crescimento.
- **Criações de hoje:** no Pro os hexágonos continuam em cada item, **pulsando** (3 por item, em ciano, um atrás do outro), no lugar dos hexágonos de cota do teste.
- **Comemoração:** quando o plano muda de teste (ou vencido) para Pro com o app aberto, o confete estoura no meio da janela e um aviso agradece (`ProWelcome`). Abrir o app já como Pro não comemora de novo.

## Parede do Pro sem rolagem à toa

A parede (`ProWall`) tem altura própria (mínimo de 26 rem e teto de 40 rem), e não a da janela: o cabeçalho da tela já ocupa espaço, então usar a janela inteira fazia a página rolar sem necessidade. Fora da Conversa (que ocupa a tela cheia), ela não cria rolagem num conteúdo pequeno.

## Modal da conta: foco e Escape

O foco inicial da modal vai para ela mesma (e não para o primeiro botão, "Atualizar plano"), porque no botão o tooltip abria sozinho e o primeiro Escape só o fechava, deixando a modal aberta.

## Cores: o plano é ciano, o resto é a cor de destaque

- **O que é do plano** (etiqueta "Plano Pro", nome do plano, "Você é Pro!", borda do painel do plano, etiqueta "Plano Pro" das telas bloqueadas) é sempre **azul ciano da marca** (`brand`), mesmo que o usuário troque a cor de destaque.
- **O resto** (hexágono do avatar e iniciais, hexágonos de "Criações de hoje", botões) usa a **cor de destaque** escolhida em Configurações > Aparência (`primary`).
- **Única exceção dentro do plano:** o fundo 3D de colmeia (`HexScene` com `backdrop`) segue a cor de destaque: ele lê `--primary` e muda na hora quando a cor é trocada. O logo e a colmeia das telas com logo (login) continuam no ciano da marca, como no site.
- **Fundo mais preto:** a colmeia do painel do plano (Pro) tem o escurecimento forte nas bordas (`HexVignette strength="strong"`), e a da Início o normal; só no tema escuro.
- **Sem distorção, igual ao site:** a colmeia usa a mesma câmera, o mesmo hexágono e a mesma proporção da página do site. Um canvas muito largo e baixo (o painel da Início, o da modal) esticava a perspectiva e distorcia o desenho, então o canvas de fundo tem a proporção 16:9 da tela (`aspect-video`), fica centralizado e o painel corta o que passa: o hexágono tem o mesmo formato e o mesmo tamanho do site. Só na **Início** os hexágonos são 30% menores (`HexScene` com `cellScale={0.7}`), para a colmeia ficar mais fina atrás do painel; na modal da conta ficam iguais aos do site.

## Coroa na lateral

O botão do menu lateral corta por padrão o que passa dele (`overflow-hidden`); o item da conta usa `overflow-visible` para o adesivo de coroa aparecer inteiro. Ele fica acima dos itens vizinhos do menu e abaixo da modal (`z-50`) e dos avisos do rodapé (`z-[70]`), porque está dentro da barra lateral.
