import { api } from '../lib/api';
import { useQuery } from '@tanstack/react-query';
import { LogOutIcon } from '../ui/icons';
import { PersonIcon } from '../ui/icons';
import { ComponentIcon } from '../ui/icons';
import { Link, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/Logo';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { MobileTabBar } from './MobileTabBar';
import { Reminders } from './Reminders';
import { navSections, settingsItem, type NavItem, seesItem } from './nav';
import { OrgMenu } from './OrgMenu';
import { useCustomObjects } from '../lib/custom-objects';
import { ProfileMenu } from './ProfileMenu';
import { CreateMenu, GlobalSearch, HelpMenu, NotificationsMenu } from './TopBar';
import { useIsMobile } from './use-is-mobile';
import { usePageScroll } from './use-page-scroll';
import { ShellOverlays, openSearch } from './Search';
import { SupportBanner } from './SupportBar';
import { AnnouncementBanner } from './Announcements';
import { OfflineBar } from './OfflineBar';
import { GlobalCreate } from './GlobalCreate';
import { Toaster } from '../components/Toast';
import { SearchIcon } from '../ui/icons';

export function isActivePath(pathname: string, item: NavItem) {
  return item.path === '/app' ? pathname === '/app' : [item.path, ...(item.also ?? [])].some((x) => pathname === x || pathname.startsWith(`${x}/`));
}

/** How many things wait behind a menu item: unread chats, leads to call, late tasks, overdue invoices. One server source. */
export interface MenuCounts {
  inbox: number;
  leads: number;
  tasks: number;
  invoices: number;
}

export function useMenuCounts() {
  return useQuery({ queryKey: ['menu-counts'], queryFn: () => api<MenuCounts>('/api/figures/menu'), refetchInterval: 60_000, staleTime: 20_000 });
}

const countFor = (key: string, c: MenuCounts | undefined) => (c ? ({ inbox: c.inbox, leads: c.leads, tasks: c.tasks, invoices: c.invoices } as Record<string, number>)[key] ?? 0 : 0);

function NavLink({ item, pathname, counts }: { item: NavItem; pathname: string; counts?: MenuCounts }) {
  const Icon = item.icon;
  const selected = isActivePath(pathname, item);
  const waiting = countFor(item.key, counts);
  return (
    <Link to={item.path} className={selected ? 'nav-item is-active' : 'nav-item'} aria-current={selected ? 'page' : undefined} title={item.label}>
      <Icon label="" color="currentColor" />
      <span className="nav-label">{item.label}</span>
      {waiting > 0 && (
        <span className="nav-count" aria-label={labels.nav.waiting(item.key, waiting)}>
          {waiting > 99 ? '99+' : waiting}
        </span>
      )}
    </Link>
  );
}

/** The menu sections this person may open, with the organization's own objects as a last group. */
export function useNavSections() {
  const { can } = useSession();
  const ownObjects = useCustomObjects().data?.objects ?? [];
  return [
    ...navSections,
    ...(ownObjects.length ? [{ title: labels.customObjects.navGroup, items: ownObjects.map((o): NavItem => ({ key: `x-${o.key}`, label: o.labelPlural, path: `/app/x/${o.key}`, icon: ComponentIcon, tone: 'gray' })) }] : []),
  ]
    .map((section) => ({ ...section, items: section.items.filter((i) => !i.planned && seesItem(i, can)) }))
    .filter((section) => section.items.length > 0);
}

export const profileItem: NavItem = { key: 'profile', label: labels.settings.profile, path: '/app/settings/profile', icon: PersonIcon };
export { LogOutIcon };

/**
 * The frame every page sits in. Desktop: the menu down the left (logo, organization, every destination, Settings at the
 * foot) and a top bar with search, Create, notifications, help and you. Between phone and desktop the menu is a narrow
 * rail of icons with short names. Phone: a top bar with search, notifications and "+", and five tabs along the bottom.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  const sections = useNavSections();
  const counts = useMenuCounts().data;
  usePageScroll();

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">{labels.nav.skip}</a>
      <SupportBanner />
      <aside className="side" aria-label={labels.nav.menu}>
        <Link to="/app" className="side-brand" aria-label={`${labels.appName} home`}>
          <Logo />
        </Link>
        <OrgMenu />
        <nav className="side-nav" aria-label={labels.nav.menu}>
          {sections.map((section, i) => (
            <div key={section.title ?? i} className="nav-group" role="group" aria-label={section.title}>
              {section.title && <p className="nav-group-title">{section.title}</p>}
              {section.items.map((item) => (
                <NavLink key={item.key} item={item} pathname={pathname} counts={counts} />
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <NavLink item={settingsItem} pathname={pathname} />
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          {isMobile ? (
            <>
              <Link to="/app" className="topbar-brand" aria-label={`${labels.appName} home`}>
                <Logo />
              </Link>
              <span className="fill" />
              <button type="button" className="top-icon-btn" onClick={() => openSearch()} aria-label={labels.top.search} aria-haspopup="dialog">
                <SearchIcon label="" />
              </button>
              <NotificationsMenu />
              <CreateMenu compact />
            </>
          ) : (
            <>
              <GlobalSearch />
              <CreateMenu />
              <span className="fill" />
              <NotificationsMenu />
              <HelpMenu />
              <ProfileMenu />
            </>
          )}
        </header>
        <main id="main-content" className="shell-page" tabIndex={-1}>
          <div className="page">
            <Reminders />
            <OfflineBar />
            <AnnouncementBanner />
            <Outlet />
          </div>
        </main>
      </div>
      <MobileTabBar />
      <Toaster />
      <GlobalCreate />
      <ShellOverlays />
    </div>
  );
}
