import { Main } from '@atlaskit/navigation-system/layout/main';
import { Root } from '@atlaskit/navigation-system/layout/root';
import {
  SideNav,
  SideNavBody,
  SideNavFooter,
  SideNavToggleButton,
  useToggleSideNav,
} from '@atlaskit/navigation-system/layout/side-nav';
import { TopNav, TopNavEnd, TopNavStart } from '@atlaskit/navigation-system/layout/top-nav';
import { CustomLogo } from '@atlaskit/navigation-system/top-nav-items';
import { ButtonMenuItem } from '@atlaskit/side-nav-items/button-menu-item';
import { LinkMenuItem } from '@atlaskit/side-nav-items/link-menu-item';
import { MenuList } from '@atlaskit/side-nav-items/menu-list';
import { MenuSection, MenuSectionHeading } from '@atlaskit/side-nav-items/menu-section';
import LogOutIcon from '@atlaskit/icon/core/log-out';
import PersonIcon from '@atlaskit/icon/core/person';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { MobileTabBar } from './MobileTabBar';
import { navSections, settingsItem, type NavItem } from './nav';
import { ProfileMenu } from './ProfileMenu';
import { useIsMobile } from './use-is-mobile';

function BrandIcon() {
  return (
    <span className="brand-mark" aria-hidden="true">
      A
    </span>
  );
}

function BrandLogo() {
  return (
    <span className="brand-link" aria-hidden="true">
      <BrandIcon />
      <span className="brand-name">{labels.appName}</span>
    </span>
  );
}

const profileItem: NavItem = {
  key: 'profile',
  label: labels.settings.profile,
  path: '/settings/profile',
  icon: PersonIcon,
};

const SIDE_NAV_KEY = 'archcrm.sideNavCollapsed';

export function isActivePath(pathname: string, item: NavItem) {
  return item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`);
}

function NavLink({ item, pathname, exact }: { item: NavItem; pathname: string; exact?: boolean }) {
  const Icon = item.icon;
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
    >
      {item.label}
    </LinkMenuItem>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { can, workspace, signOut } = useSession();
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const sections = navSections
    .map((section) => ({ ...section, items: section.items.filter((i) => !i.permission || can(i.permission)) }))
    .filter((section) => section.items.length > 0);

  return (
    <Root
      defaultSideNavCollapsed={localStorage.getItem(SIDE_NAV_KEY) === 'true'}
      isSideNavShortcutEnabled
      skipLinksLabel="Skip to"
    >
      <TopNav>
        <TopNavStart
          sideNavToggleButton={<SideNavToggleButton collapseLabel="Collapse menu" expandLabel="Expand menu" />}
        >
          <CustomLogo href="/" label={`${labels.appName} home`} icon={BrandIcon} logo={BrandLogo} />
        </TopNavStart>
        {/* On phones the profile, theme and log out live in the menu instead (ADS folds end items into an overflow popup). */}
        {!isMobile && (
          <TopNavEnd>
            <ProfileMenu />
          </TopNavEnd>
        )}
      </TopNav>

      <SideNav
        label="Main menu"
        defaultWidth={240}
        onCollapse={({ screen }) => screen === 'desktop' && localStorage.setItem(SIDE_NAV_KEY, 'true')}
        onExpand={({ screen }) => screen === 'desktop' && localStorage.setItem(SIDE_NAV_KEY, 'false')}
      >
        <SideNavBody>
          {workspace && <p className="sidenav-firm">{workspace.name}</p>}
          <MenuList>
            {sections.map((section) =>
              section.title ? (
                <MenuSection key={section.title}>
                  <MenuSectionHeading>{section.title}</MenuSectionHeading>
                  <MenuList>
                    {section.items.map((item) => (
                      <NavLink key={item.key} item={item} pathname={pathname} />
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
        <div className="page">
          <Outlet />
        </div>
        <MobileTabBar />
      </Main>
    </Root>
  );
}
