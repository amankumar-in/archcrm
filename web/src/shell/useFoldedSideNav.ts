import { useToggleSideNav } from '@atlaskit/navigation-system/layout/side-nav';
import { useEffect } from 'react';

/**
 * Wide working screens (Calendar, Settings) fold the app's side menu away while they are open, as Google Calendar
 * has no product menu and Jira's settings replace it (design audit S9). The menu comes back on leaving, unless the
 * person opened or closed it themselves in the meantime.
 */
export function useFoldedSideNav(enabled = true) {
  const toggle = useToggleSideNav();
  useEffect(() => {
    if (!enabled || !window.matchMedia('(min-width: 64rem)').matches) return;
    const open = () => Boolean(document.querySelector('[data-layout-slot][data-visible="large"]'));
    if (!open()) return;
    toggle();
    return () => {
      if (!open()) toggle();
    };
    // Run once per screen visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
