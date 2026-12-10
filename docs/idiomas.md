# Idiomas da interface

O app fala **português (`pt`) e inglês (`en`)**. O idioma vale para menus e telas; os textos que a IA escreve seguem o idioma do conteúdo (ver "Textos da IA").

## Onde fica a escolha
- `appearance.language` (`src/shared/contracts/appearance.ts`): `LanguageId` (`pt` | `en`) ou `null` (ainda não escolhido). Fica em `settings.json` junto do tema, então **entra no backup** (substituir as configurações traz o idioma de volta) e vale nas duas janelas, na hora, sem reiniciar (mesmo canal `appearance:*`).
- Restaurar o padrão de Aparência não desfaz o idioma.
- Lista de idiomas e funções de localidade: `src/shared/contracts/language.ts` (`LANGUAGE_IDS`, `languageFromLocale`, `resolveDefaultLanguage`).

## Padrão no primeiro uso
`SettingsService.ensureLanguage(locales)` roda na abertura do app (`src/main/index.ts`): se não há idioma gravado, grava o primeiro que tiver tradução entre as localidades dadas. Hoje a lista é só a do sistema (`app.getLocale()`); localidade sem tradução (ex.: `fr`) vira inglês, e sem nenhuma informação vale o português. Quem já escolheu nunca é trocado.
- **Perfil da conta:** quando a conta (login) estiver na `main`, o idioma do perfil entra **antes** do sistema na mesma lista (`ensureLanguage([perfil, app.getLocale()])`); o site já entrega em inglês e cobra em dólar para quem acessa de fora do Brasil, e o app deve abrir no mesmo idioma.

## Como as telas traduzem
- Dicionários em `renderer/src/locales`: `pt.ts` define o formato (`Dictionary`); `en.ts` precisa ter as mesmas chaves (não compila sem). `index.ts` registra um dicionário por id (`Record<LanguageId, Dictionary>`) e os nomes dos idiomas, cada um na própria língua.
- Nas telas: `const t = useT()` (`hooks/use-language.ts`) e `t.nav.settings`. Fora de um `AppearanceProvider` (testes) vale o português.
- Seletor: Configurações > Aparência > Idioma (`ChoiceButtons`, o mesmo componente do tema).
- Alias `#locales/*`.

### Para traduzir uma tela
1. Mova os textos dela para uma chave nova em `pt.ts` (agrupada por tela) e escreva a versão em `en.ts`.
2. Troque o texto fixo por `t.<grupo>.<chave>`; textos com valores viram função (`(n: number) => string`).
3. Teste a tela em inglês (provider com `language: 'en'`).

### Para somar um idioma
Incluir o id em `LANGUAGE_IDS`, o dicionário em `locales/` e o nome em `languageNames`. Esquecer qualquer passo não compila.

## Textos da IA
- Resumo, mapa mental, infográfico e título da biblioteca seguem o idioma da fonte (regra dos prompts, não mudou).
- Chat com as páginas: **responde no idioma da pergunta**, mesmo com trechos em outro idioma (`withContext`, `chat-context.ts`).

## Situação
Fase 1 (feita): infraestrutura, seletor, backup, padrão do sistema, menu lateral, paleta de comandos e título das Configurações. **Pendente (próximas fases):** o resto das telas (hoje em português mesmo com o app em inglês), mensagens de erro do back como chaves traduzidas no renderer, datas e ordenação pelo idioma do app (`formatDate` e a ordenação "natural" ainda são `pt-BR`), tradução das notas da versão para o idioma escolhido e o idioma do perfil da conta.
