/**
 * Dicionário em português: é a **fonte do formato**. Os outros idiomas (`en.ts`...) precisam ter
 * exatamente as mesmas chaves, e o compilador recusa quem esquecer alguma. Ver `docs/idiomas.md`.
 */
export const pt = {
  nav: {
    library: 'Biblioteca',
    tasks: 'Tarefas',
    ai: 'IA',
    home: 'Início',
    pages: 'Páginas',
    books: 'Livros',
    inbox: 'Classificação',
    newPage: 'Nova página',
    newTask: 'Nova tarefa',
    inProgress: 'Em andamento',
    chat: 'Conversa',
    usage: 'Consumo',
    settings: 'Configurações',
  },
  settings: {
    title: 'Configurações',
    subtitle: 'Biblioteca, aparência e serviços usados pelo Zettel',
    language: {
      group: 'Idioma',
      groupHint:
        'Idioma dos menus e das telas. Os textos que a IA escreve seguem o idioma do conteúdo.',
      label: 'Idioma do app',
      hint: 'Vale na hora e entra no backup.',
    },
    theme: {
      system: 'Sistema',
      light: 'Claro',
      dark: 'Escuro',
    },
  },
};

export type Dictionary = typeof pt;
