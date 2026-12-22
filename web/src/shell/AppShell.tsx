import { api } from '../lib/api';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useEffect, useMemo } from 'react';
import { Main } from '@atlaskit/navigation-system/layout/main';
import { Root } from '@atlaskit/navigation-system/layout/root';
import {
  SideNav,
  SideNavBody,
  SideNavFooter,
  SideNavToggleButton,
  useToggleSideNav,
} from '@atlaskit/navigation-system/layout/side-nav';
import { TopNav, TopNavEnd, TopNavMiddle, TopNavStart } from '@atlaskit/navigation-system/layout/top-nav';
import { CustomLogo } from '@atlaskit/navigation-system/top-nav-items';
import { ButtonMenuItem } from '@atlaskit/side-nav-items/button-menu-item';
import { LinkMenuItem } from '@atlaskit/side-nav-items/link-menu-item';
import { MenuList } from '@atlaskit/side-nav-items/menu-list';
import { MenuSection, MenuSectionHeading } from '@atlaskit/side-nav-items/menu-section';
import LogOutIcon from '@atlaskit/icon/core/log-out';
import PersonIcon from '@atlaskit/icon/core/person';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { Logo, LogoMark } from '../components/Logo';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { MobileTabBar } from './MobileTabBar';
import { Reminders } from './Reminders';
import { navSections, settingsItem, type NavItem } from './nav';
import { useInboxUnread } from '../lib/inbox';
import { OrgMenu } from './OrgMenu';
import ComponentIcon from '@atlaskit/icon/core/component';
import { useCustomObjects } from '../lib/custom-objects';
import { ProfileMenu } from './ProfileMenu';
import { CreateMenu, GlobalSearch, HelpMenu, NotificationsMenu } from './TopBar';
import { useIsMobile, useIsTablet } from './use-is-mobile';
import { TabletRail } from './TabletRail';
import { ShellOverlays } from './Search';
import { SupportBanner } from './SupportBar';
import { AnnouncementBanner } from './Announcements';
import { askBeforeSignOut, OfflineBar } from './OfflineBar';
import { GlobalCreate } from './GlobalCreate';
import { Toaster } from '../components/Toast';

function BrandIcon() {
  return <LogoMark />;
}

function BrandLogo() {
  return <Logo />;
}

const profileItem: NavItem = {
  key: 'profile',
  label: labels.settings.profile,
  path: '/app/settings/profile',
  icon: PersonIcon,
};

export const SIDE_NAV_KEY = 'archcrm.sideNavCollapsed';

export function isActivePath(pathname: string, item: NavItem) {
  return item.path === '/app' ? pathname === '/app' : pathname === item.path || pathname.startsWith(`${item.path}/`);
}

