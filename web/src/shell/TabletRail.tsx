import { Link, useLocation } from 'react-router';
import { isActivePath } from './AppShell';
import type { NavItem } from './nav';

/** Tablet navigation: an icon rail with short labels, as Jira and HubSpot keep at this width. */
export function TabletRail({ items }: { items: NavItem[] }) {
  const { pathname } = useLocation();
  return (
    <nav className="tablet-rail" aria-label="Main menu">
      {items.map((item) => {
        const Icon = item.icon;
        const on = isActivePath(pathname, item);
        return (
          <Link key={item.key} to={item.path} className={on ? 'rail-item is-active' : 'rail-item'} aria-current={on ? 'page' : undefined}>
            <Icon label="" />
            <span className="rail-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
