import { Navigate } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import { Link } from 'react-router';
import { PageHeader, Panel } from '../../components/common';
import { labels } from '../../labels';
import { useSettingsPages } from '../../shell/SettingsLayout';

const s = labels.settings;

export function SettingsHome() {
  const isMobile = useIsMobile();
  const about: Record<string, string> = {
    '/app/settings/firm': 'Name, type of firm and city.',
    '/app/settings/users': 'Invite people, set their role, teams and manager, and see who reports to whom.',
    '/app/settings/lead-sources': labels.capture.summary,
    '/app/settings/lead-assignment': labels.capture.assignmentSummary,
    '/app/settings/roles': 'What each role can see and do.',
    '/app/settings/profile': 'Your name, password and theme.',
  };
  const groups = useSettingsPages();

  const list = (items: Array<{ to: string; label: string }>) => (
    <ul className="link-list">
      {items.map((item) => (
        <li key={item.to}>
          <Link to={item.to} className="link-list-item">
            <span className="link-list-text">
              <span className="link-list-title">{item.label}</span>
              {about[item.to] && <span className="link-list-body">{about[item.to]}</span>}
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
        {groups.map((g) => <Panel key={g.title} title={g.title}>{list(g.items.filter((i) => i.show))}</Panel>)}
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
