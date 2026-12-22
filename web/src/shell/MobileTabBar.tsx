import { ShowMoreHorizontalIcon as MenuIcon } from '../ui/icons';
import { Link, useLocation } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { isActivePath } from './AppShell';
import { allNavItems, mobileTabsFor } from './nav';

/** Bottom tab bar shown on phones only (see shell.css). "More" opens the full side menu. */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const { can, role } = useSession();

  const tabs = mobileTabsFor(role?.key)
    .map((key) => allNavItems.find((i) => i.key === key))
    .filter((i): i is NonNullable<typeof i> => Boolean(i) && (!i!.permission || can(i!.permission)));

  return (
    <nav className="tabbar" aria-label="Quick links">
      {tabs.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(pathname, item);
        return (
          <Link
            key={item.key}
            to={item.path}
            className={active ? 'tabbar-item is-active' : 'tabbar-item'}
            aria-current={active ? 'page' : undefined}
          >
            <Icon label="" color="currentColor" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <Link to="/app/more" className={pathname === '/app/more' ? 'tabbar-item is-active' : 'tabbar-item'} aria-current={pathname === '/app/more' ? 'page' : undefined}>
        <MenuIcon label="" color="currentColor" />
        <span>{labels.nav.more}</span>
      </Link>
    </nav>
  );
}
