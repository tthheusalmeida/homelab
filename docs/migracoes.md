# Migrações de mudanças que quebram (breaking changes)

Quando uma versão muda algo que o usuário **já tem no disco** (nome de pasta, formato de arquivo, onde um dado mora), o app precisa levar o que existe para o jeito novo, sem perder nada. Isso fica num lugar só: `src/main/breaking-changes/`.

## Como funciona
1. Na abertura, **antes de qualquer outra coisa ler as pastas** (`src/main/index.ts`, logo depois de fixar o `userData`), o `runner` olha a lista em `registry.ts`.
2. Cada mudança tem um `id` estável. As que ainda não estão em `userData/breaking-changes.json` rodam, **em ordem**. As que ficam prontas são gravadas ali (id, data e versão do app).
3. Instalação nova (nada para migrar) também marca a mudança como aplicada, então a verificação some depois da primeira abertura.
4. **Nunca derruba o app.** Se uma mudança não consegue terminar (pasta em uso, sem permissão, destino já com arquivos), ela **não** é marcada, o app segue usando as pastas antigas, mostra um aviso ao abrir e tenta de novo na próxima abertura.
5. Com `HOMELAB_USER_DATA_DIR` ou `HOMELAB_DATA_ROOT_DIR` definidas (testes e desenvolvimento) nada disso roda, para não tocar nos dados reais.

## Como acrescentar uma nova
1. Crie `src/main/breaking-changes/<nome>.ts` exportando um `BreakingChange`: `id` (`AAAA-MM-nome`, nunca muda), `since` (primeira versão que a traz), `description` e `run(context)`, que é **síncrono** e devolve `{ applied, warnings, useUserDataDir?, useDataRootDir? }`.
2. Acrescente no **fim** de `BREAKING_CHANGES` em `registry.ts`. Nunca remova nem renomeie uma já publicada: quem pulou versões precisa passar por todas, na ordem.
3. Escreva o teste ao lado (`when ..., should ...`), cobrindo: migra, instalação nova, rodar de novo, destino já com arquivos e falha do sistema.
4. Use `fs-sync.ts` (`moveDir`, `rewriteJsonTree`, `rewritePaths`). **Prefira `rename` a copiar**: é instantâneo e atômico no mesmo disco, então o usuário fica com tudo no lugar novo ou tudo no antigo.

## Mudanças registradas
| id | desde | o que faz |
|---|---|---|
| `2026-12-zettel-rename` | 0.3.0 | HomeLab -> Zettel. Move `%APPDATA%/homelab-desktop` para `%APPDATA%/zettel` (no Linux, `~/.config`) e `Documentos/HomeLab` para `Documentos/Zettel`, e acerta nos `.json` os caminhos absolutos que apontavam para as pastas antigas (`config/`, `data/` e a raiz do `userData`). |

### `2026-12-zettel-rename`: detalhes
- **Segredos** (`secrets.json`) vão junto: são cifrados pelo sistema para o usuário (não dependem do caminho).
- **Biblioteca fora da raiz** (escolhida pelo usuário): o caminho dela não muda, e a pasta não é tocada.
- **Destino já tem arquivos** (o usuário abriu uma versão nova antes de migrar, por exemplo): não mistura nem sobrescreve; continua nas pastas antigas e avisa. Para resolver à mão, feche o app, deixe só uma das duas pastas com dados e abra de novo.
- **Destino é só um esqueleto vazio** (pastas criadas por uma abertura anterior): é substituído pelos dados antigos.
- **Backups** (`homelab-backup`): o formato continua lido como sempre; só o nome sugerido do arquivo novo passou a `zettel-backup-<data>.zip`.
- **Instalador:** o `appId` passou de `homelab` para `zettel`, então o Windows trata como um app novo: a versão antiga (HomeLab) continua instalada ao lado até ser desinstalada, e os dados são levados pela migração na primeira abertura do Zettel.
