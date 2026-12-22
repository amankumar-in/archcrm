import { NavLink, Outlet } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { useIsMobile } from './use-is-mobile';
import { useFoldedSideNav } from './useFoldedSideNav';

const s = labels.settings;

/** Every settings page the user may open, grouped; the settings menu and search both use it. */
export function useSettingsPages() {
  const { can, has } = useSession();
  return [
    {
      title: s.groupFirm,
      items: [
        { to: '/app/settings/firm', label: s.firm, show: true },
        { to: '/app/settings/billing', label: labels.billing.title, show: can('settings.workspace') },
        { to: '/app/settings/branches', label: labels.branches.title, show: true },
        { to: '/app/settings/users', label: s.users, show: true },
        { to: '/app/settings/roles', label: s.roles, show: can('settings.roles') || can('settings.users') },
        { to: '/app/settings/fields', label: labels.fields.title, show: can('settings.workspace') && has('customFields') },
        { to: '/app/settings/validation', label: labels.validation.title, show: can('settings.workspace') && has('customFields') },
        { to: '/app/settings/automations', label: labels.automations.title, show: can('settings.workspace') && has('automations') },
        { to: '/app/settings/portal', label: labels.portal.settingsTitle, show: can('settings.workspace') },
        { to: '/app/settings/contracts', label: labels.contracts.settingsTitle, show: can('settings.workspace') },
        { to: '/app/settings/messages', label: labels.messages.title, show: can('settings.workspace') },
        { to: '/app/settings/sequences', label: labels.sequences.title, show: can('settings.workspace') },
        { to: '/app/settings/whatsapp', label: labels.whatsapp.title, show: can('settings.workspace') },
        { to: '/app/settings/ad-conversions', label: labels.adConversions.title, show: can('settings.workspace') },
        { to: '/app/settings/layouts', label: labels.layouts.title, show: can('settings.workspace') },
        { to: '/app/settings/objects', label: labels.customObjects.settingsTitle, show: can('settings.workspace') },
        { to: '/app/settings/setup', label: labels.setup.title, show: can('settings.workspace') },
        { to: '/app/settings/developer', label: labels.developer.title, show: can('settings.workspace') },
        { to: '/app/settings/checklists', label: labels.checklists.title, show: can('settings.workspace') && has('siteChecklists') },
        { to: '/app/settings/lead-sources', label: labels.capture.title, show: can('settings.workspace') },
        { to: '/app/settings/contact-tags', label: labels.contactRecord.tagSettings, show: can('settings.workspace') },
        { to: '/app/settings/close-reasons', label: labels.lost.reasonsTitle, show: can('settings.workspace') },
        { to: '/app/settings/lead-assignment', label: labels.capture.assignment, show: can('settings.workspace') },
        { to: '/app/settings/audit', label: labels.audit.title, show: can('settings.workspace') },
        { to: '/app/settings/privacy', label: labels.audit.privacyTitle, show: can('data.export') },
      ],
    },
    { title: s.groupYou, items: [{ to: '/app/settings/profile', label: s.profile, show: true }, { to: '/app/settings/notifications', label: labels.notifySettings.title, show: true }] },
  ];
}

/** Settings pages with their own menu on the left, as in Jira and HubSpot settings. Phones use the settings list instead. */
export function SettingsLayout() {
  const isMobile = useIsMobile();
  useFoldedSideNav(!isMobile);
  const groups = useSettingsPages();
  if (isMobile) return <Outlet />;
  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label={s.title}>
        <p className="settings-nav-title">{s.title}</p>
        {groups.map((g) => (
          <div key={g.title} className="settings-nav-group">
            <p className="settings-nav-heading">{g.title}</p>
            {g.items
              .filter((i) => i.show)
              .map((i) => (
                <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive ? 'settings-nav-item is-active' : 'settings-nav-item')}>
                  {i.label}
                </NavLink>
              ))}
          </div>
        ))}
      </nav>
      <div className="settings-main">
        <Outlet />
      </div>
    </div>
  );
}
