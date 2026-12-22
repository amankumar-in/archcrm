import { Navigate } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import { Link } from 'react-router';
import { PageHeader, Panel } from '../../components/common';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const s = labels.settings;

export function SettingsHome() {
  const { can } = useSession();
  const isMobile = useIsMobile();
  const firm = [
    { to: '/app/settings/firm', title: s.firm, body: 'Name, type of firm and city.', show: true },
    { to: '/app/settings/users', title: s.users, body: 'Invite people, set their role, teams and manager, and see who reports to whom.', show: true },
    { to: '/app/settings/lead-sources', title: labels.capture.title, body: labels.capture.summary, show: can('settings.workspace') },
    { to: '/app/settings/lead-assignment', title: labels.capture.assignment, body: labels.capture.assignmentSummary, show: can('settings.workspace') },
    { to: '/app/settings/roles', title: s.roles, body: 'What each role can see and do.', show: can('settings.roles') || can('settings.users') },
  ].filter((i) => i.show);
  const personal = [{ to: '/app/settings/profile', title: s.profile, body: 'Your name, password and theme.' }];

  const list = (items: Array<{ to: string; title: string; body: string }>) => (
    <ul className="link-list">
      {items.map((item) => (
        <li key={item.to}>
          <Link to={item.to} className="link-list-item">
            <span className="link-list-text">
              <span className="link-list-title">{item.title}</span>
              <span className="link-list-body">{item.body}</span>
            </span>
            <ArrowRightIcon label="" color="currentColor" />
          </Link>
        </li>
      ))}
    </ul>
  );

  // On a computer the settings menu is already on the left: open its first page instead of repeating it as cards (S9).
  if (!isMobile) return <Navigate to="/app/settings/firm" replace />;
  return (
    <>
      <PageHeader title={s.title} />
      <div className="stack">
        <Panel title="Firm">{list(firm)}</Panel>
        <Panel title="You">{list(personal)}</Panel>
      </div>
    </>
  );
}

export function BackToSettings() {
  return (
    <Link to="/app/settings" className="back-link">
      {s.title}
    </Link>
  );
}
