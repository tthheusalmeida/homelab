import {
  type LucideIcon,
  BookOpen,
  FilePlus,
  Gauge,
  Home,
  Inbox,
  LayersPlus,
  Library,
  MessageSquare,
  Settings,
  StepForward,
} from 'lucide-react';

import { useLocation, useNavigate } from 'react-router';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#ui/sidebar';

import { Logo } from '#components/Hex';
import { SidebarSection } from '#components/SidebarSection';
import { SidebarRestartNotice } from '#components/SidebarRestartNotice';
import { Wordmark } from '#components/Wordmark';
import { SidebarUpdateNotice } from '#components/SidebarUpdateNotice';
import { SidebarSetupProgress } from '#components/SidebarSetupProgress';
import { useCollapsedGroups } from '#hooks/use-collapsed-groups';
import { InboxStrings } from '#lib/inbox-text';
import { useT } from '#hooks/use-language';
import type { Dictionary } from '#locales/index';
import { useActiveJobsCount } from '../pages/jobs/track/hooks/useActiveJobsCount';
import { useRefreshLibraryOnJobDone } from '../pages/jobs/track/hooks/useRefreshLibraryOnJobDone';
import { useInboxCount } from '../pages/library/hooks/useLibrary';
import { SETTINGS_PATH } from '#lib/settings-route';

/** Maior número que o contador hexagonal do menu mostra (3 dígitos cabem sem empurrar o layout). */
const BADGE_MAX = 999;

/** Tela dos jobs: o item do menu mostra quantos estão em andamento. */
const JOBS_URL = '/jobs/track';
/** Classificação (rota `/library/inbox`): o item do menu mostra quantas páginas aguardam decisão. */
const INBOX_URL = '/library/inbox';

/**
 * Navegação do app. Ordem: Zettel (Início), Biblioteca, Tarefas e IA (por último); Configurações fica
 * no rodapé. Cada seção com rótulo pode ser recolhida (e o app lembra quais).
 */
/** Chave de um texto do menu em `Dictionary['nav']` (rótulos de grupo e títulos de item). */
export type NavTextKey = keyof Dictionary['nav'];

export interface NavGroup {
  /** Sem `label` (o grupo do Início) não há rótulo nem recolher: o logo do topo já diz "Zettel". */
  label: NavTextKey | null;
  items: { title: NavTextKey; url: string; icon: LucideIcon }[];
}

export const navigation: NavGroup[] = [
  {
    label: null,
    items: [{ title: 'home', url: '/', icon: Home }],
  },
  {
    label: 'library',
    items: [
      { title: 'pages', url: '/library', icon: Library },
      { title: 'books', url: '/library/books', icon: BookOpen },
      { title: 'inbox', url: INBOX_URL, icon: Inbox },
      { title: 'newPage', url: '/library/new', icon: FilePlus },
    ],
  },
  {
    label: 'tasks',
    items: [
      { title: 'newTask', url: '/jobs/create', icon: LayersPlus },
      { title: 'inProgress', url: '/jobs/track', icon: StepForward },
    ],
  },
  {
    label: 'ai',
    items: [
      { title: 'chat', url: '/ai/chat', icon: MessageSquare },
      { title: 'usage', url: '/ai/usage', icon: Gauge },
    ],
  },
];

/**
 * Item do menu que representa a rota atual: o endereço mais específico que contém o caminho
 * (ex.: `/library/books/abc` ativa "Livros", e `/library/new` ativa só "Nova página").
 */
export function findActiveUrl(pathname: string, urls: readonly string[]): string | null {
  const matches = urls.filter(
    (url) => pathname === url || (url !== '/' && pathname.startsWith(`${url}/`)),
  );

  return matches.sort((first, second) => second.length - first.length)[0] ?? null;
}

const navigationUrls = navigation.flatMap((group) => group.items.map((item) => item.url));

export function AppSidebar() {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const activeUrl = findActiveUrl(location.pathname, navigationUrls);
  const onSettings = location.pathname === SETTINGS_PATH;
  const [collapsed, toggleGroup] = useCollapsedGroups();
  const activeJobs = useActiveJobsCount();
  useRefreshLibraryOnJobDone();
  const inboxCount = useInboxCount();
  const badges: Record<string, { count: number; label: string }> = {
    [JOBS_URL]: { count: activeJobs, label: `${activeJobs} em andamento` },
    [INBOX_URL]: { count: inboxCount, label: InboxStrings.badge(inboxCount) },
  };

  return (
    <Sidebar peek>
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-2 pt-1 font-semibold tracking-tight select-none">
          <Logo />
          <Wordmark />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {navigation.map((group) => {
          const menu = (
            <SidebarMenu>
              {group.items.map((item) => {
                const isActive = item.url === activeUrl;
                const badge = badges[item.url];

                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => navigate(item.url)}
                      className="select-none text-[13px] [&_svg]:size-[15px]"
                    >
                      <item.icon />
                      <span>{t.nav[item.title]}</span>
                    </SidebarMenuButton>

                    {badge && badge.count > 0 && (
                      <SidebarMenuBadge
                        aria-label={badge.label}
                        className="bg-primary text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground"
                      >
                        {Math.min(badge.count, BADGE_MAX)}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          );

          // Sem rótulo (o grupo do Início) não há o que recolher.
          if (!group.label) {
            return (
              <SidebarGroup key="home">
                <SidebarGroupContent>{menu}</SidebarGroupContent>
              </SidebarGroup>
            );
          }

          const { label } = group;
          const isOpen = !collapsed.has(label);
          const hasActive = group.items.some((item) => item.url === activeUrl);

          return (
            <SidebarSection
              key={label}
              label={t.nav[label]}
              open={isOpen}
              onToggle={() => toggleGroup(label)}
              hasActive={hasActive}
            >
              {menu}
            </SidebarSection>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        {/* Nas Configurações os avisos já aparecem na própria tela. */}
        {!onSettings && <SidebarUpdateNotice />}

        {!onSettings && <SidebarRestartNotice />}

        <SidebarSetupProgress />

        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={onSettings}
              onClick={() => void navigate(SETTINGS_PATH)}
              className="select-none text-[13px] [&_svg]:size-[15px]"
            >
              <Settings />
              <span>{t.nav.settings}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