function NavLink({ item, pathname, exact }: { item: NavItem; pathname: string; exact?: boolean }) {
  const Icon = item.icon;
  const unread = useInboxUnread().data?.unread ?? 0;
  const toggleSideNav = useToggleSideNav();
  const isMobile = useIsMobile();
  const selected = exact ? pathname === item.path : isActivePath(pathname, item);
  return (
    <LinkMenuItem
      href={item.path}
      isSelected={selected}
      elemBefore={<Icon label="" />}
      // On phones the menu covers the page, so close it once a destination is picked.
      onClick={() => isMobile && toggleSideNav()}
      elemAfter={item.key === 'inbox' && unread > 0 ? <span className="nav-count" aria-label={labels.inbox.unread(unread)}>{unread}</span> : undefined}
    >
      {item.label}
    </LinkMenuItem>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { can, signOut } = useSession();
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const navigate = useNavigate();

  // The firm's own objects get their own menu group (Salesforce shows custom objects as tabs).
  const ownObjects = useCustomObjects().data?.objects ?? [];
  const sections = [
    ...navSections,
    ...(ownObjects.length ? [{ title: labels.customObjects.navGroup, items: ownObjects.map((o): NavItem => ({ key: `x-${o.key}`, label: o.labelPlural, path: `/app/x/${o.key}`, icon: ComponentIcon, tone: 'gray' })) }] : []),
  ]
    .map((section) => ({ ...section, items: section.items.filter((i) => !i.planned && (!i.permission || can(i.permission))) }))
    .filter((section) => section.items.length > 0);

  return (
    <Root
      defaultSideNavCollapsed={localStorage.getItem(SIDE_NAV_KEY) === 'true'}
      isSideNavShortcutEnabled
      skipLinksLabel="Skip to"
    >
      <SupportBanner />
      <TopNav>
        <TopNavStart
          sideNavToggleButton={isMobile ? undefined : <SideNavToggleButton collapseLabel="Collapse menu" expandLabel="Expand menu" />}
        >
          <CustomLogo href="/app" label={`${labels.appName} home`} icon={BrandIcon} logo={BrandLogo} />
        </TopNavStart>
        <TopNavMiddle>
          <div className="top-middle">
            <GlobalSearch />
            <span className="top-create">
              <CreateMenu compact={isMobile} />
            </span>
            {isMobile && <NotificationsMenu />}
          </div>
        </TopNavMiddle>
        {/* On phones the profile, theme and log out live in the menu instead (ADS folds end items into an overflow popup). */}
        {!isMobile && (
          <TopNavEnd>
            <NotificationsMenu />
            <HelpMenu />
            <ProfileMenu />
          </TopNavEnd>
        )}
      </TopNav>

      <SideNav
        label="Main menu"
        defaultWidth={208}
        onCollapse={({ screen }) => screen === 'desktop' && localStorage.setItem(SIDE_NAV_KEY, 'true')}
        onExpand={({ screen }) => screen === 'desktop' && localStorage.setItem(SIDE_NAV_KEY, 'false')}
      >
        <SideNavBody>
          <OrgMenu />
          <MenuList>
            {sections.map((section) =>
              section.title ? (
                <MenuSection key={section.title}>
                  <MenuSectionHeading>{section.title}</MenuSectionHeading>
                  <MenuList>
                    {section.items.map((item) => (
                      <Fragment key={item.key}>
                        <NavLink item={item} pathname={pathname} />
                        {item.key === 'projects' && <RecentProjects pathname={pathname} />}
                      </Fragment>
                    ))}
                  </MenuList>
                </MenuSection>
              ) : (
                section.items.map((item) => <NavLink key={item.key} item={item} pathname={pathname} />)
              ),
            )}
          </MenuList>
        </SideNavBody>
        <SideNavFooter>
          <MenuList>
            <NavLink item={settingsItem} pathname={pathname} exact={isMobile} />
            {isMobile && (
              <>
                <NavLink item={profileItem} pathname={pathname} exact />
                <ButtonMenuItem
                  elemBefore={<LogOutIcon label="" />}
                  onClick={async () => {
                    if (!(await askBeforeSignOut())) return;
                    await signOut();
                    navigate('/login');
                  }}
                >
                  {labels.auth.signOut}
                </ButtonMenuItem>
              </>
            )}
          </MenuList>
        </SideNavFooter>
      </SideNav>

      <Main id="main-content">
        {isTablet && <TabletRail items={[...sections.flatMap((x) => x.items), settingsItem]} />}
        <div className="page">
          <Reminders />
          <OfflineBar />
          <AnnouncementBanner />
          <Outlet />
        </div>
        <MobileTabBar />
        <Toaster />
      <GlobalCreate />
      <ShellOverlays />
      </Main>
    </Root>
  );
}

/** Up to five projects under Projects: the ones this person opened most recently (Jira), else the active ones. */
function RecentProjects({ pathname }: { pathname: string }) {
  const { can } = useSession();
  // All projects, so completed ones you opened stay reachable; active ones fill in when there's no history.
  const q = useQuery({ queryKey: ['projects', 'nav'], queryFn: () => api<{ projects: Array<{ id: string; name: string; clientName: string; status?: string }> }>('/api/projects'), enabled: can('projects.view'), staleTime: 60_000 });
  // Read on every page change so the order follows the last views.
  const stored = useMemo(() => (pathname ? (JSON.parse(localStorage.getItem('archcrm.recent.projects') ?? '[]') as string[]) : []), [pathname]);
  const current = /^\/app\/projects\/([0-9a-f-]{36})/.exec(pathname)?.[1];
  const opened = current ? [current, ...stored.filter((x) => x !== current)] : stored;
  useEffect(() => {
    if (!current) return;
    const saved = JSON.parse(localStorage.getItem('archcrm.recent.projects') ?? '[]') as string[];
    localStorage.setItem('archcrm.recent.projects', JSON.stringify([current, ...saved.filter((x) => x !== current)].slice(0, 10)));
  }, [current]);
  const all = q.data?.projects ?? [];
  const active = all.filter((p) => !p.status || p.status === 'planning' || p.status === 'in_progress' || p.status === 'on_hold');
  const list = [...opened.map((id) => all.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => Boolean(p)), ...active.filter((p) => !opened.includes(p.id))].slice(0, 5);
  if (!list.length) return null;
  return (
    <>
      {list.map((p) => {
        const to = `/app/projects/${p.id}`;
        const active = pathname.startsWith(to);
        return (
          <li key={p.id} className="nav-recent">
            <Link to={to} className={active ? 'nav-recent-link is-active' : 'nav-recent-link'} aria-current={active ? 'page' : undefined} title={p.clientName}>
              {p.name}
            </Link>
          </li>
        );
      })}
      <li className="nav-recent">
        <Link to="/app/projects" className="nav-recent-link is-all">
          {labels.navGroups.allProjects}
        </Link>
      </li>
    </>
  );
}
