import type { Dictionary } from './pt';

export const en: Dictionary = {
  nav: {
    library: 'Library',
    tasks: 'Tasks',
    ai: 'AI',
    home: 'Home',
    pages: 'Pages',
    books: 'Books',
    inbox: 'Sorting',
    newPage: 'New page',
    newTask: 'New task',
    inProgress: 'In progress',
    chat: 'Chat',
    usage: 'Usage',
    settings: 'Settings',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Library, appearance and the services Zettel uses',
    language: {
      group: 'Language',
      groupHint:
        'Language of the menus and screens. Text written by the AI follows the language of the content.',
      label: 'App language',
      hint: 'Applies right away and is included in the backup.',
    },
    theme: {
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    },
  },
};
