import { ShowMoreHorizontalIcon as MenuIcon } from '../ui/icons';
import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { isActivePath } from './AppShell';
import { allNavItems, mobileTabsFor, seesItem } from './nav';

/**
 * A menu that opens near the bottom of a phone would lie across this bar: it sits just above it instead. Menus are
 * placed against the whole screen and know nothing of the bar, so each one is looked at as it opens.
 */
function useMenusAboveBar(bar: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const lift = (menu: Element) => {
      const top = bar.current?.getBoundingClientRect();
      if (!top?.height) return;
      let box: HTMLElement | null = menu as HTMLElement;
      while (box && !['fixed', 'absolute'].includes(getComputedStyle(box).position)) box = box.parentElement;
      if (!box || box.classList.contains('above-tabbar') || box.getBoundingClientRect().bottom <= top.top) return;
      document.documentElement.style.setProperty('--tabbar-height', `${top.height}px`);
      box.classList.add('above-tabbar');
    };
    let timer = 0;
    const seen = new MutationObserver((changes) => {
      if (!changes.some((c) => c.addedNodes.length)) return;
      // After the menu has been put in its place.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => document.querySelectorAll('[role="menu"], .people-pop').forEach(lift), 60);
    });
    seen.observe(document.body, { childList: true, subtree: true });
    return () => {
      seen.disconnect();
      window.clearTimeout(timer);
    };
  }, [bar]);
}

/** Bottom tab bar shown on phones only (see shell.css). "More" opens the full side menu. */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const { can, role } = useSession();
  const bar = useRef<HTMLElement>(null);
  useMenusAboveBar(bar);

  const tabs = mobileTabsFor(role?.key)
    .map((key) => allNavItems.find((i) => i.key === key))
    .filter((i): i is NonNullable<typeof i> => i !== undefined && seesItem(i, can));

  return (
    <nav ref={bar} className="tabbar" aria-label="Quick links">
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
