import { useToggleSideNav } from '@atlaskit/navigation-system/layout/side-nav';
import { useEffect } from 'react';
import { SIDE_NAV_KEY } from './AppShell';

const isOpen = () => Boolean(document.querySelector('[data-layout-slot][data-visible="large"]'));

/**
 * Wide working screens (Calendar, Settings) fold the app's side menu away while they are open, as Google Calendar
 * has no product menu and Jira's settings replace it (design audit S9). The fold is not saved as the person's choice
 * (so a reload elsewhere shows the menu as they left it), and leaving the screen unfolds it again.
 */
export function useFoldedSideNav(enabled = true) {
  const toggle = useToggleSideNav();
  useEffect(() => {
    if (!enabled || !window.matchMedia('(min-width: 64rem)').matches || !isOpen()) return;
    const saved = localStorage.getItem(SIDE_NAV_KEY);
    toggle();
    const keep = setTimeout(() => (saved === null ? localStorage.removeItem(SIDE_NAV_KEY) : localStorage.setItem(SIDE_NAV_KEY, saved)));
    return () => {
      clearTimeout(keep);
      if (!isOpen()) toggle();
      setTimeout(() => (saved === null ? localStorage.removeItem(SIDE_NAV_KEY) : localStorage.setItem(SIDE_NAV_KEY, saved)));
    };
    // Run once per screen visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
