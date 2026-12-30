import { NavLink, Outlet, useLocation } from 'react-router';
import { labels } from '../labels';
import { UnsavedGuard } from '../components/Unsaved';
import { BackLink } from '../ui/BackLink';
import { useBranches } from '../lib/branches';
import { useSession } from '../session/SessionProvider';
import { useIsMobile } from './use-is-mobile';

const s = labels.settings;

/** Every settings page the user may open, grouped; the settings menu and search both use it. */
export function useSettingsPages() {
  const { can, has } = useSession();
  const firm = can('settings.workspace');
  const g = s.groups;
  const a = s.about;
  // With one office there is nothing to look at unless you can add a second.
  const { branches } = useBranches();
  return [
    {
      title: g.company,
      items: [
        { to: '/app/settings/firm', label: s.firm, about: a.firm, show: true },
        { to: '/app/settings/money', label: s.moneyRules, about: a.money, show: firm },
        { to: '/app/settings/branches', label: labels.branches.title, about: a.branches, show: firm || branches.length > 0 },
        { to: '/app/settings/billing', label: labels.billing.title, about: a.billing, show: firm },
      ],
    },
    {
      title: g.people,
      items: [
        { to: '/app/settings/users', label: s.users, about: a.users, show: true },
        { to: '/app/settings/roles', label: s.roles, about: a.roles, show: can('settings.roles') || can('settings.users') },
        { to: '/app/settings/lead-assignment', label: labels.capture.assignment, about: a.assignment, show: firm },
      ],
    },
    {
      title: g.messages,
      items: [
        { to: '/app/settings/whatsapp', label: labels.whatsapp.title, about: a.whatsapp, show: firm },
        { to: '/app/settings/messages', label: labels.messages.title, about: a.messages, show: firm },
        { to: '/app/settings/sequences', label: labels.sequences.title, about: a.sequences, show: firm },
        { to: '/app/settings/portal', label: labels.portal.settingsTitle, about: a.portal, show: firm },
        { to: '/app/settings/contracts', label: labels.contracts.settingsTitle, about: a.contracts, show: firm },
      ],
    },
    {
      title: g.lists,
      items: [
        { to: '/app/settings/lead-sources', label: labels.capture.title, about: a.sources, show: firm },
        { to: '/app/settings/pipelines', label: labels.leadPath.stagesTitle, about: a.stages, show: firm },
        { to: '/app/settings/close-reasons', label: labels.lost.reasonsTitle, about: a.closeReasons, show: firm },
        { to: '/app/settings/questionnaire', label: labels.questionnaire.title, about: a.questionnaire, show: firm },
        { to: '/app/settings/task-tags', label: labels.tasks.tags.title, about: a.taskTags, show: firm },
        { to: '/app/settings/contact-tags', label: labels.contactRecord.tagSettings, about: a.tags, show: firm },
        { to: '/app/settings/checklists', label: labels.checklists.title, about: a.checklists, show: firm && has('siteChecklists') },
        { to: '/app/settings/fields', label: labels.fields.title, about: a.fields, show: firm && has('customFields') },
      ],
    },
    {
      title: g.you,
      items: [
        { to: '/app/settings/profile', label: s.profile, about: a.profile, show: true },
        { to: '/app/settings/notifications', label: labels.notifySettings.title, about: a.notifications, show: true },
      ],
    },
    {
      title: g.advanced,
      items: [
        { to: '/app/settings/automations', label: labels.automations.title, about: a.automations, show: firm && has('automations') },
        { to: '/app/settings/validation', label: labels.validation.title, about: a.validation, show: firm && has('customFields') },
        { to: '/app/settings/layouts', label: labels.layouts.title, about: a.layouts, show: firm },
        { to: '/app/settings/objects', label: labels.customObjects.settingsTitle, about: a.objects, show: firm },
        { to: '/app/settings/setup', label: labels.setup.title, about: a.setup, show: firm },
        { to: '/app/settings/ad-conversions', label: labels.adConversions.title, about: a.ads, show: firm },
        { to: '/app/settings/developer', label: labels.developer.title, about: a.developer, show: firm },
        { to: '/app/settings/audit', label: labels.audit.title, about: a.audit, show: firm },
        { to: '/app/settings/privacy', label: labels.audit.privacyTitle, about: a.privacy, show: can('data.export') },
      ],
    },
  ].map((x) => ({ ...x, items: x.items.filter((i) => i.show) })).filter((x) => x.items.length);
}

/** A settings page has beside it only the pages of its own group; the whole of Settings is one press back. */
export function SettingsLayout() {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const group = useSettingsPages().find((x) => x.items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`)));
  if (isMobile || pathname === '/app/settings') return <UnsavedGuard><Outlet /></UnsavedGuard>;
  return (
    <UnsavedGuard>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label={s.title}>
        <BackToSettings />
        {group && (
          <div className="settings-nav-group">
            <p className="settings-nav-title">{group.title}</p>
            {group.items.map((i) => (
              <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive ? 'settings-nav-item is-active' : 'settings-nav-item')}>
                {i.label}
              </NavLink>
            ))}
          </div>
        )}
      </nav>
      <div className="settings-main">
        <Outlet />
      </div>
    </div>
    </UnsavedGuard>
  );
}

export function BackToSettings() {
  return <div><BackLink to="/app/settings">{s.title}</BackLink></div>;
}
